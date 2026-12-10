import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import { databaseOptions, expectStatus, models, testUri } from './helpers/test-environment.js';
import { startAlertWorker } from '../services/alertWorker.js';
import { scanDoubleSwitches } from '../services/doubleSwitch.service.js';
import { drainNotificationDeliveries } from '../services/notificationDelivery.service.js';
import { DoubleSwitchProposal } from '../models/DoubleSwitchProposal.js';
import { doubleSwitchFixture } from './helpers/doubleSwitchFixture.js';

const {
  AcademicTerm,
  Notification,
  NotificationDelivery,
  ScheduleTemplate,
  StudentSchedule,
  SwapRequest,
  User,
} = models;

const scheduleGroups = (schedules) => schedules.map(({ template }) => String(template));

const cleanup = [];
let fixture;

before(async () => {
  if (testUri) fixture = await doubleSwitchFixture({ after: (callback) => cleanup.push(callback) });
});

after(async () => {
  for (const callback of cleanup) await callback();
});

async function resetFixture() {
  await fixture.reset();
  return fixture;
}

async function openedFixture() {
  const fixture = await resetFixture();
  const requests = await fixture.openCycle();
  const [proposal] = await fixture.list();
  assert.ok(proposal, 'expected a discovered proposal');
  return { ...fixture, requests, proposal };
}

test(
  'participant-only comparison and independent confirmations rotate all three schedules once',
  databaseOptions,
  async () => {
    const e = await openedFixture();
    const { proposal, students, request, respond, requests, swapPath, templates } = e;
    const [first, second, third] = students;
    const original = await e.schedules();
    const seats = await e.seatCounts();
    assert.equal(proposal.acceptedCount, 0);
    assert.deepEqual(
      proposal.participants.map(({ label }) => label),
      ['You', 'Student B', 'Student C'],
    );
    assert.deepEqual(
      proposal.participants.map(({ final }) => final.groupNumber),
      [2, 3, 1],
    );
    assert.equal((await e.list(second))[0]._id, proposal._id);

    const comparisonPath = `${swapPath}/${proposal._id}/comparison`;
    const comparison = expectStatus(await request(comparisonPath, second), 200);
    assert.equal(comparison.current.groupNumber, 2);
    assert.equal(comparison.final.groupNumber, 3);
    assert.deepEqual(
      comparison.final.items.flatMap(({ slots }) => slots.map(({ type }) => type)).sort(),
      ['LAB', 'LECTURE', 'LECTURE', 'TUTORIAL'],
    );
    assert.equal(
      comparison.final.items[0].slots.find(({ type }) => type === 'LECTURE').meetings.length,
      2,
    );
    const serialized = JSON.stringify({ proposal, comparison });
    for (const student of students) {
      for (const value of [
        student._id,
        student.fullName,
        student.email,
        student.studentProfile.studentId,
      ]) {
        assert.ok(!serialized.includes(String(value)));
      }
    }
    for (const request of requests) assert.ok(!serialized.includes(request._id));
    assert.deepEqual(await e.list(e.outsider), []);
    for (const actor of [e.advising, e.coordinator, e.admin, e.advisor]) {
      expectStatus(await request(swapPath, actor), 403);
    }
    expectStatus(await request(swapPath), 401);
    expectStatus(await request(`${swapPath}/${proposal._id}`, e.outsider), 404);
    expectStatus(await request(comparisonPath, e.outsider), 404);
    expectStatus(await respond(proposal, e.outsider), 404);
    expectStatus(await respond(proposal, e.outsider, 'decline'), 404);
    expectStatus(
      await request(`${swapPath}/${proposal._id}/accept`, first, 'POST', { student: 'spoofed' }),
      400,
    );

    for (const [actor, acceptedCount] of [
      [first, 1],
      [first, 1],
      [second, 2],
    ]) {
      const result = expectStatus(await respond(proposal, actor), 200);
      assert.equal(result.status, 'PENDING');
      assert.equal(result.acceptedCount, acceptedCount);
      assert.deepEqual(await e.schedules(), original);
    }
    const finished = expectStatus(await respond(proposal, third), 200);
    assert.equal(finished.status, 'COMPLETED');
    assert.equal(finished.acceptedCount, 3);
    assert.ok(finished.completedAt);
    assert.equal(finished.closedAt, finished.completedAt);
    for (const student of students) {
      assert.equal(
        (await User.findById(student._id)).studentProfile.workflowStatus,
        'SWAP_COMPLETED',
      );
    }
    const rotated = await e.schedules();
    assert.deepEqual(scheduleGroups(rotated), [
      templates[1]._id,
      templates[2]._id,
      templates[0]._id,
    ]);
    assert.deepEqual(
      rotated.map(({ items }) => items),
      [original[1].items, original[2].items, original[0].items],
    );
    assert.deepEqual(
      rotated.map(({ version }) => version),
      original.map(({ version }) => version + 1),
    );
    assert.deepEqual(await e.seatCounts(), seats);
    const stored = await SwapRequest.find({ _id: { $in: requests.map(({ _id }) => _id) } }).lean();
    assert.equal(stored.filter(({ status }) => status === 'COMPLETED').length, 3);
    assert.equal(expectStatus(await respond(proposal, third), 200).status, 'COMPLETED');
    assert.deepEqual(await e.schedules(), rotated);
    assert.equal((await e.list())[0].status, 'COMPLETED');
  },
);

