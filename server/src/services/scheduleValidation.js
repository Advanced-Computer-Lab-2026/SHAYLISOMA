import { AppError } from '../utils/AppError.js';
import { SLOT_TYPES } from '../constants/enums.js';

const DAY_NAMES = {
  SAT: 'Saturday',
  SUN: 'Sunday',
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
};

const HOURS = {
  [SLOT_TYPES.LECTURE]: 'lectureHours',
  [SLOT_TYPES.TUTORIAL]: 'tutorialHours',
  [SLOT_TYPES.LAB]: 'labHours',
};

// REQ-28–31: a group can contain multiple weekly meetings. Never match group numbers
// across different offerings: a shared lecture and a tutorial may have different numbers.
export function validateScheduleSlots(
  slots,
  { term, major, semester, complete = false, mandatoryCourseIds = new Set() },
) {
  if (complete && slots.length === 0)
    throw new AppError(409, 'Select courses and their slots first');
  const components = new Map();
  const meetings = [];
  for (const slot of slots) {
    const course = slot.course;
    const offering = slot.offering;
    if (
      !course ||
      !offering ||
      String(slot.term) !== String(term) ||
      String(offering.term) !== String(term) ||
      String(offering.course) !== String(course._id)
    ) {
      throw new AppError(409, 'Every slot must belong to a course offering in the selected term');
    }
    if (!offering.isPublished)
      throw new AppError(409, 'Only published course offerings can be scheduled');
    if (
      major &&
      !offering.eligibleGroups.some(
        // REQ-61: repeats relax semester eligibility, never major eligibility.
        (g) =>
          g.major === major &&
          (g.semester === semester || mandatoryCourseIds.has(String(course._id))),
      )
    ) {
      throw new AppError(409, `${course.code} is not offered for this major and semester`);
    }
    const key = `${course._id}:${slot.type}`;
    if (components.has(key))
      throw new AppError(409, `Choose one ${slot.type.toLowerCase()} group for ${course.code}`);
    components.set(key, slot);
    for (const meeting of slot.meetings) {
      if (meeting.startTime >= meeting.endTime)
        throw new AppError(409, 'A meeting has invalid times');
      const other = meetings.find(
        (m) =>
          m.meeting.day === meeting.day &&
          m.meeting.startTime < meeting.endTime &&
          meeting.startTime < m.meeting.endTime,
      );
      if (other) throw new AppError(409, clashMessage(slot, meeting, other));
      meetings.push({ slot, meeting });
    }
  }
  if (complete) {
    const courses = new Map(slots.map((s) => [String(s.course._id), s.course]));
    for (const [id, course] of courses) {
      for (const [type, field] of Object.entries(HOURS)) {
        const hours = course[field] ?? 0;
        // Matches the existing offerings seeder's rounding for odd curriculum hours.
        if (
          hours > 0 &&
          (components.get(`${id}:${type}`)?.meetings.length ?? 0) < Math.ceil(hours / 2)
        ) {
          throw new AppError(409, `${course.code} needs all its ${type.toLowerCase()} meetings`);
        }
      }
    }
  }
  return slots;
}

function slotLabel(slot) {
  return `${slot.course.code} ${slot.type.toLowerCase()} ${slot.groupNumber ?? ''}`.trim();
}

// Names both groups and the day in words so the Coordinator/Advisor knows which one to change.
function clashMessage(slot, meeting, other) {
  const day = DAY_NAMES[meeting.day] ?? meeting.day;
  // The clash starts when the later of the two meetings starts.
  const at =
    meeting.startTime > other.meeting.startTime ? meeting.startTime : other.meeting.startTime;
  if (other.slot === slot)
    return `${slotLabel(slot)} has two meetings that overlap on ${day} at ${at}`;
  return `${slotLabel(slot)} clashes with ${slotLabel(other.slot)} on ${day} at ${at}`;
}

export function scheduleItems(slots) {
  const items = new Map();
  for (const slot of slots) {
    const course = String(slot.course._id ?? slot.course);
    if (!items.has(course)) items.set(course, { course, slots: [] });
    items.get(course).slots.push(slot._id);
  }
  return [...items.values()];
}
