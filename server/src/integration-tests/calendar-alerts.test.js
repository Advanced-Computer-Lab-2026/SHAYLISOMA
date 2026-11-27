import assert from 'node:assert/strict';
import test from 'node:test';
import { google } from 'googleapis';

// Never contact Google or use a developer's OAuth credentials in automated tests.
process.env.GOOGLE_CLIENT_ID = 'test-client';
process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5173/api/calendar-connections/google/callback';
process.env.CALENDAR_ENCRYPTION_KEY = 'ab'.repeat(32);
const { startTestEnvironment, databaseOptions, models } =
  await import('./helpers/test-environment.js');
const {
  CalendarConnection,
  NotificationDelivery,
  Notification,
  User,
  AcademicTerm,
  StudentSchedule,
} = models;
const {
  beginCalendarAuthorization,
  finishCalendarAuthorization,
  syncCalendar,
  disconnectCalendar,
} = await import('../services/googleCalendar.service.js');
const { publishNotificationEvent } = await import('../services/notificationPublisher.service.js');
const { queueAdvisingAlerts } = await import('../services/advisingAlerts.service.js');
const { drainNotificationDeliveries } = await import('../services/notificationDelivery.service.js');
const { assignAdvisor } = await import('../services/advisorAssignment.service.js');
const { decryptTokens } = await import('../services/calendarCrypto.js');
const { signToken } = await import('../utils/token.js');

