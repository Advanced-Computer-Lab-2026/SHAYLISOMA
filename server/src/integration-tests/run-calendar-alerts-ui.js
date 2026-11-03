import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { mock } from 'node:test';
import { google } from 'googleapis';

// REQ-116–121: optional manual UI fixture; never imported by app/server or used in production.
assert.ok(process.env.SCHEDULE_TEST_MONGO_URI, 'Set SCHEDULE_TEST_MONGO_URI to a replica set');
process.env.CLIENT_URL = 'http://127.0.0.1:5179';
process.env.GOOGLE_CLIENT_ID = 'ui-local-test-client';
process.env.GOOGLE_CLIENT_SECRET = 'ui-local-test-secret';
process.env.GOOGLE_REDIRECT_URI = `${process.env.CLIENT_URL}/api/calendar-connections/google/callback`;
process.env.CALENDAR_ENCRYPTION_KEY = 'ad'.repeat(32);
const { startTestEnvironment, models } = await import('./helpers/test-environment.js');
const { drainNotificationDeliveries } = await import('../services/notificationDelivery.service.js');
const cleanup = [];
const events = new Map();
let scenario = 'success';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const providerCalls = { exchanges: 0, refreshes: 0, revocations: 0, inserts: 0, updates: 0 };

mock.method(google.auth.OAuth2.prototype, 'generateAuthUrl', ({ state }) => {
  const url = new URL(process.env.GOOGLE_REDIRECT_URI);
  url.searchParams.set('state', state);
  url.searchParams.set(
    scenario === 'cancelled' ? 'error' : 'code',
    scenario === 'cancelled' ? 'access_denied' : 'ui-fixture-code',
  );
  return url.toString();
});
mock.method(google.auth.OAuth2.prototype, 'getToken', async () => {
  providerCalls.exchanges++;
  return { tokens: { refresh_token: 'ui-fixture-refresh', access_token: 'ui-fixture-access' } };
});
mock.method(google.auth.OAuth2.prototype, 'refreshAccessToken', async () => {
  providerCalls.refreshes++;
  if (scenario === 'slow') await delay(2000);
  if (scenario === 'revoked') throw Object.assign(new Error('revoked'), { code: 401 });
  return { credentials: { access_token: 'ui-fixture-refreshed' } };
});
mock.method(google.auth.OAuth2.prototype, 'revokeToken', async () => {
  providerCalls.revocations++;
  return {};
});
mock.method(google, 'calendar', () => ({
  calendars: {
    get: async () => ({ data: {} }),
    insert: async () => ({ data: { id: `ui-calendar-${events.size + 1}` } }),
  },
  events: {
    list: async ({ calendarId }) => {
      if (scenario === 'quota')
        throw Object.assign(new Error('quota'), {
          code: 403,
          response: { data: { error: { errors: [{ reason: 'rateLimitExceeded' }] } } },
        });
      return { data: { items: [...(events.get(calendarId)?.values() ?? [])] } };
    },
    insert: async ({ calendarId, requestBody }) => {
      providerCalls.inserts++;
      if (!events.has(calendarId)) events.set(calendarId, new Map());
      events.get(calendarId).set(requestBody.id, requestBody);
      return { data: requestBody };
    },
    update: async ({ calendarId, eventId, requestBody }) => {
      providerCalls.updates++;
      events.get(calendarId).set(eventId, { ...requestBody, id: eventId });
      return { data: requestBody };
    },
    delete: async ({ calendarId, eventId }) => events.get(calendarId)?.delete(eventId),
  },
}));

const fixture = await startTestEnvironment({ after: (callback) => cleanup.push(callback) });
await fixture.assign();
await fixture.createAdvisingSchedule();
await models.User.updateOne(
  { _id: fixture.advising._id },
  {
    $set: { 'studentProfile.assignedAdvisor': fixture.advisor._id },
  },
);
await drainNotificationDeliveries({ send: async () => ({ delivered: true }) });
const controls = createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.method === 'GET' && req.url === '/status') {
    const connection = await models.CalendarConnection.findOne({ student: fixture.normal._id });
    res.end(
      JSON.stringify({
        scenario,
        providerCalls,
        retainedEvents: [...events.values()].reduce((n, calendar) => n + calendar.size, 0),
        connected: Boolean(connection?.connectedAt),
      }),
    );
    return;
  }
  if (req.method === 'POST' && req.url === '/scenario') {
    let data = '';
    for await (const chunk of req) data += chunk;
    const requested = JSON.parse(data).scenario;
    if (!['success', 'cancelled', 'slow', 'quota', 'revoked'].includes(requested)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ message: 'Unknown test scenario' }));
      return;
    }
    scenario = requested;
    res.end(JSON.stringify({ scenario }));
    return;
  }
  res.statusCode = 404;
  res.end('{}');
});
controls.listen(0, '127.0.0.1');
await once(controls, 'listening');
const statePath = path.join(tmpdir(), 'advisa-req116-review-ui.json');
await writeFile(
  statePath,
  JSON.stringify({
    apiPort: new URL(fixture.baseUrl).port,
    controlUrl: `http://127.0.0.1:${controls.address().port}`,
    dbName: fixture.dbName,
    providerMode: 'in-process Google double; no external provider calls',
  }),
);
console.info(`Isolated UI fixture ready. State: ${statePath}`);
console.info(
  'Accounts: student0@student.guc.edu.eg, student2@student.guc.edu.eg, staff1@guc.edu.eg. Password: TeamScheduleTests2026! (test fixture only).',
);
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await new Promise((resolve) => controls.close(resolve));
  mock.restoreAll();
  for (const callback of cleanup.reverse()) await callback();
  process.exit(0);
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
process.stdin.on('data', (data) => {
  if (data.toString().trim() === 'stop') void close();
});
process.stdin.resume();
