import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseOptions, expectStatus, startTestEnvironment } from './helpers/test-environment.js';

// REQ-4, REQ-6, REQ-10, REQ-14, REQ-30, REQ-31: account changes preserve schedule history.
test('Student accounts and advisor assignments preserve schedules', databaseOptions, async (t) => {
  const env = await startTestEnvironment(t);
  const { request, admin, coordinator, normal, assign, storedSchedule, seatCounts } = env;
  expectStatus(await assign(), 200);

  await t.test(
    'Deactivation blocks an existing session and reactivation restores its schedule',
    async () => {
      expectStatus(await request('/schedules/mine', normal), 200);
      const before = await storedSchedule();
      const seats = await seatCounts();
      expectStatus(await request(`/users/${normal._id}/deactivate`, admin, 'POST', {}), 200);
      expectStatus(await request('/schedules/mine', normal), 401);
      expectStatus(await assign(normal, env.templates[1]), 409);
      assert.deepEqual(await storedSchedule(), before);
      assert.deepEqual(await seatCounts(), seats);
      expectStatus(await request(`/users/${normal._id}/activate`, admin, 'POST', {}), 200);
      // The helper reuses the exact same signed cookie across all these requests.
      expectStatus(await request('/schedules/mine', normal), 200);
      assert.deepEqual(await storedSchedule(), before);
    },
  );

  await t.test('Profile and student directory show the derived assignment status', async () => {
    const profile = expectStatus(await request('/users/me', normal), 200);
    assert.equal(profile.studentProfile.workflowStatus, 'SCHEDULE_ASSIGNED');
    const directory = expectStatus(
      await request('/students?search=student0&workflowStatus=SCHEDULE_ASSIGNED', coordinator),
      200,
    );
    assert.equal(directory.length, 1);
    assert.equal(directory[0]._id, String(normal._id));
    assert.equal(directory[0].studentProfile.workflowStatus, 'SCHEDULE_ASSIGNED');
    assert.equal(JSON.stringify(profile).includes('passwordHash'), false);
  });

  await t.test(
    'Advisor reassignment leaves a review-ready advising schedule and seats intact',
    async () => {
      await env.createAdvisingSchedule();
      const before = await storedSchedule(env.advising);
      const seats = await seatCounts();
      for (const advisor of [env.advisor, env.secondAdvisor]) {
        expectStatus(
          await request(`/students/${env.advising._id}/assign-advisor`, coordinator, 'POST', {
            advisorId: String(advisor._id),
          }),
          200,
        );
        assert.deepEqual(await storedSchedule(env.advising), before);
        assert.deepEqual(await seatCounts(), seats);
      }
      expectStatus(await request('/schedules/mine', env.advising), 200);
      // REQ-31 allows any Advisor to inspect any Advising Student, including the previous advisor.
      for (const advisor of [env.advisor, env.secondAdvisor]) {
        expectStatus(await request(`/schedules/students/${env.advising._id}`, advisor), 200);
        expectStatus(await request(`/schedules/students/${normal._id}`, advisor), 403);
      }
    },
  );
});