test(
  'REQ-116–121 real API, persistence, transactions and worker integration',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const {
      request,
      normal,
      secondNormal,
      advising,
      advisor,
      secondAdvisor,
      coordinator,
      admin,
      term,
    } = env;
    const now = new Date('2030-11-01T10:00:00Z');

    await t.test(
      'calendar APIs reject visitors, staff, invalid input and draft schedules',
      async () => {
        assert.equal((await request('/calendar-connections/google')).status, 401);
        assert.equal((await request('/calendar-connections/google', coordinator)).status, 403);
        const response = await request('/calendar-connections/google', normal);
        assert.equal(response.status, 200);
        assert.equal(response.data.connected, false);
        assert.equal(response.data.configured, true);
        assert.equal(
          (
            await request('/calendar-connections/google/connect', normal, 'POST', {
              studentId: String(secondNormal._id),
            })
          ).status,
          400,
        );
        assert.equal(
          (await request('/calendar-connections/google/callback?state=bad&code=bad')).status,
          400,
        );
        await assert.rejects(syncCalendar(normal), { status: 409 });
      },
    );

    await t.test(
      'OAuth state is browser-bound, expiring, single-use and belongs to the initiating tab',
      async () => {
        t.mock.method(google.auth.OAuth2.prototype, 'getToken', async () => ({
          tokens: { refresh_token: 'test-refresh', access_token: 'test-access' },
        }));
        const authorization = await beginCalendarAuthorization(normal);
        assert.match(authorization.url, /access_type=offline/);
        assert.match(authorization.url, /calendar.app.created/);
        await assert.rejects(
          finishCalendarAuthorization(
            { state: authorization.state, code: 'code' },
            'wrong-browser',
          ),
          { status: 400 },
        );
        // The shared cookie belongs to another student; callback must still connect normal's tab.
        const response = await fetch(
          `${env.baseUrl}/api/calendar-connections/google/callback?state=${authorization.state}&code=code`,
          {
            redirect: 'manual',
            headers: {
              cookie: `token=${signToken(secondNormal)}; advisa.calendar.${authorization.state.slice(0, 16)}=${authorization.browser}`,
            },
          },
        );
        assert.equal(response.status, 303);
        assert.match(response.headers.get('location'), /calendar=connected/);
        const connection = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        assert.equal(
          decryptTokens(connection.encryptedTokens, process.env.CALENDAR_ENCRYPTION_KEY)
            .refresh_token,
          'test-refresh',
        );
        assert.equal(connection.toJSON().encryptedTokens, undefined);
        assert.equal(await CalendarConnection.countDocuments({ student: secondNormal._id }), 0);
        await assert.rejects(
          finishCalendarAuthorization(
            { state: authorization.state, code: 'code' },
            authorization.browser,
          ),
          { status: 400 },
        );
        const expired = await beginCalendarAuthorization(normal);
        await CalendarConnection.updateOne(
          { student: normal._id },
          { $set: { stateExpiresAt: new Date(0) } },
        );
        await assert.rejects(
          finishCalendarAuthorization({ state: expired.state, code: 'code' }, expired.browser),
          { status: 400 },
        );
        const cancelled = await beginCalendarAuthorization(normal);
        assert.equal(
          await finishCalendarAuthorization(
            { state: cancelled.state, error: 'access_denied' },
            cancelled.browser,
          ),
          false,
        );
        const invalidSession = await beginCalendarAuthorization(secondNormal);
        await User.updateOne({ _id: secondNormal._id }, { $inc: { sessionVersion: 1 } });
        await assert.rejects(
          finishCalendarAuthorization(
            { state: invalidSession.state, code: 'code' },
            invalidSession.browser,
          ),
          { status: 401 },
        );
        const inactive = await beginCalendarAuthorization(secondNormal);
        await User.updateOne({ _id: secondNormal._id }, { $set: { isActive: false } });
        await assert.rejects(
          finishCalendarAuthorization({ state: inactive.state, code: 'code' }, inactive.browser),
          { status: 401 },
        );
        await User.updateOne(
          { _id: secondNormal._id },
          { $set: { isActive: true, sessionVersion: 0 } },
        );
      },
    );

    await t.test(
      'processed sync is idempotent, retains meeting details and releases failed leases',
      async () => {
        assert.equal((await env.assign()).status, 200);
        const events = new Map();
        const calendar = {
          calendars: {
            insert: async () => ({ data: { id: 'app-calendar' } }),
            get: async () => ({ data: {} }),
          },
          events: {
            list: async () => ({ data: { items: [...events.values()] } }),
            insert: async ({ requestBody }) => {
              events.set(requestBody.id, requestBody);
              return { data: requestBody };
            },
            update: async ({ eventId, requestBody }) =>
              events.set(eventId, { ...requestBody, id: eventId }),
            delete: async ({ eventId }) => events.delete(eventId),
          },
        };
        const options = { authorize: async () => ({}), createCalendar: () => calendar };
        const first = await syncCalendar(normal, options);
        assert.equal(first.eventCount, 5);
        assert.ok(
          [...events.values()].some((event) => event.description.includes('Test instructor')),
        );
        await syncCalendar(normal, options);
        assert.equal(events.size, 5);
        await env.assign(normal, env.templates[1]);
        await syncCalendar(normal, options);
        assert.equal(events.size, 5);
        const connection = await CalendarConnection.findOne({ student: normal._id });
        assert.equal(connection.syncedVersion, 2);
        assert.equal(connection.leaseId, undefined);
        await assert.rejects(
          syncCalendar(normal, {
            authorize: async () => {
              throw Object.assign(new Error('denied'), { code: 401 });
            },
          }),
          { status: 409 },
        );
        assert.equal((await CalendarConnection.findById(connection._id)).leaseId, undefined);
        await CalendarConnection.updateOne(
          { _id: connection._id },
          { $set: { leaseUntil: new Date(Date.now() + 60_000), leaseId: 'another-worker' } },
        );
        await assert.rejects(syncCalendar(normal, options), { status: 409 });
        await CalendarConnection.updateOne(
          { _id: connection._id },
          { $unset: { leaseUntil: 1, leaseId: 1 } },
        );
        const stored = await env.storedSchedule();
        const version = stored.version;
        const changingCalendar = {
          ...calendar,
          events: {
            ...calendar.events,
            list: async () => {
              await StudentSchedule.updateOne({ _id: stored._id }, { $inc: { version: 1 } });
              return { data: { items: [...events.values()] } };
            },
          },
        };
        await assert.rejects(
          syncCalendar(normal, { ...options, createCalendar: () => changingCalendar }),
          { status: 409 },
        );
        await StudentSchedule.updateOne({ _id: stored._id }, { $set: { version } });
        t.mock.method(google.auth.OAuth2.prototype, 'revokeToken', async () => ({}));
        assert.equal((await disconnectCalendar(normal._id)).revoked, true);
        const disconnected = await CalendarConnection.findOne({ student: normal._id }).select(
          '+encryptedTokens',
        );
        assert.equal(disconnected.encryptedTokens, undefined);
        assert.equal(disconnected.calendarId, 'app-calendar');
        assert.equal(events.size, 5);
      },
    );

    await t.test(
      'assignments queue notifications atomically and workers enforce ownership',
      async () => {
        await NotificationDelivery.deleteMany({});
        await Notification.deleteMany({});
        await assignAdvisor(advising._id, advisor._id);
        await assert.rejects(assignAdvisor(advising._id, advisor._id), { status: 409 });
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'ADVISOR_ASSIGNED' }),
          1,
        );
        await Promise.all([
          drainNotificationDeliveries({ now }),
          drainNotificationDeliveries({ now }),
        ]);
        assert.equal(await Notification.countDocuments({ user: advisor._id }), 1);
        const notification = await Notification.findOne({ user: advisor._id });
        assert.equal(
          (await request(`/notifications/${notification._id}/read`, normal, 'POST', {})).status,
          404,
        );
        assert.equal(
          (await request(`/notifications/${notification._id}/read`, advisor, 'POST', {})).status,
          200,
        );
        const before = await NotificationDelivery.countDocuments();
        await assert.rejects(
          User.db.transaction(async (session) => {
            await publishNotificationEvent(
              {
                type: 'SLOT_CHANGE_SUBMITTED',
                studentId: String(advising._id),
                resourceId: String(advising._id),
                transitionId: 'aborted',
              },
              { session },
            );
            throw new Error('abort action');
          }),
          /abort action/,
        );
        assert.equal(await NotificationDelivery.countDocuments(), before);
        const event = {
          type: 'GRADUATION_PLAN_SUBMITTED',
          studentId: String(advising._id),
          resourceId: String(advising._id),
          transitionId: 'submitted',
        };
        await publishNotificationEvent(event);
        await publishNotificationEvent(event);
        assert.equal(await NotificationDelivery.countDocuments({ eventType: event.type }), 1);
        await publishNotificationEvent({ ...event, type: 'SLOT_CHANGE_SUBMITTED' });
        await assignAdvisor(advising._id, secondAdvisor._id);
        await drainNotificationDeliveries({ now });
        assert.equal(
          await Notification.countDocuments({ user: coordinator._id, type: event.type }),
          1,
        );
        assert.equal(
          await Notification.countDocuments({ user: advisor._id, type: 'SLOT_CHANGE_SUBMITTED' }),
          0,
        );
        assert.equal(
          await Notification.countDocuments({ user: secondAdvisor._id, type: 'ADVISOR_ASSIGNED' }),
          1,
        );
      },
    );

    await t.test(
      'probation warning qualifies only the second semester and retries SMTP without a false receipt',
      async () => {
        await NotificationDelivery.deleteMany({});
        await AcademicTerm.updateOne(
          { _id: term._id },
          { $set: { advisingDeadline: new Date('2030-12-01T20:00:00Z') } },
        );
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.academicStanding': 'PROBATION' } },
        );
        for (const count of [0, 1, 3]) {
          await User.updateOne(
            { _id: advising._id },
            { $set: { 'studentProfile.consecutiveProbationSemesters': count } },
          );
          await queueAdvisingAlerts(now);
          assert.equal(
            await NotificationDelivery.countDocuments({ eventType: 'PROBATION_WARNING' }),
            0,
          );
        }
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.consecutiveProbationSemesters': 2 } },
        );
        await User.updateOne(
          { _id: normal._id },
          {
            $set: {
              'studentProfile.academicStanding': 'PROBATION',
              'studentProfile.consecutiveProbationSemesters': 2,
            },
          },
        );
        await queueAdvisingAlerts(now);
        await queueAdvisingAlerts(now);
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'PROBATION_WARNING' }),
          1,
        );
        await drainNotificationDeliveries({ now, send: async () => ({ delivered: false }) });
        const pending = await NotificationDelivery.findOne({ eventType: 'PROBATION_WARNING' });
        assert.equal(pending.state, 'PENDING');
        assert.equal(pending.lastErrorCode, 'SMTP_DISABLED');
        const sent = [];
        await drainNotificationDeliveries({
          now: new Date(now.getTime() + 61_000),
          send: async (mail) => {
            sent.push(mail);
            return { delivered: true };
          },
        });
        assert.equal(sent.length, 1);
        assert.equal(sent[0].to, advising.email);
        assert.match(sent[0].text, /following semester.*termination/);
        await queueAdvisingAlerts(now);
        await drainNotificationDeliveries({
          now: new Date(now.getTime() + 120_000),
          send: async () => assert.fail('duplicate warning'),
        });
        await NotificationDelivery.deleteMany({});
        await queueAdvisingAlerts(now);
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.academicStanding': 'GOOD_STANDING' } },
        );
        await drainNotificationDeliveries({
          now,
          send: async () => assert.fail('recovered student must not be emailed'),
        });
        assert.equal(
          (await NotificationDelivery.findOne({ eventType: 'PROBATION_WARNING' })).state,
          'CANCELLED',
        );
      },
    );

    await t.test(
      'deadline reminders deduplicate, exclude closed work and react to edits and reassignment',
      async () => {
        await NotificationDelivery.deleteMany({});
        await Notification.deleteMany({});
        const deadline = new Date('2030-11-04T20:00:00Z');
        await AcademicTerm.updateOne({ _id: term._id }, { $set: { advisingDeadline: deadline } });
        await queueAdvisingAlerts(now);
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'ADVISING_DEADLINE' }),
          0,
        );
        await env.createAdvisingSchedule();
        await queueAdvisingAlerts(now);
        await queueAdvisingAlerts(now);
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'ADVISING_DEADLINE' }),
          2,
        );
        await Promise.all([
          drainNotificationDeliveries({ now }),
          drainNotificationDeliveries({ now }),
        ]);
        assert.equal(await Notification.countDocuments({ type: 'ADVISING_DEADLINE' }), 2);
        await queueAdvisingAlerts(new Date('2030-11-03T10:00:00Z'));
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.workflowStatus': 'PROCESSED' } },
        );
        await drainNotificationDeliveries({ now: new Date('2030-11-03T10:00:00Z') });
        assert.equal(await Notification.countDocuments({ type: 'ADVISING_DEADLINE' }), 2);
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.workflowStatus': 'DRAFT' } },
        );
        await AcademicTerm.updateOne(
          { _id: term._id },
          { $set: { advisingDeadline: new Date('2030-11-05T20:00:00Z') } },
        );
        await queueAdvisingAlerts(new Date('2030-11-02T10:00:00Z'));
        await AcademicTerm.updateOne(
          { _id: term._id },
          { $set: { advisingDeadline: new Date('2030-11-06T20:00:00Z') } },
        );
        await drainNotificationDeliveries({ now: new Date('2030-11-02T10:00:00Z') });
        assert.equal(await Notification.countDocuments({ type: 'ADVISING_DEADLINE' }), 2);
        await queueAdvisingAlerts(new Date('2030-11-07T10:00:00Z'));
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'ADVISING_DEADLINE' }),
          6,
        );
        await StudentSchedule.updateOne(
          { student: advising._id, term: term._id },
          { $set: { processedAt: new Date() } },
        );
        await AcademicTerm.updateOne(
          { _id: term._id },
          { $set: { advisingDeadline: new Date('2030-11-10T20:00:00Z') } },
        );
        await queueAdvisingAlerts(new Date('2030-11-07T10:00:00Z'));
        assert.equal(
          await NotificationDelivery.countDocuments({ eventType: 'ADVISING_DEADLINE' }),
          6,
        );
        assert.equal((await request('/calendar-connections/google', admin)).status, 403);
      },
    );
  },
);