test(
  'decline closes the proposal and preserves all requests and assignments',
  databaseOptions,
  async () => {
    const e = await openedFixture();
    const before = await e.schedules();
    assert.equal(
      expectStatus(await e.respond(e.proposal, e.students[1], 'decline'), 200).status,
      'DECLINED',
    );
    const [closed] = await e.list();
    assert.equal(closed.status, 'DECLINED');
    assert.ok(Number.isFinite(Date.parse(closed.closedAt)));
    assert.equal(await DoubleSwitchProposal.countDocuments(), 1);
    assert.equal(await SwapRequest.countDocuments({ status: 'OPEN' }), 3);
    assert.deepEqual(await e.schedules(), before);
  },
);

test(
  'a write failure rolls back earlier writes and their intermediate state is invisible',
  databaseOptions,
  async (t) => {
    const e = await openedFixture();
    const { proposal, respond, students } = e;
    const original = await e.schedules();
    const originalSeats = await e.seatCounts();
    for (const actor of students.slice(0, 2)) expectStatus(await respond(proposal, actor), 200);

    const updateOne = StudentSchedule.updateOne.bind(StudentSchedule);
    let writes = 0;
    const hook = t.mock.method(StudentSchedule, 'updateOne', async (...args) => {
      writes += 1;
      if (writes === 2) {
        assert.deepEqual(await e.schedules(), original);
        throw new Error('Intentional local transaction rollback test');
      }
      return updateOne(...args);
    });
    expectStatus(await respond(proposal, students[2]), 500);
    hook.mock.restore();
    assert.equal(writes, 2);
    assert.deepEqual(await e.schedules(), original);
    assert.deepEqual(await e.seatCounts(), originalSeats);
    assert.equal(await SwapRequest.countDocuments({ status: 'OPEN' }), 3);
    assert.equal((await e.list())[0].acceptedCount, 2);
    assert.equal(expectStatus(await respond(proposal, students[2]), 200).status, 'COMPLETED');
  },
);

test('simultaneous and duplicate confirmations execute one rotation', databaseOptions, async () => {
  const e = await openedFixture();
  const before = await e.schedules();
  const outcomes = await Promise.all(
    [...e.students, e.students[2]].map((actor) => e.respond(e.proposal, actor)),
  );
  for (const outcome of outcomes) expectStatus(outcome, 200);
  assert.equal((await e.list())[0].status, 'COMPLETED');
  assert.deepEqual(
    (await e.schedules()).map(({ version }) => version),
    before.map(({ version }) => version + 1),
  );
});

test(
  'withdrawal or direct completion racing the third acceptance can never also consume its request',
  databaseOptions,
  async (t) => {
    for (const action of ['withdraw', 'complete']) {
      await t.test(action, async () => {
        const e = await openedFixture();
        const { students, requests, proposal, outsider, templates } = e;
        const before = await e.schedules();
        for (const actor of students.slice(0, 2))
          expectStatus(await e.respond(proposal, actor), 200);
        if (action === 'complete') expectStatus(await e.assign(outsider, templates[1]), 200);
        const [double, existing] = await Promise.all([
          e.respond(proposal, students[2]),
          e.request(
            `/swaps/${requests[0]._id}/${action}`,
            action === 'complete' ? outsider : students[0],
            'POST',
            {},
          ),
        ]);
        const final = (await e.list()).find(({ _id }) => _id === proposal._id);
        if (final.status === 'COMPLETED') {
          assert.equal(expectStatus(double, 200).status, 'COMPLETED');
          expectStatus(existing, 409);
          assert.deepEqual(
            (await e.schedules()).map(({ version }) => version),
            before.map(({ version }) => version + 1),
          );
        } else {
          expectStatus(existing, 200);
          assert.equal(final.status, 'CANCELLED');
          assert.equal(
            await SwapRequest.countDocuments({
              _id: { $in: requests.slice(1).map(({ _id }) => _id) },
              status: 'OPEN',
            }),
            2,
          );
          assert.deepEqual((await e.schedules()).slice(1), before.slice(1));
        }
      });
    }
  },
);

