import { StudentSchedule } from '../models/StudentSchedule.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { normalizeCourseCode } from '../models/Course.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { getRegisteredCourses } from './registration.service.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';

// REQ-34: compare unique normalized codes, never array order, counts alone or overlap.
export function sameCourseCodeSet(left, right) {
  const a = new Set(left.map(normalizeCourseCode));
  const b = new Set(right.map(normalizeCourseCode));
  return !a.has('') && !b.has('') && a.size === b.size && [...a].every((code) => b.has(code));
}

// REQ-34: all queries are reads; no swap request or seat reservation is performed.
export async function getEligibleSwapGroups(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (viewer.role !== ROLES.STUDENT || viewer.studentProfile?.studentType !== STUDENT_TYPES.NORMAL)
    throw new AppError(403, 'Eligible destination groups are only available to Normal Students');
  const registration = await getRegisteredCourses(viewer);
  // hasSchedule lets the page tell "you have no schedule yet" apart from "no other group fits".
  if (!registration.hasSchedule || !registration.courses.length)
    return { term: registration.term, hasSchedule: false, groups: [] };
  const schedule = await StudentSchedule.findOne({
    student: viewer._id,
    term: registration.term._id,
  }).select('template');
  if (!schedule) return { term: registration.term, hasSchedule: false, groups: [] };
  const candidates = await ScheduleTemplate.find({
    term: registration.term._id,
    isPublished: true,
    ...(schedule.template && { _id: { $ne: schedule.template } }),
  }).populate({ path: 'slots', options: { retainNullValues: true }, populate: slotPopulation });
  const groups = [];
  for (const candidate of candidates) {
    // Defense in depth for stale or damaged references. Hidden/incomplete templates are not options.
    if (
      !candidate.isPublished ||
      String(candidate.term) !== String(registration.term._id) ||
      String(candidate._id) === String(schedule.template) ||
      candidate.slots.some((slot) => !slot?.course?.code)
    )
      continue;
    const slots = [...new Map(candidate.slots.map((slot) => [String(slot._id), slot])).values()];
    if (
      !sameCourseCodeSet(
        registration.courses.map((course) => course.code),
        slots.map((slot) => slot.course.code),
      )
    )
      continue;
    try {
      validateScheduleSlots(slots, { term: registration.term._id, complete: true });
    } catch (error) {
      if (error instanceof AppError) continue;
      throw error;
    }
    const items = new Map();
    for (const slot of slots) {
      const key = String(slot.course._id);
      if (!items.has(key))
        items.set(key, {
          course: { _id: slot.course._id, code: slot.course.code, name: slot.course.name ?? '' },
          slots: [],
        });
      items.get(key).slots.push({
        _id: slot._id,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room: room ?? '',
        })),
      });
    }
    groups.push({
      _id: candidate._id,
      groupNumber: candidate.groupNumber,
      tutorialNumber: candidate.tutorialNumber ?? 1,
      major: candidate.major,
      semester: candidate.semester,
      items: [...items.values()],
    });
  }
  groups.sort(
    (a, b) =>
      a.groupNumber - b.groupNumber ||
      a.tutorialNumber - b.tutorialNumber ||
      a.major.localeCompare(b.major) ||
      a.semester - b.semester,
  );
  return { term: registration.term, hasSchedule: true, groups };
}
