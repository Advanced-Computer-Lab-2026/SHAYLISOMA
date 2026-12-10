import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

// REQ-22–31: Person 6's offering edits must respect Person 7's persisted assignments.
test('Course offerings and student schedules work together', databaseOptions, async (t) => {
  const env = await startTestEnvironment(t);
  const { request, admin, normal, offering, tutorial, assign, storedSchedule, seatCounts } = env;
  expectStatus(await assign(), 200);

  await t.test('Assigned offerings and slots cannot be unpublished or deleted', async () => {
    const before = await storedSchedule();
    const seats = await seatCounts();
    expectStatus(
      await request(`/course-offerings/${offering._id}`, admin, 'PATCH', { isPublished: false }),
      409,
    );
    expectStatus(await request(`/course-offerings/${offering._id}`, admin, 'DELETE'), 409);
    expectStatus(await request(`/course-offerings/slots/${tutorial._id}`, admin, 'DELETE'), 409);
    assert.deepEqual(await storedSchedule(), before);
    assert.deepEqual(await seatCounts(), seats);
    expectStatus(await request('/schedules/mine', normal), 200);
  });

  await t.test('REQ-25/27: concurrent timeline edits preserve the successful save', async () => {
    const path = `/course-offerings/${offering._id}`;
    const snapshot = expectStatus(await request(path, admin), 200);
    const headers = { 'If-Match': `"${snapshot.updatedAt}"` };
    const payload = (title) => ({
      assessments: offering.assessments.map((entry, index) =>
        index ? entry : { ...entry, title },
      ),
    });
    const saved = await Promise.all(
      ['First edit', 'Second edit'].map((title) =>
        request(path, admin, 'PATCH', payload(title), headers),
      ),
    );
    assert.deepEqual(
      saved.map(({ status }) => status).sort(),
      [200, 409],
      saved.map(({ message }) => message).join(' | '),
    );
    const winner = saved.find(({ status }) => status === 200);
    const stale = saved.find(({ status }) => status === 409);
    assert.match(stale.message, /changed while you were editing/i);
    const current = expectStatus(await request(path, admin), 200);
    assert.deepEqual(current.assessments, winner.data.assessments);
    const outside = await request(path, admin, 'PATCH', {
      assessments: current.assessments.map((entry, i) =>
        i ? entry : { ...entry, date: '2025-10-01' },
      ),
    });
    assert.equal(outside.status, 400);
    assert.equal(outside.errors[0].field, 'assessments.0.date');
    const incomplete = await request(path, admin, 'PATCH', { assessments: [] });
    assert.equal(incomplete.status, 409);
    assert.deepEqual(
      expectStatus(await request(path, admin), 200).assessments,
      current.assessments,
    );
  });

  await t.test('Capacity reductions respect seats already reserved by schedules', async () => {
    expectStatus(
      await request(`/course-offerings/slots/${tutorial._id}`, admin, 'PATCH', { capacity: 0 }),
      409,
    );
    const slot = expectStatus(
      await request(`/course-offerings/slots/${tutorial._id}`, admin, 'PATCH', { capacity: 1 }),
      200,
    );
    assert.equal(slot.capacity, 1);
    assert.equal(slot.assignedCount, 1);
  });

  await t.test(
    'A simultaneous assignment cannot be undercut by a stale capacity edit',
    async (t) => {
      const slotId = env.alternativeTutorial._id;
      const reachedWrite = Promise.withResolvers();
      const continueWrite = Promise.withResolvers();
      t.after(() => continueWrite.resolve());
      const original = models.Slot.findOneAndUpdate;
      // Pause only the capacity write after the service's initial read. Other DB work stays real.
      t.mock.method(models.Slot, 'findOneAndUpdate', async function (...args) {
        if (String(args[0]._id) === slotId && args[1].$set?.capacity === 0) {
          reachedWrite.resolve();
          await continueWrite.promise;
        }
        return original.apply(this, args);
      });
      const capacityEdit = request(`/course-offerings/slots/${slotId}`, admin, 'PATCH', {
        capacity: 0,
      });
      await reachedWrite.promise;
      let edit;
      try {
        expectStatus(await assign(env.secondNormal, env.templates[1]), 200);
      } finally {
        continueWrite.resolve();
        edit = await capacityEdit;
      }
      expectStatus(edit, 409);
      const slot = await models.Slot.findById(slotId);
      assert.equal(slot.capacity, 25);
      assert.equal(slot.assignedCount, 1);
      expectStatus(await request('/schedules/mine', env.secondNormal), 200);
    },
  );

  await t.test('An upstream meeting edit cannot expose a clashing student timetable', async () => {
    const before = await storedSchedule();
    const seats = await seatCounts();
    const clash = [{ day: 'SAT', startTime: '08:30', endTime: '09:00', room: 'Another room' }];
    const edit = await request(`/course-offerings/slots/${tutorial._id}`, admin, 'PATCH', {
      meetings: clash,
    });
    // The current offering API guards room clashes. The schedule reader also guards student clashes.
    if (edit.status === 200) {
      expectStatus(await request('/schedules/mine', normal), 403);
      expectStatus(await request(`/schedules/students/${normal._id}`, admin), 200);
      expectStatus(
        await request(`/course-offerings/slots/${tutorial._id}`, admin, 'PATCH', {
          meetings: tutorial.meetings.map(({ day, startTime, endTime, room }) => ({
            day,
            startTime,
            endTime,
            room,
          })),
        }),
        200,
      );
    } else expectStatus(edit, 409);
    assert.deepEqual(await storedSchedule(), before);
    assert.deepEqual(await seatCounts(), seats);
    expectStatus(await request('/schedules/mine', normal), 200);
  });
});
