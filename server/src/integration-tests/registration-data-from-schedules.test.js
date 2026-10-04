import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

// REQ-30–34, REQ-49: verify the existing data consumed by Person 8's future registration UI.
// This tests schedule APIs only; registered-course, swap and download endpoints are not added here.
test('Schedules provide reusable registration data', databaseOptions, async (t) => {
  const env = await startTestEnvironment(t);
  const { request, normal, coordinator, term, assign, storedSchedule } = env;
  expectStatus(await assign(), 200);

  await t.test(
    'Saved references populate courses, components, all meetings, rooms and seats',
    async () => {
      const stored = await storedSchedule();
      const view = expectStatus(await request('/schedules/mine', normal), 200);
      assert.equal(view.schedule._id, String(stored._id));
      assert.equal(view.schedule.term, String(term._id));
      assert.equal(view.schedule.source, 'TEMPLATE');
      assert.equal(view.schedule.version, stored.version);
      assert.ok(view.schedule.processedAt);
      assert.equal(view.schedule.template._id, env.templates[0]._id);
      assert.equal(view.schedule.template.groupNumber, 1);
      assert.equal(view.schedule.items.length, 2);
      for (const item of view.schedule.items) {
        const saved = stored.items.find((saved) => String(saved.course) === item.course._id);
        assert.ok(saved);
        assert.ok(item.course.code && item.course.name && item.course.creditHours > 0);
        assert.deepEqual(item.slots.map((s) => s._id).sort(), saved.slots.map(String).sort());
        for (const slot of item.slots) {
          assert.equal(slot.course._id, item.course._id);
          assert.equal(slot.term, String(term._id));
          assert.equal(slot.offering.course, item.course._id);
          assert.equal(slot.offering.isPublished, true);
          assert.deepEqual(slot.offering.instructors, ['Test instructor']);
          assert.equal(slot.assignedCount, 1);
          assert.equal(slot.remainingCapacity, 24);
          assert.ok(slot.groupNumber >= 1);
          assert.ok(slot.meetings.every((m) => m.day && m.startTime < m.endTime && m.room));
        }
      }
      const primary = view.schedule.items.find((item) => item.course._id === env.course._id);
      assert.deepEqual(primary.slots.map((s) => s.type).sort(), ['LAB', 'LECTURE', 'TUTORIAL']);
      assert.equal(primary.slots.find((s) => s.type === 'LECTURE').meetings.length, 2);
      assert.equal(JSON.stringify(view).includes('passwordHash'), false);
      assert.equal(JSON.stringify(view).includes('resetOtp'), false);
    },
  );

  await t.test(
    'Reassignment preserves shared lectures and updates registration selections',
    async () => {
      const before = await storedSchedule();
      expectStatus(await assign(normal, env.templates[1]), 200);
      const view = expectStatus(await request('/schedules/mine', normal), 200);
      assert.equal(view.schedule._id, String(before._id));
      assert.equal(view.schedule.version, before.version + 1);
      assert.equal(view.schedule.template.groupNumber, 2);
      const primary = view.schedule.items.find((item) => item.course._id === env.course._id);
      assert.equal(primary.slots.find((s) => s.type === 'LECTURE').groupNumber, 1);
      assert.equal(primary.slots.find((s) => s.type === 'TUTORIAL').groupNumber, 2);
      assert.equal(primary.slots.find((s) => s.type === 'LAB').groupNumber, 2);
      assert.equal((await models.Slot.findById(env.lecture._id)).assignedCount, 1);
      assert.equal((await models.Slot.findById(env.tutorial._id)).assignedCount, 0);
      assert.equal((await models.Slot.findById(env.lab._id)).assignedCount, 0);
      const options = expectStatus(
        await request(
          `/schedule-templates/options?term=${term._id}&major=CS&semester=3`,
          coordinator,
        ),
        200,
      );
      assert.ok(options.slots.some((s) => s._id === env.alternativeTutorial._id));
    },
  );

  await t.test(
    'A wrong student cohort cannot overwrite existing registration selections',
    async () => {
      const before = await storedSchedule();
      const seats = await env.seatCounts();
      await models.User.updateOne(
        { _id: normal._id },
        { $set: { 'studentProfile.major': 'DMET' } },
      );
      try {
        expectStatus(await assign(), 409);
        assert.deepEqual(await storedSchedule(), before);
        assert.deepEqual(await env.seatCounts(), seats);
      } finally {
        await models.User.updateOne(
          { _id: normal._id },
          { $set: { 'studentProfile.major': 'CS' } },
        );
      }
    },
  );

  await t.test(
    'Changing the current term shows an empty state and keeps past registration records',
    async () => {
      const before = await storedSchedule();
      await models.AcademicTerm.updateOne({ _id: term._id }, { $set: { isCurrent: false } });
      const nextTerm = await models.AcademicTerm.create({
        season: 'SPRING',
        academicYear: '2026/2027',
        startDate: '2027-02-15',
        endDate: '2027-07-01',
        teachingStartDate: '2027-02-15',
        teachingEndDate: '2027-06-01',
        advisingDeadline: '2027-03-01',
        swapDeadline: '2027-03-05',
        isCurrent: true,
      });
      const view = expectStatus(await request('/schedules/mine', normal), 200);
      assert.equal(view.term._id, String(nextTerm._id));
      assert.equal(view.schedule, null);
      expectStatus(await assign(), 409);
      assert.deepEqual(await storedSchedule(), before);
    },
  );
});