test(
  'decline frees participants for a different offer and legacy overlaps remain safe',
  databaseOptions,
  async () => {
    const e = await resetFixture();
    const [first, second, third] = e.students;
    expectStatus(await e.assign(e.outsider, e.templates[1]), 200);
    await e.openCycle();
    const [forSecond] = await e.list(second);
    await e.open(e.outsider, [2]);
    await scanDoubleSwitches();
    assert.deepEqual(await e.list(e.outsider), []);
    expectStatus(await e.respond(forSecond, second, 'decline'), 200);
    await scanDoubleSwitches();
    const forOutsider = (await e.list(e.outsider))[0];
    assert.equal(forOutsider.status, 'PENDING');
    assert.deepEqual(
      (await e.list(second)).map(({ status }) => status),
      ['DECLINED'],
    );
    // Restore the overlapping pending state that older workers could persist.
    await DoubleSwitchProposal.updateOne(
      { _id: forSecond._id },
      { status: 'PENDING', reason: null },
    );
    await scanDoubleSwitches();
    const proposals = await e.list();
    assert.deepEqual(
      proposals.map(({ status }) => status),
      ['PENDING', 'PENDING'],
    );
    for (const [proposal, actor] of [
      [forSecond, second],
      [forOutsider, e.outsider],
    ]) {
      expectStatus(await e.respond(proposal, first), 200);
      expectStatus(await e.respond(proposal, actor), 200);
    }
    for (const response of await Promise.all(
      proposals.map((proposal) => e.respond(proposal, third)),
    )) {
      expectStatus(response, 200);
    }
    const result = await e.list();
    assert.deepEqual(result.map(({ status }) => status).sort(), ['CANCELLED', 'COMPLETED']);
    assert.equal(await SwapRequest.countDocuments({ status: 'COMPLETED' }), 3);
  },
);

test(
  'thirty compatible requests receive ten offers and one alert each',
  databaseOptions,
  async () => {
    const e = await resetFixture();
    await models.Slot.updateMany({}, { capacity: 30 });
    const cohort = [...e.students];
    for (let i = 3; i < 30; i++) {
      const actor = await e.addStudent(10 + i);
      cohort.push(actor);
      expectStatus(await e.assign(actor, e.templates[i % 3]), 200);
    }
    for (const [index, actor] of cohort.entries()) await e.open(actor, [(index + 1) % 3]);
    await Promise.all([scanDoubleSwitches(), scanDoubleSwitches()]);
    await scanDoubleSwitches();
    const proposals = await DoubleSwitchProposal.find({ status: 'PENDING' }).lean();
    assert.equal(proposals.length, 10);
    assert.equal(
      new Set(
        proposals.flatMap(({ participants }) => participants.map(({ request }) => String(request))),
      ).size,
      30,
    );
    const eventType = 'DOUBLE_SWITCH_AVAILABLE';
    assert.equal(await NotificationDelivery.countDocuments({ eventType }), 30);
    await drainNotificationDeliveries();
    const notifications = await Notification.find({ type: eventType }).lean();
    assert.deepEqual(
      notifications.map(({ user }) => String(user)).sort(),
      cohort.map(({ _id }) => String(_id)).sort(),
    );
    assert.equal((await e.list(cohort[0])).length, 1);
  },
);

test(
  'reconciliation cancels proposals with changed or ineligible participants or destinations',
  databaseOptions,
  async (t) => {
    const changes = {
      'stale schedule': (e) =>
        StudentSchedule.updateOne({ student: e.students[2]._id }, { $inc: { version: 1 } }),
      'inactive student': (e) => User.updateOne({ _id: e.students[2]._id }, { isActive: false }),
      'changed student type': (e) =>
        User.updateOne({ _id: e.students[2]._id }, { 'studentProfile.studentType': 'ADVISING' }),
      'unpublished destination': (e) =>
        ScheduleTemplate.updateOne({ _id: e.templates[2]._id }, { isPublished: false }),
      'term change': (e) => AcademicTerm.updateOne({ _id: e.term._id }, { isCurrent: false }),
    };
    for (const [name, change] of Object.entries(changes)) {
      await t.test(name, async () => {
        const e = await openedFixture();
        await change(e);
        assert.equal((await e.list())[0].status, 'CANCELLED');
        assert.equal(await SwapRequest.countDocuments({ status: 'OPEN' }), 3);
      });
    }
  },
);

