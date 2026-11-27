import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { mock } from 'node:test';
import { google } from 'googleapis';

// REQ-116–121: real Postman execution against isolated MongoDB; providers never leave this process.
assert.ok(process.env.SCHEDULE_TEST_MONGO_URI, 'Set SCHEDULE_TEST_MONGO_URI to a replica set');
assert.ok(process.env.POSTMAN_CLI_PATH, 'Set POSTMAN_CLI_PATH to the official Postman executable');
process.env.GOOGLE_CLIENT_ID = 'postman-local-test-client';
process.env.GOOGLE_CLIENT_SECRET = 'postman-local-test-secret';
process.env.GOOGLE_REDIRECT_URI = 'http://localhost:5173/api/calendar-connections/google/callback';
process.env.CALENDAR_ENCRYPTION_KEY = 'ac'.repeat(32);
const { startTestEnvironment, models } = await import('./helpers/test-environment.js');
const { publishNotificationEvent } = await import('../services/notificationPublisher.service.js');
const { queueAdvisingAlerts } = await import('../services/advisingAlerts.service.js');
const { drainNotificationDeliveries } = await import('../services/notificationDelivery.service.js');
const { signToken } = await import('../utils/token.js');
const { User, Notification, NotificationDelivery, AcademicTerm, CalendarConnection } = models;
const cleanup = [];
let timer;
let drain;
const output = path.resolve(
  process.env.POSTMAN_REPORT_DIR ?? path.join(tmpdir(), `advisa-postman-${Date.now()}`),
);
await mkdir(output, { recursive: true });
const collection = fileURLToPath(
  new URL('../../../docs/postman/REQ-116-121.postman_collection.json', import.meta.url),
);
const providerCalls = { exchanges: 0, refreshes: 0, revocations: 0, creates: 0, updates: 0 };
const events = new Map();
const mail = [];
const fakeCalendar = {
  calendars: {
    insert: async () => ({ data: { id: 'postman-local-calendar' } }),
    get: async () => ({ data: {} }),
  },
  events: {
    list: async () => ({ data: { items: [...events.values()] } }),
    insert: async ({ requestBody }) => {
      providerCalls.creates++;
      events.set(requestBody.id, requestBody);
      return { data: requestBody };
    },
    update: async ({ eventId, requestBody }) => {
      providerCalls.updates++;
      events.set(eventId, { ...requestBody, id: eventId });
      return { data: requestBody };
    },
    delete: async ({ eventId }) => events.delete(eventId),
  },
};
mock.method(google.auth.OAuth2.prototype, 'getToken', async () => {
  providerCalls.exchanges++;
  return { tokens: { refresh_token: 'fixture-refresh', access_token: 'fixture-access' } };
});
mock.method(google.auth.OAuth2.prototype, 'refreshAccessToken', async () => {
  providerCalls.refreshes++;
  return { credentials: { access_token: 'fixture-refreshed-access' } };
});
mock.method(google.auth.OAuth2.prototype, 'revokeToken', async () => {
  providerCalls.revocations++;
  return {};
});
mock.method(google, 'calendar', () => fakeCalendar);

