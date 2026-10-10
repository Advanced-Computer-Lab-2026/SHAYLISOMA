import assert from 'node:assert/strict';
import test from 'node:test';
import {
  weeklyMeetings,
  calendarBounds,
  daysWithoutMeetings,
  meetingsByDay,
  compactTimetable,
  currentCairoDay,
} from '../scheduleCalendar.js';

const course = { _id: 'course-1', code: 'CSEN 301', name: 'Data Structures' };
const items = [
  {
    course,
    slots: [
      {
        _id: 'lecture-1',
        type: 'LECTURE',
        groupNumber: 1,
        meetings: [
          { day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H1' },
          { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'H2' },
        ],
      },
      {
        _id: 'lab-2',
        type: 'LAB',
        groupNumber: 2,
        meetings: [{ day: 'THU', startTime: '15:45', endTime: '17:15', room: 'L2' }],
      },
    ],
  },
];

// REQ-31: test the calculations actually used by WeeklySchedule and SchedulePreview.
test('The calendar keeps every meeting, course, component, group and room without changing API data', () => {
  const before = structuredClone(items);
  const meetings = weeklyMeetings(items);
  assert.equal(meetings.length, 3);
  assert.deepEqual(
    meetings.map((m) => m.room),
    ['H1', 'H2', 'L2'],
  );
  assert.ok(meetings.every((m) => m.course === course));
  assert.equal(meetings[2].type, 'LAB');
  assert.equal(meetings[2].groupNumber, 2);
  assert.equal(new Set(meetings.map((m) => m.key)).size, 3);
  assert.deepEqual(items, before);
});

test('Days off exclude all occupied days in the Saturday to Thursday teaching week', () => {
  assert.deepEqual(daysWithoutMeetings(weeklyMeetings(items)), ['SUN', 'TUE', 'WED']);
  assert.deepEqual(daysWithoutMeetings([]), ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU']);
});

test('The phone agenda lists every teaching day in order with meetings sorted by start time', () => {
  const meetings = [
    { day: 'MON', startTime: '13:45', endTime: '15:15' },
    { day: 'SAT', startTime: '10:00', endTime: '11:30' },
    { day: 'MON', startTime: '08:15', endTime: '09:45' },
  ];
  const agenda = meetingsByDay(meetings);
  assert.deepEqual(
    agenda.map((d) => d.day),
    ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'],
  );
  assert.deepEqual(
    agenda[2].meetings.map((m) => m.startTime),
    ['08:15', '13:45'],
  );
  assert.deepEqual(agenda[1].meetings, []);
  assert.equal(meetings[0].startTime, '13:45');
});

test('Nonstandard early and late meetings extend the full calendar without truncating minutes', () => {
  assert.deepEqual(
    calendarBounds([
      { startTime: '07:10', endTime: '07:40' },
      { startTime: '18:45', endTime: '20:05' },
    ]),
    { first: 430, last: 1205 },
  );
  assert.deepEqual(calendarBounds([]), { first: 480, last: 1080 });
});

test('The compact preview includes multi-meeting lectures and the 15:45 fifth slot', () => {
  const preview = compactTimetable(weeklyMeetings(items));
  assert.equal(preview.fits, true);
  assert.deepEqual(
    preview.blocks.map((b) => [b.day, b.slot]),
    [
      [0, 0],
      [2, 0],
      [5, 4],
    ],
  );
  assert.ok(preview.blocks.every((b) => b.code === 'CSEN 301'));
});

test('The compact preview directs nonstandard or longer meetings to the full calendar', () => {
  for (const meeting of [
    { day: 'SAT', startTime: '07:10', endTime: '07:40' },
    { day: 'SAT', startTime: '08:15', endTime: '11:30' },
    { day: 'FRI', startTime: '08:15', endTime: '09:45' },
  ])
    assert.equal(compactTimetable([meeting]).fits, false);
  assert.deepEqual(compactTimetable([]), { blocks: [], fits: true });
});

test('Today highlighting uses Cairo weekdays and leaves Friday without a teaching column', () => {
  for (let index = 0; index < 7; index += 1) {
    const date = new Date(`2026-10-${String(3 + index).padStart(2, '0')}T12:00:00Z`);
    assert.equal(currentCairoDay(date), index < 6 ? index : -1);
  }
});

test('Today highlighting follows Cairo midnight in summer and winter rather than UTC midnight', () => {
  assert.equal(currentCairoDay(new Date('2026-10-04T20:59:00Z')), 1);
  assert.equal(currentCairoDay(new Date('2026-10-04T21:00:00Z')), 2);
  assert.equal(currentCairoDay(new Date('2027-01-03T21:59:00Z')), 1);
  assert.equal(currentCairoDay(new Date('2027-01-03T22:00:00Z')), 2);
});