test(
  'deadline passing after the first transactional write rolls back all movement',
  databaseOptions,
  async (t) => {
    const e = await openedFixture();
    const original = await e.schedules();
    for (const actor of e.students.slice(0, 2))
      expectStatus(await e.respond(e.proposal, actor), 200);
    const cutoff = new Date(Date.now() + 650);
    await DoubleSwitchProposal.updateOne({ _id: e.proposal._id }, { expiresAt: cutoff });
    const updateOne = StudentSchedule.updateOne.bind(StudentSchedule);
    let writes = 0;
    t.mock.method(StudentSchedule, 'updateOne', async (...args) => {
      const result = await updateOne(...args);
      if (++writes === 1) await delay(Math.max(0, cutoff.getTime() - Date.now() + 30));
      return result;
    });
    const result = expectStatus(await e.respond(e.proposal, e.students[2]), 200);
    assert.ok(writes > 0);
    assert.equal(result.status, 'EXPIRED');
    assert.deepEqual(await e.schedules(), original);
    assert.equal(await SwapRequest.countDocuments({ status: 'OPEN' }), 3);
  },
);

async function waitForNotificationCount(type, expected) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if ((await Notification.countDocuments({ type })) === expected) return;
    await delay(30);
  }
  assert.equal(await Notification.countDocuments({ type }), expected);
}

test(
  'background discovery and delivery work without visiting the Double Switch tab',
  databaseOptions,
  async () => {
    const e = await resetFixture();
    await e.openCycle({ scan: false });
    assert.equal(await DoubleSwitchProposal.countDocuments(), 0);
    assert.deepEqual(await e.list(), []);
    const stop = startAlertWorker();
    try {
      await waitForNotificationCount('DOUBLE_SWITCH_AVAILABLE', 3);
    } finally {
      stop();
    }
    await Promise.all([scanDoubleSwitches(), scanDoubleSwitches()]);
    await drainNotificationDeliveries();
    assert.equal(await DoubleSwitchProposal.countDocuments(), 1);
    const available = await Notification.find({ type: 'DOUBLE_SWITCH_AVAILABLE' }).lean();
    assert.deepEqual(
      available.map(({ user }) => String(user)).sort(),
      e.students.map(({ _id }) => String(_id)).sort(),
    );
    const [discovered] = await e.list();
    for (const notification of available) {
      assert.equal(notification.link, `/swaps?switch=double&proposal=${discovered._id}`);
      for (const student of e.students) assert.ok(!notification.message.includes(student.fullName));
    }
    assert.equal(
      await NotificationDelivery.countDocuments({ eventType: 'DOUBLE_SWITCH_AVAILABLE' }),
      3,
    );
  },
);

test(
  'concurrent discovery queues one proposal and one availability alert per participant',
  databaseOptions,
  async () => {
    const e = await resetFixture();
    await e.openCycle({ scan: false });
    await Promise.all([scanDoubleSwitches(), scanDoubleSwitches(), scanDoubleSwitches()]);
    await drainNotificationDeliveries();
    assert.equal(await DoubleSwitchProposal.countDocuments(), 1);
    assert.equal(await Notification.countDocuments({ type: 'DOUBLE_SWITCH_AVAILABLE' }), 3);
  },
);

test(
  'workers with different candidate snapshots cannot publish overlapping offers',
  databaseOptions,
  async (t) => {
    const e = await resetFixture();
    expectStatus(await e.assign(e.outsider, e.templates[1]), 200);
    const requests = await e.openCycle({ scan: false });
    await e.open(e.outsider, [2]);

    // One scan sees a different eligible group-2 student. Both transactions observe empty
    // proposal history before either gets to write its three requests.
    const find = SwapRequest.find.bind(SwapRequest);
    t.mock.method(
      SwapRequest,
      'find',
      (filter) => find({ ...filter, _id: { $ne: requests[1]._id } }),
      { times: 1 },
    );
    const updateMany = SwapRequest.updateMany.bind(SwapRequest);
    const bothReady = Promise.withResolvers();
    const attempts = [];
    t.mock.method(SwapRequest, 'updateMany', async (...args) => {
      attempts.push(args[0]._id.$in.map(String).sort().join(','));
      if (attempts.length === 2) bothReady.resolve();
      await Promise.race([bothReady.promise, delay(5000, null, { ref: false })]);
      return updateMany(...args);
    });
    await Promise.all([scanDoubleSwitches(), scanDoubleSwitches()]);
    assert.equal(new Set(attempts).size, 2);
    assert.equal(await DoubleSwitchProposal.countDocuments(), 1);
    assert.equal(
      await NotificationDelivery.countDocuments({ eventType: 'DOUBLE_SWITCH_AVAILABLE' }),
      3,
    );
  },
);

