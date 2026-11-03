import assert from 'node:assert/strict';
import test from 'node:test';
import { reconcileCalendarEvents, scheduleCalendarEvents } from './calendarEvents.js';

// REQ-116: these provider doubles record actual reconciliation order without network access.
test('REQ-116 reconciliation tolerates another client deleting obsolete events first', async () => {
  const calls = [];
  const calendar = {
    events: {
      list: async () => ({ data: { items: [{ id: 'obsolete' }] } }),
      insert: async () => calls.push('insert'),
      delete: async () => {
        calls.push('delete');
        throw Object.assign(new Error('deleted'), { code: 410 });
      },
    },
  };
  assert.equal(await reconcileCalendarEvents(calendar, 'calendar', 'term', [{ id: 'desired' }]), 1);
  assert.deepEqual(calls, ['insert', 'delete']);
});

test('REQ-116 reconciliation preserves obsolete series when desired updates fail', async () => {
  const calls = [];
  const calendar = {
    events: {
      list: async () => ({ data: { items: [{ id: 'desired' }, { id: 'obsolete' }] } }),
      update: async () => {
        throw Object.assign(new Error('temporary outage'), { code: 503 });
      },
      delete: async () => calls.push('delete'),
    },
  };
  await assert.rejects(
    reconcileCalendarEvents(calendar, 'calendar', 'term', [{ id: 'desired' }]),
    /outage/,
  );
  assert.deepEqual(calls, []);
});

test('REQ-116 failed obsolete deletions remain retryable', async () => {
  const calendar = {
    events: {
      list: async () => ({ data: { items: [{ id: 'obsolete' }] } }),
      delete: async () => {
        throw Object.assign(new Error('temporary outage'), { code: 503 });
      },
    },
  };
  await assert.rejects(reconcileCalendarEvents(calendar, 'calendar', 'term', []), /outage/);
});

test('REQ-116 generated series preserve Cairo spring daylight saving and avoid future meetings outside term', () => {
  const schedule = {
    _id: 'schedule',
    items: [
      {
        course: { code: 'CSEN 301', name: 'Data structures' },
        slots: [
          {
            _id: 'slot',
            type: 'LECTURE',
            meetings: [
              { day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H1' },
              { day: 'TUE', startTime: '08:15', endTime: '09:45', room: 'H2' },
            ],
          },
        ],
      },
    ],
  };
  const term = {
    _id: 'term',
    teachingStartDate: '2026-04-18T00:00:00Z',
    teachingEndDate: '2026-04-26T00:00:00Z',
  };
  const events = scheduleCalendarEvents(schedule, term);
  assert.equal(events.length, 2);
  assert.equal(events[0].start.dateTime, '2026-04-18T08:15:00+02:00');
  assert.equal(events[1].start.dateTime, '2026-04-21T08:15:00+02:00');
  assert.match(events[0].recurrence[0], /UNTIL=20260426T205959Z$/);
  term.teachingStartDate = '2026-04-25T00:00:00Z';
  const later = scheduleCalendarEvents(schedule, term);
  assert.equal(later.length, 1);
  assert.equal(later[0].start.dateTime, '2026-04-25T08:15:00+03:00');
  assert.equal(later[0].id, events[0].id);
});
