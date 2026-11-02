import assert from 'node:assert/strict';
import test from 'node:test';
import { encryptTokens, decryptTokens } from './calendarCrypto.js';
import { scheduleCalendarEvents, reconcileCalendarEvents } from './calendarEvents.js';
import { reminderMilestone } from './advisingAlerts.service.js';
import {
  calendarCallbackQuery,
  emptyCalendarBody,
} from '../validators/calendarConnection.validators.js';
import { User } from '../models/User.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { notificationEvents } from './notificationEvents.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';

const ids = [1, 2, 3, 4].map((id) => `00000000000000000000000${id}`);

test('REQ-116 encrypted tokens roundtrip and reject tampering or wrong keys', () => {
  const tokens = { refresh_token: 'private', access_token: 'also-private' };
  const encrypted = encryptTokens(tokens, 'ab'.repeat(32));
  assert.equal(encrypted.includes('private'), false);
  assert.deepEqual(decryptTokens(encrypted, 'ab'.repeat(32)), tokens);
  assert.throws(() => decryptTokens(encrypted, 'ac'.repeat(32)));
  const parts = encrypted.split('.');
  parts[2] = Buffer.from('tampered').toString('base64url');
  assert.throws(() => decryptTokens(parts.join('.'), 'ab'.repeat(32)));
});

test('REQ-116 callback needs exactly one outcome, valid state, and empty mutation bodies', () => {
  const state = 'a'.repeat(64);
  for (const query of [
    { state, code: 'code' },
    { state, error: 'access_denied' },
  ]) {
    assert.equal(calendarCallbackQuery.safeParse(query).success, true);
  }
  for (const query of [
    { state },
    { state, code: 'code', error: 'error' },
    { state: 'bad', code: 'code' },
  ]) {
    assert.equal(calendarCallbackQuery.safeParse(query).success, false);
  }
  assert.equal(emptyCalendarBody.safeParse({ studentId: ids[0] }).success, false);
});

test('REQ-116 recurring events cover every meeting within teaching dates in Cairo', () => {
  const schedule = {
    _id: ids[0],
    items: [
      {
        course: { code: 'CSEN 301', name: 'Data Structures' },
        slots: [
          {
            _id: ids[1],
            type: 'LECTURE',
            offering: { instructors: ['Dr Test'] },
            meetings: [
              { day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H1' },
              { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'H2' },
            ],
          },
        ],
      },
    ],
  };
  const term = {
    _id: ids[2],
    teachingStartDate: '2026-10-23T00:00:00Z',
    teachingEndDate: '2026-11-02T00:00:00Z',
  };
  const events = scheduleCalendarEvents(schedule, term);
  assert.equal(events.length, 2);
  assert.match(events[0].start.dateTime, /^2026-10-24T08:15:00\+03:00$/);
  assert.equal(events[0].location, 'H1');
  assert.match(events[0].description, /Dr Test/);
  assert.match(events[1].recurrence[0], /BYDAY=MO;UNTIL=20261102T215959Z/);
  assert.equal(events[0].start.timeZone, 'Africa/Cairo');
  schedule.items[0].slots[0].meetings[0].room = 'New room';
  assert.equal(scheduleCalendarEvents(schedule, term)[0].id, events[0].id);
  term.teachingStartDate = '2026-10-31T00:00:00Z';
  assert.match(scheduleCalendarEvents(schedule, term)[0].start.dateTime, /\+02:00$/);
  term.teachingEndDate = term.teachingStartDate;
  assert.equal(scheduleCalendarEvents(schedule, term).length, 1);
});

test('REQ-116 reconcile paginates, updates stable IDs and removes obsolete managed events last', async () => {
  const calls = [];
  const calendar = {
    events: {
      list: async ({ pageToken }) => ({
        data: pageToken
          ? { items: [{ id: 'old' }] }
          : { items: [{ id: 'a' }], nextPageToken: 'next' },
      }),
      update: async ({ eventId }) => calls.push(`update:${eventId}`),
      insert: async ({ requestBody }) => calls.push(`insert:${requestBody.id}`),
      delete: async ({ eventId }) => calls.push(`delete:${eventId}`),
    },
  };
  await reconcileCalendarEvents(calendar, 'calendar', ids[0], [{ id: 'a' }, { id: 'b' }]);
  assert.deepEqual(calls, ['update:a', 'insert:b', 'delete:old']);
  calls.length = 0;
  calendar.events.insert = async () => {
    throw new Error('network interruption');
  };
  await assert.rejects(
    reconcileCalendarEvents(calendar, 'calendar', ids[0], [{ id: 'b' }]),
    /interruption/,
  );
  assert.deepEqual(calls, []);
  calendar.events.insert = async () => {
    throw Object.assign(new Error('exists'), { code: 409 });
  };
  await reconcileCalendarEvents(calendar, 'calendar', ids[0], [{ id: 'b' }]);
  assert.deepEqual(calls, ['update:b', 'delete:a', 'delete:old']);
});

test('REQ-121 09:00 Cairo boundaries, latest missed milestone, DST, and deadline cutoff', () => {
  const deadline = '2026-11-02T20:00:00Z';
  assert.equal(reminderMilestone(deadline, '2026-10-30T06:59:59Z'), null);
  assert.equal(reminderMilestone(deadline, '2026-10-30T07:00:00Z'), 3);
  assert.equal(reminderMilestone(deadline, '2026-11-01T07:00:00Z'), 1);
  assert.equal(reminderMilestone(deadline, deadline), null);
  assert.equal(reminderMilestone(deadline, '2026-11-03T00:00:00Z'), null);
});

test('REQ-117/119/120 all hooks resolve recipients server-side and suppress wrong student types', async (t) => {
  let studentType = 'ADVISING';
  const student = () => ({
    _id: ids[0],
    isActive: true,
    fullName: 'Student',
    role: 'STUDENT',
    studentProfile: { studentType, assignedAdvisor: ids[1], studentId: '64-12345' },
  });
  t.mock.method(User, 'findOne', () => ({ session: async () => student() }));
  const queries = [];
  t.mock.method(User, 'find', (query) => {
    queries.push(query);
    return {
      session: async () => [{ _id: query.role === 'ADVISOR' ? ids[1] : ids[2], role: query.role }],
    };
  });
  const writes = [];
  t.mock.method(NotificationDelivery, 'updateOne', async (filter, update, options) =>
    writes.push({ filter, update, options }),
  );
  for (const [type, definition] of Object.entries(notificationEvents)) {
    studentType = definition.audience === 'NORMAL' ? 'NORMAL' : 'ADVISING';
    assert.equal(
      await publishNotificationEvent(
        { type, studentId: ids[0], resourceId: ids[3], transitionId: 'v1' },
        { session: 'transaction' },
      ),
      1,
      type,
    );
  }
  assert.equal(writes.length, Object.keys(notificationEvents).length);
  assert.ok(writes.every((write) => write.options.session === 'transaction'));
  assert.ok(queries.some((query) => query.role === 'COORDINATOR' && query.isActive));
  assert.ok(queries.some((query) => query.role === 'ADVISOR' && query._id === ids[1]));
  studentType = 'NORMAL';
  assert.equal(
    await publishNotificationEvent({
      type: 'GRADUATION_PLAN_SUBMITTED',
      studentId: ids[0],
      resourceId: ids[3],
      transitionId: 'v1',
    }),
    0,
  );
  await assert.rejects(
    publishNotificationEvent({
      type: 'SCHEDULE_PROCESSED',
      studentId: ids[0],
      resourceId: ids[3],
      transitionId: '1',
      recipient: ids[1],
    }),
    { status: 400 },
  );
});
