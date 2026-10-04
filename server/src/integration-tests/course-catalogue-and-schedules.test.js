import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

// REQ-20, REQ-21, REQ-30, REQ-31: catalogue changes preserve referenced schedule records.
test('The course catalogue and student schedules work together', databaseOptions, async (t) => {
  const { request, admin, normal, advising, term, course, assign, storedSchedule, seatCounts } =
    await startTestEnvironment(t);
  expectStatus(await assign(), 200);

  await t.test(
    'Renaming a course appears in the calendar without rewriting reservations',
    async () => {
      const before = await storedSchedule();
      const seats = await seatCounts();
      expectStatus(
        await request(`/courses/${course._id}`, admin, 'PATCH', {
          code: 'CSEN 399',
          name: 'Data Structures and Algorithms',
        }),
        200,
      );
      const view = expectStatus(await request('/schedules/mine', normal), 200);
      const item = view.schedule.items.find((item) => item.course._id === course._id);
      assert.equal(item.course.code, 'CSEN 399');
      assert.equal(item.course.name, 'Data Structures and Algorithms');
      assert.deepEqual(await storedSchedule(), before);
      assert.deepEqual(await seatCounts(), seats);
    },
  );

  await t.test(
    'Deleting a referenced course rolls back and leaves the calendar usable',
    async () => {
      const before = await storedSchedule();
      const seats = await seatCounts();
      expectStatus(await request(`/courses/${course._id}`, admin, 'DELETE'), 409);
      assert.ok(await models.Course.exists({ _id: course._id }));
      assert.deepEqual(await storedSchedule(), before);
      assert.deepEqual(await seatCounts(), seats);
      expectStatus(await request('/schedules/mine', normal), 200);
    },
  );

  await t.test('A schedule reference alone prevents course deletion', async () => {
    // Isolate the StudentSchedule guard from offering/slot/result guards.
    const standalone = expectStatus(
      await request('/courses', admin, 'POST', {
        code: 'CSEN 398',
        name: 'Standalone Advising Course',
        creditHours: 2,
        lectureHours: 0,
        tutorialHours: 0,
        labHours: 0,
        type: 'ELECTIVE',
        majors: ['CS'],
        recommendedSemester: 3,
        offeringSeasons: ['WINTER'],
      }),
      201,
    );
    const schedule = await models.StudentSchedule.create({
      student: advising._id,
      term: term._id,
      source: 'ADVISING',
      items: [{ course: standalone._id, slots: [] }],
    });
    expectStatus(await request(`/courses/${standalone._id}`, admin, 'DELETE'), 409);
    assert.ok(await models.Course.exists({ _id: standalone._id }));
    assert.ok(await models.StudentSchedule.exists({ _id: schedule._id }));
  });
});
