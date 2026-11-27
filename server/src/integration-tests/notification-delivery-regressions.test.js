import assert from 'node:assert/strict';
import test from 'node:test';
import { startTestEnvironment, databaseOptions, models } from './helpers/test-environment.js';
import {
  publishNotificationEvent,
  queueDelivery,
} from '../services/notificationPublisher.service.js';
import { drainNotificationDeliveries } from '../services/notificationDelivery.service.js';
import { queueAdvisingAlerts } from '../services/advisingAlerts.service.js';
import { notificationEvents } from '../services/notificationEvents.js';

const { User, AcademicTerm, Notification, NotificationDelivery } = models;
const now = new Date('2030-11-01T10:00:00Z');

test(
  'REQ-117–121 alert authorization, timing and concurrency regressions',
  databaseOptions,
  async (t) => {
    const environment = await startTestEnvironment(t);
    const { normal, advising, advisor, coordinator, term } = environment;
    await User.updateOne(
      { _id: advising._id },
      { $set: { 'studentProfile.assignedAdvisor': advisor._id } },
    );

    async function clearDeliveries() {
      await NotificationDelivery.deleteMany({});
      await Notification.deleteMany({});
    }

    async function publish(type, student = advising, transitionId = 'regression') {
      return publishNotificationEvent({
        type,
        studentId: String(student._id),
        resourceId: String(student._id),
        transitionId,
      });
    }

    await t.test(
      'every declared workflow event reaches its intended current audience',
      async () => {
        await clearDeliveries();
        for (const [eventType, definition] of Object.entries(notificationEvents)) {
          const student = definition.audience === 'NORMAL' ? normal : advising;
          assert.equal(await publish(eventType, student), 1, eventType);
        }
        await drainNotificationDeliveries({ now });
        for (const [eventType, definition] of Object.entries(notificationEvents)) {
          const recipient =
            definition.audience === 'ADVISOR'
              ? advisor
              : definition.audience === 'COORDINATOR'
                ? coordinator
                : definition.audience === 'NORMAL'
                  ? normal
                  : advising;
          const notifications = await Notification.find({ type: eventType });
          assert.equal(notifications.length, 1, eventType);
          assert.equal(String(notifications[0].user), String(recipient._id), eventType);
        }
        assert.equal(await NotificationDelivery.countDocuments({ state: 'PENDING' }), 0);
      },
    );

    await t.test(
      'staff work is cancelled when its student leaves the advising system',
      async () => {
        await clearDeliveries();
        await publish('SLOT_CHANGE_SUBMITTED');
        await publish('GRADUATION_PLAN_SUBMITTED');
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.studentType': 'NORMAL' } },
        );
        try {
          await drainNotificationDeliveries({ now });
          assert.equal(await Notification.countDocuments(), 0);
          assert.equal(await NotificationDelivery.countDocuments({ state: 'CANCELLED' }), 2);
        } finally {
          await User.updateOne(
            { _id: advising._id },
            { $set: { 'studentProfile.studentType': 'ADVISING' } },
          );
        }
      },
    );

    await t.test('student alerts are cancelled after the recipient becomes staff', async () => {
      await clearDeliveries();
      await publish('SCHEDULE_PROCESSED', normal);
      await User.updateOne({ _id: normal._id }, { $set: { role: 'COORDINATOR' } });
      try {
        await drainNotificationDeliveries({ now });
        assert.equal(await Notification.countDocuments(), 0);
        assert.equal((await NotificationDelivery.findOne()).state, 'CANCELLED');
      } finally {
        await User.updateOne({ _id: normal._id }, { $set: { role: 'STUDENT' } });
      }
    });

    await t.test(
      'removed advisors and deactivated recipients receive no queued alerts',
      async () => {
        await clearDeliveries();
        await publish('SLOT_CHANGE_SUBMITTED');
        await publish('GRADUATION_PLAN_SUBMITTED');
        await User.updateOne(
          { _id: advisor._id },
          { $set: { 'advisorProfile.isInAdvisingSystem': false } },
        );
        await User.updateOne({ _id: coordinator._id }, { $set: { isActive: false } });
        try {
          await drainNotificationDeliveries({ now });
          assert.equal(await Notification.countDocuments(), 0);
          assert.equal(await NotificationDelivery.countDocuments({ state: 'CANCELLED' }), 2);
        } finally {
          await User.updateOne(
            { _id: advisor._id },
            { $set: { 'advisorProfile.isInAdvisingSystem': true } },
          );
          await User.updateOne({ _id: coordinator._id }, { $set: { isActive: true } });
        }
      },
    );

    await t.test(
      'concurrent event publishing and eight workers create one inbox item',
      async () => {
        await clearDeliveries();
        await Promise.all(Array.from({ length: 20 }, () => publish('SCHEDULE_PROCESSED', normal)));
        assert.equal(await NotificationDelivery.countDocuments(), 1);
        await Promise.all(Array.from({ length: 8 }, () => drainNotificationDeliveries({ now })));
        assert.equal(await Notification.countDocuments({ user: normal._id }), 1);
        const receipt = await NotificationDelivery.findOne();
        assert.equal(receipt.state, 'DELIVERED');
        assert.equal(receipt.attempts, 1);
        assert.equal(receipt.leaseId, undefined);
      },
    );

    await t.test(
      'a failed inbox transaction rolls back its receipt and can retry',
      async (transactionTest) => {
        await clearDeliveries();
        await publish('SCHEDULE_PROCESSED', normal);
        const create = Notification.create;
        transactionTest.mock.method(Notification, 'create', async () => {
          throw new Error('simulated inbox write failure');
        });
        await drainNotificationDeliveries({ now });
        const failed = await NotificationDelivery.findOne();
        assert.equal(failed.state, 'PENDING');
        assert.equal(failed.lastErrorCode, 'DELIVERY_FAILED');
        assert.equal(await Notification.countDocuments(), 0);
        transactionTest.mock.restoreAll();
        assert.equal(Notification.create, create);
        await drainNotificationDeliveries({ now: new Date(now.getTime() + 61_000) });
        assert.equal(await Notification.countDocuments(), 1);
        assert.equal((await NotificationDelivery.findOne()).state, 'DELIVERED');
      },
    );

    await t.test(
      'probation emails back off, sanitize errors and never send before retry time',
      async () => {
        await clearDeliveries();
        await User.updateOne(
          { _id: advising._id },
          {
            $set: {
              'studentProfile.academicStanding': 'PROBATION',
              'studentProfile.consecutiveProbationSemesters': 2,
            },
          },
        );
        await queueAdvisingAlerts(now);
        let attempts = 0;
        let attemptTime = now;
        for (let index = 0; index < 8; index++) {
          await drainNotificationDeliveries({
            now: attemptTime,
            send: async () => {
              attempts++;
              throw Object.assign(new Error('SMTP private-password-must-not-be-persisted'), {
                code: index === 0 ? 'EAUTH' : 'arbitrary-private-code',
              });
            },
          });
          const receipt = await NotificationDelivery.findOne({ eventType: 'PROBATION_WARNING' });
          const expectedDelay = Math.min(3_600_000, 60_000 * 2 ** Math.min(index, 6));
          assert.equal(receipt.nextAttemptAt.getTime(), attemptTime.getTime() + expectedDelay);
          assert.equal(receipt.lastErrorCode, index === 0 ? 'EAUTH' : 'DELIVERY_FAILED');
          assert.equal(JSON.stringify(receipt).includes('private'), false);
          await drainNotificationDeliveries({
            now: new Date(receipt.nextAttemptAt.getTime() - 1),
            send: async () => assert.fail('retry was premature'),
          });
          attemptTime = receipt.nextAttemptAt;
        }
        assert.equal(attempts, 8);
        await drainNotificationDeliveries({
          now: attemptTime,
          send: async () => ({ delivered: true }),
        });
        assert.equal((await NotificationDelivery.findOne()).state, 'DELIVERED');
      },
    );

    await t.test(
      'long batches use fresh lease, delivery and retry timestamps',
      async (clockTest) => {
        await clearDeliveries();
        for (const eventKey of ['batch-first', 'batch-second']) {
          await queueDelivery({
            eventKey,
            recipient: advising._id,
            channel: 'EMAIL',
            eventType: 'PROBATION_WARNING',
            payload: { termId: String(term._id) },
          });
        }
        clockTest.mock.timers.enable({ apis: ['Date'], now });
        let calls = 0;
        await drainNotificationDeliveries({
          send: async () => {
            calls++;
            if (calls === 1) {
              clockTest.mock.timers.tick(180_000);
              return { delivered: true };
            }
            const claimed = await NotificationDelivery.findOne({ eventKey: 'batch-second' });
            assert.equal(claimed.leaseUntil.getTime(), Date.now() + 120_000);
            clockTest.mock.timers.tick(10_000);
            throw Object.assign(new Error('temporarily unavailable'), { code: 'ECONNREFUSED' });
          },
        });
        assert.equal(calls, 2);
        const first = await NotificationDelivery.findOne({ eventKey: 'batch-first' });
        assert.equal(first.deliveredAt.getTime(), now.getTime() + 180_000);
        const second = await NotificationDelivery.findOne({ eventKey: 'batch-second' });
        assert.equal(second.lastErrorCode, 'ECONNREFUSED');
        assert.equal(second.nextAttemptAt.getTime(), Date.now() + 60_000);
      },
    );

    await t.test(
      'downtime queues only the latest reminder milestone and deadline cancels pending work',
      async () => {
        await clearDeliveries();
        await environment.createAdvisingSchedule();
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.academicStanding': 'GOOD_STANDING' } },
        );
        await AcademicTerm.updateOne(
          { _id: term._id },
          { $set: { advisingDeadline: new Date('2030-11-04T20:00:00Z') } },
        );
        const afterDowntime = new Date('2030-11-03T10:00:00Z');
        await queueAdvisingAlerts(afterDowntime);
        const reminders = await NotificationDelivery.find({ eventType: 'ADVISING_DEADLINE' });
        assert.equal(reminders.length, 2);
        assert.ok(reminders.every((delivery) => delivery.payload.milestone === 1));
        await drainNotificationDeliveries({
          now: new Date('2030-11-04T20:00:00Z'),
          send: async () => assert.fail('delivered probation warning must remain deduplicated'),
        });
        assert.equal(await Notification.countDocuments({ type: 'ADVISING_DEADLINE' }), 0);
        assert.equal(
          await NotificationDelivery.countDocuments({
            eventType: 'ADVISING_DEADLINE',
            state: 'CANCELLED',
          }),
          2,
        );
      },
    );
  },
);
