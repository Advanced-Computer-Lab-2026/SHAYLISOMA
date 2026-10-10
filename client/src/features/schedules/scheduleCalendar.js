import { DAYS } from '../../constants/enums.js';

export const scheduleDays = Object.values(DAYS);
const starts = ['08:15', '10:00', '11:45', '13:45', '15:45'];
const ends = ['09:45', '11:30', '13:15', '15:15', '17:15'];

export function minutesFromTime(time) {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

// REQ-31: both views use every meeting from the persisted selection, including multi-meeting slots.
export function weeklyMeetings(items) {
  return items.flatMap((item) =>
    item.slots.filter(Boolean).flatMap((slot) =>
      slot.meetings.map((meeting, index) => ({
        ...meeting,
        course: item.course,
        type: slot.type,
        groupNumber: slot.groupNumber,
        key: `${slot._id}-${index}`,
      })),
    ),
  );
}

export function calendarBounds(meetings) {
  return {
    first: Math.min(8 * 60, ...meetings.map((m) => minutesFromTime(m.startTime))),
    last: Math.max(18 * 60, ...meetings.map((m) => minutesFromTime(m.endTime))),
  };
}

export function daysWithoutMeetings(meetings) {
  return scheduleDays.filter((day) => !meetings.some((meeting) => meeting.day === day));
}

// Phone agenda: every teaching day in week order, its meetings sorted by start time.
export function meetingsByDay(meetings) {
  return scheduleDays.map((day) => ({
    day,
    meetings: meetings
      .filter((meeting) => meeting.day === day)
      .sort((a, b) => minutesFromTime(a.startTime) - minutesFromTime(b.startTime)),
  }));
}

export function compactTimetable(meetings) {
  const blocks = meetings.map((meeting) => ({
    code: meeting.course?.code,
    type: meeting.type,
    day: scheduleDays.indexOf(meeting.day),
    slot: starts.indexOf(meeting.startTime),
    endTime: meeting.endTime,
  }));
  return {
    blocks,
    fits: blocks.every(
      (block) => block.day >= 0 && block.slot >= 0 && block.endTime === ends[block.slot],
    ),
  };
}

export function currentCairoDay(date = new Date()) {
  // Short weekday names match the existing SAT–THU enum. Friday deliberately has no column.
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    weekday: 'short',
  })
    .format(date)
    .toUpperCase();
  return scheduleDays.indexOf(day);
}
