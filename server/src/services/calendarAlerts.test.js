import assert from 'node:assert/strict';
import test from 'node:test';
import { encryptTokens, decryptTokens } from './calendarCrypto.js';
import { scheduleCalendarEvents, reconcileCalendarEvents } from './calendarEvents.js';
import { reminderMilestone, queueAdvisingAlerts, resolveAlert } from './advisingAlerts.service.js';
import {
  calendarCallbackQuery,
  emptyCalendarBody,
} from '../validators/calendarConnection.validators.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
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

// REQ-121
test('REQ-121 deadline reminders require an unprocessed current-term advising schedule', async (t) => {
  const term = {
    _id: '000000000000000000000010',
    advisingDeadline: new Date('2026-12-03T21:59:00Z'),
  };
  const advisorId = ids[1];
  const omarId = '000000000000000000000011';
  const youssefId = '000000000000000000000012';
  const now = new Date('2026-11-30T08:00:00Z');
  let openSchedules = [{ student: omarId }, { student: youssefId }];
  const scheduleQueries = [];
  const userQueries = [];
  const deliveries = [];

  t.mock.method(AcademicTerm, 'findOne', async () => term);
  t.mock.method(StudentSchedule, 'find', (query) => {
    scheduleQueries.push(query);
    return { select: async () => openSchedules };
  });
  t.mock.method(User, 'find', (query) => {
    userQueries.push(query);
    return {
      select: async () => {
        if (query['studentProfile.consecutiveProbationSemesters'] === 2) return [];
        if (query._id?.$in) {
          return [
            {
              _id: omarId,
              fullName: 'Omar Hassan',
              studentProfile: { studentId: '99-9201', assignedAdvisor: advisorId },
            },
            {
              _id: youssefId,
              fullName: 'Youssef Ahmed',
              studentProfile: { studentId: '99-9203', assignedAdvisor: advisorId },
            },
          ];
        }
        return [{ _id: advisorId }, { _id: ids[2] }];
      },
    };
  });
  t.mock.method(NotificationDelivery, 'updateOne', async (_filter, update) => {
    deliveries.push(update.$setOnInsert);
  });

  await queueAdvisingAlerts(now);
  assert.deepEqual(scheduleQueries[0], {
    term: term._id,
    source: 'ADVISING',
    processedAt: null,
  });
  const queuedStudentQuery = userQueries.find((query) => query._id?.$in);
  assert.deepEqual(queuedStudentQuery._id.$in, [omarId, youssefId]);
  assert.equal(queuedStudentQuery['studentProfile.workflowStatus'].$ne, 'PROCESSED');
  assert.equal(deliveries.filter((d) => d.eventType === 'ADVISING_DEADLINE').length, 2);

  userQueries.length = 0;
  const delivery = deliveries.find((d) => d.eventType === 'ADVISING_DEADLINE');
  const resolved = await resolveAlert(
    delivery,
    {
      _id: advisorId,
      role: 'ADVISOR',
      advisorProfile: { isInAdvisingSystem: true },
    },
    now,
  );
  assert.equal(userQueries.length, 1);
  assert.deepEqual(userQueries[0]._id.$in, [omarId, youssefId]);
  assert.equal(userQueries[0]['studentProfile.assignedAdvisor'], advisorId);
  assert.match(resolved.message, /^2 assigned advising schedule\(s\) remain open\./);
  assert.match(resolved.message, /Omar Hassan \(99-9201\)/);
  assert.match(resolved.message, /Youssef Ahmed \(99-9203\)/);

  openSchedules = [];
  deliveries.length = 0;
  userQueries.length = 0;
  await queueAdvisingAlerts(now);
  assert.equal(deliveries.filter((d) => d.eventType === 'ADVISING_DEADLINE').length, 0);
  assert.equal(
    userQueries.some((query) => Boolean(query._id?.$in)),
    false,
  );

  userQueries.length = 0;
  const cancelled = await resolveAlert(
    delivery,
    {
      _id: advisorId,
      role: 'ADVISOR',
      advisorProfile: { isInAdvisingSystem: true },
    },
    now,
  );
  assert.equal(cancelled, null);
  assert.equal(userQueries.length, 0);
});
