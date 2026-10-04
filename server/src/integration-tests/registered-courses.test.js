import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

// REQ-32: actual persistence, population, ownership and absence of writes.
test('Registered courses from persisted schedules', databaseOptions, async (t) => {
  const env = await startTestEnvironment(t);
  expectStatus(await env.assign(), 200);
  const before = await env.storedSchedule();
  const seats = await env.seatCounts();
  const data = expectStatus(await env.request('/registrations/mine', env.normal), 200);
  const expected = await models.Course.find({
    _id: { $in: before.items.map((item) => item.course) },
  }).lean();
  assert.deepEqual(data.courses.map((c) => c.code).sort(), expected.map((c) => c.code).sort());
  assert.equal(
    data.totalCreditHours,
    expected.reduce((sum, c) => sum + c.creditHours, 0),
  );
  assert.deepEqual(await env.storedSchedule(), before);
  assert.deepEqual(await env.seatCounts(), seats);
  const other = expectStatus(await env.request('/registrations/mine', env.secondNormal), 200);
  assert.equal(other.totalCreditHours, 0);
  await models.Course.deleteOne({ _id: before.items[0].course });
  expectStatus(await env.request('/registrations/mine', env.normal), 409);
});