test(
  'completion outbox rolls back with schedules and becomes visible only after commit',
  databaseOptions,
  async (t) => {
    const e = await openedFixture();
    const original = await e.schedules();
    for (const actor of e.students.slice(0, 2))
      expectStatus(await e.respond(e.proposal, actor), 200);

    const eventType = 'DOUBLE_SWITCH_COMPLETED';
    const updateOne = NotificationDelivery.updateOne.bind(NotificationDelivery);
    let outboxWrites = 0;
    const hook = t.mock.method(NotificationDelivery, 'updateOne', async (...args) => {
      if (args[1].$setOnInsert?.eventType === eventType) {
        assert.equal(await NotificationDelivery.countDocuments({ eventType }), 0);
        assert.deepEqual(await e.schedules(), original);
        if (++outboxWrites === 2) throw new Error('Intentional transactional outbox rollback test');
      }
      return updateOne(...args);
    });
    expectStatus(await e.respond(e.proposal, e.students[2]), 500);
    hook.mock.restore();
    assert.equal(outboxWrites, 2);
    assert.equal(await NotificationDelivery.countDocuments({ eventType }), 0);
    assert.equal(await Notification.countDocuments({ type: eventType }), 0);
    assert.deepEqual(await e.schedules(), original);

    assert.equal(expectStatus(await e.respond(e.proposal, e.students[2]), 200).status, 'COMPLETED');
    assert.equal(await NotificationDelivery.countDocuments({ eventType }), 3);
    assert.equal(await Notification.countDocuments({ type: eventType }), 0);
    assert.equal(expectStatus(await e.respond(e.proposal, e.students[2]), 200).status, 'COMPLETED');
    await drainNotificationDeliveries();
    await drainNotificationDeliveries();
    assert.equal(await Notification.countDocuments({ type: eventType }), 3);
  },
);

test(
  'decline, withdrawal and expiration each queue one terminal notification per participant',
  databaseOptions,
  async (t) => {
    for (const [reason, expectedStatus, event] of [
      ['decline', 'DECLINED', 'DOUBLE_SWITCH_CANCELLED'],
      ['withdrawal', 'CANCELLED', 'DOUBLE_SWITCH_CANCELLED'],
      ['deadline', 'EXPIRED', 'DOUBLE_SWITCH_EXPIRED'],
    ]) {
      await t.test(reason, async () => {
        const e = await openedFixture();
        const before = await e.schedules();
        if (reason === 'decline')
          expectStatus(await e.respond(e.proposal, e.students[0], 'decline'), 200);
        else if (reason === 'withdrawal') {
          expectStatus(
            await e.request(`/swaps/${e.requests[0]._id}/withdraw`, e.students[0], 'POST', {}),
            200,
          );
        } else {
          await DoubleSwitchProposal.updateOne(
            { _id: e.proposal._id },
            { expiresAt: new Date(Date.now() - 1000) },
          );
        }
        await scanDoubleSwitches();
        await scanDoubleSwitches();
        await drainNotificationDeliveries();
        assert.equal((await e.list())[0].status, expectedStatus);
        assert.equal(await Notification.countDocuments({ type: event }), 3);
        assert.deepEqual(await e.schedules(), before);
      });
    }
  },
);

test(
  'a transient driver error retries the transaction without applying the rotation twice',
  databaseOptions,
  async (t) => {
    const e = await openedFixture();
    const before = await e.schedules();
    for (const actor of e.students.slice(0, 2))
      expectStatus(await e.respond(e.proposal, actor), 200);
    const updateOne = StudentSchedule.updateOne.bind(StudentSchedule);
    let writes = 0;
    t.mock.method(StudentSchedule, 'updateOne', async (...args) => {
      if (++writes === 2) {
        const conflict = new mongoose.mongo.MongoServerError({
          message: 'Test write conflict',
          code: 112,
        });
        conflict.addErrorLabel('TransientTransactionError');
        throw conflict;
      }
      return updateOne(...args);
    });
    const result = expectStatus(await e.respond(e.proposal, e.students[2]), 200);
    assert.equal(result.status, 'COMPLETED');
    assert.equal(writes, 5);
    assert.deepEqual(
      (await e.schedules()).map(({ version }) => version),
      before.map(({ version }) => version + 1),
    );
  },
);