try {
  const env = await startTestEnvironment({ after: (callback) => cleanup.push(callback) });
  const { normal, secondNormal, advising, advisor, secondAdvisor, coordinator, admin } = env;
  await env.assign();
  await env.createAdvisingSchedule();
  await User.updateOne(
    { _id: advising._id },
    {
      $set: {
        'studentProfile.assignedAdvisor': advisor._id,
        'studentProfile.workflowStatus': 'DRAFT',
        'studentProfile.academicStanding': 'PROBATION',
        'studentProfile.consecutiveProbationSemesters': 2,
      },
    },
  );
  const inactive = await User.create({
    fullName: 'Inactive Postman student',
    email: 'inactive-postman@student.guc.edu.eg',
    passwordHash: (await User.findById(normal._id).select('+passwordHash')).passwordHash,
    role: 'STUDENT',
    isActive: false,
    studentProfile: {
      studentId: '65-6999',
      studentType: 'NORMAL',
      major: 'CS',
      currentSemester: 3,
    },
  });
  const deadline = new Date();
  deadline.setUTCDate(deadline.getUTCDate() + 3);
  deadline.setUTCHours(20, 59, 0, 0);
  await AcademicTerm.updateOne({ _id: env.term._id }, { $set: { advisingDeadline: deadline } });
  // Missing teammate workflows are represented by internal events, not fabricated public APIs.
  const fixtureEvents = [
    ['SWAP_OPENED', normal],
    ['PAYMENT_COMPLETED', advising],
    ['SLOT_CHANGE_SUBMITTED', advising],
    ['GRADUATION_PLAN_SUBMITTED', advising],
  ];
  for (const [type, student] of fixtureEvents) {
    await publishNotificationEvent({
      type,
      studentId: String(student._id),
      resourceId: String(student._id),
      transitionId: 'postman-fixture',
    });
  }
  // Use a controlled eligible clock so this test also works before 09:00 Cairo.
  const alertNow = new Date(deadline.getTime() - 2 * 86_400_000);
  await queueAdvisingAlerts(alertNow);
  const send = async (message) => {
    mail.push(message);
    return { delivered: true };
  };
  await drainNotificationDeliveries({ now: alertNow, send });
  const ownNotification = await Notification.findOne({ user: normal._id, type: 'SWAP_OPENED' });
  assert.ok(ownNotification);
  assert.equal(mail.length, 1);
  // This small worker only drains events committed by actual collection API actions.
  timer = setInterval(() => {
    if (drain) return;
    drain = (async () => {
      try {
        await drainNotificationDeliveries({ now: alertNow, send });
      } finally {
        drain = null;
      }
    })();
  }, 30);
  const environment = {
    name: 'Disposable REQ-116–121 Postman fixture',
    values: [
      ['baseUrl', `${env.baseUrl}/api`],
      ['password', 'TeamScheduleTests2026!'],
      ['normalEmail', normal.email],
      ['secondNormalEmail', secondNormal.email],
      ['advisingEmail', advising.email],
      ['advisorEmail', advisor.email],
      ['secondAdvisorEmail', secondAdvisor.email],
      ['coordinatorEmail', coordinator.email],
      ['adminEmail', admin.email],
      ['inactiveToken', signToken(inactive)],
      ['normalId', String(normal._id)],
      ['advisingId', String(advising._id)],
      ['advisorId', String(advisor._id)],
      ['secondAdvisorId', String(secondAdvisor._id)],
      ['notificationId', String(ownNotification._id)],
    ].map(([key, value]) => ({ key, value, enabled: true })),
  };
  const environmentPath = path.join(output, 'fixture.postman_environment.json');
  await writeFile(environmentPath, JSON.stringify(environment, null, 2));
  let result;
  try {
    result = await promisify(execFile)(
      process.env.POSTMAN_CLI_PATH,
      [
        'collection',
        'run',
        collection,
        '-e',
        environmentPath,
        '--delay-request',
        '100',
        '--no-report-events',
      ],
      { maxBuffer: 8 * 1024 * 1024, timeout: 180_000 },
    );
  } catch (error) {
    await writeFile(path.join(output, 'postman-cli.txt'), error.stdout + error.stderr);
    process.stdout.write(error.stdout ?? '');
    process.stderr.write(error.stderr ?? '');
    throw error;
  }
  await writeFile(path.join(output, 'postman-cli.txt'), result.stdout + result.stderr);
  process.stdout.write(result.stdout);
  clearInterval(timer);
  if (drain) await drain;
  // Inspect the database after Postman to prove changes survived subsequent API requests.
  const persisted = await Notification.findById(ownNotification._id);
  assert.equal(persisted.isRead, true);
  assert.ok(persisted.readAt);
  const connection = await CalendarConnection.findOne({ student: normal._id }).select(
    '+encryptedTokens',
  );
  assert.equal(connection.connectedAt, undefined);
  assert.equal(connection.encryptedTokens, undefined);
  assert.equal(connection.calendarId, 'postman-local-calendar');
  assert.equal(await CalendarConnection.countDocuments({ student: secondNormal._id }), 0);
  assert.equal(events.size, 5);
  assert.equal(providerCalls.exchanges, 1);
  assert.equal(providerCalls.refreshes, 2);
  assert.equal(providerCalls.revocations, 1);
  assert.equal(mail.length, 1);
  assert.equal(
    await NotificationDelivery.countDocuments({
      eventType: 'ADVISOR_ASSIGNED',
      recipient: secondAdvisor._id,
    }),
    1,
  );
  assert.equal(
    await Notification.countDocuments({ user: secondAdvisor._id, type: 'ADVISOR_ASSIGNED' }),
    1,
  );
  const summary = {
    database: env.dbName,
    providerMode: 'mocked Google OAuth/Calendar and mocked email sender; no external calls',
    providerCalls,
    retainedCalendarEvents: events.size,
    mockedEmails: mail.length,
    postRunPersistenceAssertions: 13,
    artifacts: output,
  };
  await writeFile(path.join(output, 'fixture-summary.json'), JSON.stringify(summary, null, 2));
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
} finally {
  clearInterval(timer);
  if (drain) await drain;
  mock.restoreAll();
  for (const callback of cleanup.reverse()) await callback();
}
