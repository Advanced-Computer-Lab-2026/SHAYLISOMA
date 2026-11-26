// REQ-58: how a lecture / tutorial / lab group reads in the advising draft's group pickers.
import { labelFor } from '../../../../constants/labels.js';
import { minutesFromTime } from '../../scheduleCalendar.js';

const ORDER = { LECTURE: 1, TUTORIAL: 2, LAB: 3 };

export const componentOrder = (type) => ORDER[type] ?? 99;

/**
 * Seats still free: capacity minus the seats taken (students' schedules and saved drafts).
 * The page passes the student's own held seats already subtracted.
 */
export function seatsLeft(slot) {
  return Math.max(0, Number(slot.capacity ?? 0) - Number(slot.assignedCount ?? 0));
}

export const isFull = (slot) => seatsLeft(slot) === 0;

/** 'Sat 08:15–09:45 · H9' for each meeting of the group */
export function meetingsLabel(slot) {
  const meetings = slot.meetings ?? [];
  if (meetings.length === 0) return 'Time pending';
  return meetings
    .map(
      (meeting) =>
        `${labelFor(meeting.day).slice(0, 3)} ${meeting.startTime}–${meeting.endTime} · ${
          meeting.room || 'Room pending'
        }`,
    )
    .join(', ');
}

export function seatsLabel(slot) {
  const left = seatsLeft(slot);
  if (left === 0) return 'Full';
  return `${left} ${left === 1 ? 'seat' : 'seats'} left`;
}

/** 'Lecture 1 · Sat 08:15–09:45 · H9 · 12 seats left' */
export function slotOptionLabel(slot) {
  return `${labelFor(slot.type)} ${slot.groupNumber ?? ''} · ${meetingsLabel(slot)} · ${seatsLabel(
    slot,
  )}`;
}

/** 'Group 1 · Sat 08:15, Sun 08:15': the chosen group, short enough for a table cell */
export function slotCompactLabel(slot) {
  const meetings = slot.meetings ?? [];
  const when = meetings.length
    ? meetings
        .map((meeting) => `${labelFor(meeting.day).slice(0, 3)} ${meeting.startTime}`)
        .join(', ')
    : 'Time pending';
  return `Group ${slot.groupNumber ?? ''} · ${when}`;
}

/** 'CSEN 601 Lecture 1' for the list of chosen groups */
export function slotShortLabel(slot) {
  return `${slot.course?.code ?? 'Course'} ${labelFor(slot.type)} ${slot.groupNumber ?? ''}`;
}

/** 'G1 · Sat 08:15': a picked group as a solid chip in the advising table */
export function slotChipLabel(slot) {
  const meetings = slot.meetings ?? [];
  const when = meetings.length
    ? meetings
        .map((meeting) => `${labelFor(meeting.day).slice(0, 3)} ${meeting.startTime}`)
        .join(', ')
    : 'Time pending';
  return `G${slot.groupNumber ?? ''} · ${when}`;
}

/** How many pairs of picked meetings overlap on the same day (shown, never enforced here). */
export function countClashes(slots) {
  const meetings = slots.flatMap((slot, slotIndex) =>
    (slot.meetings ?? []).map((meeting) => ({ ...meeting, slotIndex })),
  );
  let clashes = 0;
  meetings.forEach((a, index) => {
    meetings.slice(index + 1).forEach((b) => {
      if (
        a.slotIndex !== b.slotIndex &&
        a.day === b.day &&
        minutesFromTime(a.startTime) < minutesFromTime(b.endTime) &&
        minutesFromTime(b.startTime) < minutesFromTime(a.endTime)
      )
        clashes += 1;
    });
  });
  return clashes;
}
