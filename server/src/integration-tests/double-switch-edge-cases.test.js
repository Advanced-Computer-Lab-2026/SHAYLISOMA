import assert from 'node:assert/strict';
import { before, after, test } from 'node:test';
import { doubleSwitchFixture } from './helpers/doubleSwitchFixture.js';
import {
  databaseOptions,
  expectStatus,
  models,
  testUri,
} from './helpers/test-environment.js';
import { recomputeWorkflowStatus } from '../services/workflow.service.js';
import { drainNotificationDeliveries } from '../services/notificationDelivery.service.js';

let fixture;
let cleanup;
before(async () => {
  if (testUri) fixture = await doubleSwitchFixture({ after: (fn) => (cleanup = fn) });
});
after(async () => cleanup?.());

async function cycle() {
  await fixture.reset();
  const requests = await fixture.openCycle();
  const [proposal] = await fixture.list();
  return { requests, proposal };
}

async function profileStatus(student) {
  return (await models.User.findById(student._id)).studentProfile.workflowStatus;
}

const orders = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
for (const order of orders) {
  test('Independent confirmations in order ' + order.join(' → '), databaseOptions, async () => {
    const { proposal } = await cycle();
    const before = await fixture.schedules();
    const seats = await fixture.seatCounts();
    for (const [step, index] of order.entries()) {
      const response = expectStatus(await fixture.respond(proposal, fixture.students[index]), 200);
      assert.equal(response.acceptedCount, step + 1);
      assert.equal(response.status, step === 2 ? 'COMPLETED' : 'PENDING');
      if (step < 2) assert.deepEqual(await fixture.schedules(), before);
    }
    const after = await fixture.schedules();
    for (const [index, schedule] of after.entries()) {
      assert.deepEqual(schedule.items, before[(index + 1) % 3].items);
      assert.equal(schedule.version, before[index].version + 1);
      assert.equal(await profileStatus(fixture.students[index]), 'SWAP_COMPLETED');
    }
    assert.deepEqual(await fixture.seatCounts(), seats);
    await drainNotificationDeliveries();
    const alerts = await models.Notification.find({ type: 'DOUBLE_SWITCH_COMPLETED' });
    assert.deepEqual(
      alerts.map((alert) => String(alert.user)).sort(),
      fixture.students.map((s) => String(s._id)).sort(),
    );
    assert.ok(alerts.every((alert) => alert.link === '/my-schedule'));
  });
}

test('An accepted participant can decline before the final vote', databaseOptions, async () => {
  const { proposal } = await cycle();
  const [a, b, c] = fixture.students;
  const before = await fixture.schedules();
  expectStatus(await fixture.respond(proposal, a), 200);
  expectStatus(await fixture.respond(proposal, b), 200);
  expectStatus(await fixture.respond(proposal, a, 'decline'), 200);
  const late = expectStatus(await fixture.respond(proposal, c), 200);
  assert.equal(late.status, 'DECLINED');
  assert.equal(late.acceptedCount, 2);
  assert.equal(await models.SwapRequest.countDocuments({ status: 'OPEN' }), 3);
  assert.deepEqual(await fixture.schedules(), before);
});

test(
  'Coordinator sees expiration after the student reads expired requests',
  databaseOptions,
  async () => {
    const { requests } = await cycle();
    const student = fixture.students[1];
    await models.AcademicTerm.updateOne(
      { _id: fixture.term._id },
      { swapDeadline: new Date(Date.now() - 1000) },
    );
    expectStatus(await fixture.request('/swaps/mine', student), 200);
    assert.equal((await models.SwapRequest.findById(requests[1]._id)).status, 'EXPIRED');
    const dashboard = expectStatus(
      await fixture.request('/workflow-dashboard', fixture.coordinator),
      200,
    );
    const row = dashboard.find((entry) => String(entry._id) === String(student._id));
    assert.ok(row);
    assert.equal(row.workflowStatus, 'SWAP_EXPIRED');
  },
);

test(
  'Recomputing an unchanged assignment retains the direct taker’s completed swap',
  databaseOptions,
  async () => {
    await fixture.reset();
    const [a, b] = fixture.students;
    const request = await fixture.open(a, [1]);
    expectStatus(await fixture.request('/swaps/' + request._id + '/complete', b, 'POST', {}), 200);
    assert.equal(await profileStatus(b), 'SWAP_COMPLETED');
    await recomputeWorkflowStatus(b._id);
    assert.equal(await profileStatus(b), 'SWAP_COMPLETED');
  },
);

test(
  'A stale request from before a direct swap cannot block a new eligible request',
  databaseOptions,
  async () => {
    const { requests, proposal } = await cycle();
    const taker = fixture.students[1];
    expectStatus(
      await fixture.request('/swaps/' + requests[0]._id + '/complete', taker, 'POST', {}),
      200,
    );
    assert.equal(
      (await fixture.list(taker)).find((p) => p._id === proposal._id).status,
      'CANCELLED',
    );
    const newRequest = await fixture.request('/swaps', taker, 'POST', {
      desiredGroupIds: [fixture.templates[2]._id],
    });
    expectStatus(newRequest, 201);
  },
);
