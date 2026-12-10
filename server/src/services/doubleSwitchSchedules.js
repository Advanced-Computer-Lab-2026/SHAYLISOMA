import { createHash } from 'node:crypto';
import { ROLES, SCHEDULE_SOURCES, STUDENT_TYPES, SWAP_STATUSES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';

export const doubleSwitchSchedulePopulation = [
  { path: 'template', select: 'term isPublished groupNumber tutorialNumber major semester slots' },
  { path: 'items.course', select: 'code name creditHours' },
  {
    path: 'items.slots',
    options: { retainNullValues: true },
    populate: slotPopulation.map((path) => ({ ...path, ordered: true })),
  },
];

export const doubleSwitchStudentFilter = {
  role: ROLES.STUDENT,
  isActive: true,
  'studentProfile.studentType': STUDENT_TYPES.NORMAL,
};

export function isActiveNormalStudent(student) {
  return (
    student?.role === ROLES.STUDENT &&
    student.isActive === true &&
    student.studentProfile?.studentType === STUDENT_TYPES.NORMAL
  );
}

export function fingerprint(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function beforeDoubleSwitchDeadline(term, now) {
  return term?.isCurrent === true && now < new Date(term.swapDeadline);
}

export function scheduleItemsForRotation(schedule) {
  return schedule.items.map(({ course, slots }) => ({
    course: course._id,
    slots: slots.map((slot) => slot._id),
  }));
}

function displayAssignment(schedule) {
  const { _id, groupNumber, tutorialNumber, major, semester } = schedule.template;
  return {
    template: _id,
    groupNumber,
    tutorialNumber: tutorialNumber ?? 1,
    major,
    semester,
    items: schedule.items.map(({ course, slots }) => ({
      code: course.code,
      name: course.name ?? '',
      slots: slots.map(({ type, groupNumber: group, meetings }) => ({
        type,
        groupNumber: group,
        meetings: meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room: room ?? '',
        })),
      })),
    })),
  };
}

export function usableSwapSlot(slot) {
  return (
    Number.isInteger(slot.assignedCount) &&
    Number.isInteger(slot.capacity) &&
    slot.assignedCount >= 1 &&
    slot.assignedCount <= slot.capacity
  );
}

export function hasConsistentSeatCounts(cycle) {
  const membersPerSlot = new Map();
  for (const { slots } of cycle) {
    for (const slot of slots) {
      const id = String(slot._id);
      const occupants = (membersPerSlot.get(id) ?? 0) + 1;
      if (occupants > slot.assignedCount) return false;
      membersPerSlot.set(id, occupants);
    }
  }
  return true;
}

export function doubleSwitchCandidate({ request, student, schedule }, term, now) {
  if (
    !beforeDoubleSwitchDeadline(term, now) ||
    !isActiveNormalStudent(student) ||
    request?.status !== SWAP_STATUSES.OPEN ||
    String(request.term) !== String(term._id) ||
    String(request.requester) !== String(student._id) ||
    String(schedule?.student) !== String(student._id) ||
    String(schedule?.term) !== String(term._id) ||
    !schedule.processedAt ||
    schedule.source !== SCHEDULE_SOURCES.TEMPLATE ||
    !schedule.template?.isPublished ||
    String(schedule.template.term) !== String(term._id) ||
    String(request.requesterSchedule?.template) !== String(schedule.template._id) ||
    request.scheduleVersion !== schedule.version ||
    !schedule.items?.length ||
    schedule.items.some(
      ({ course, slots }) =>
        !course?.code ||
        !Number.isFinite(course.creditHours) ||
        course.creditHours < 0 ||
        !slots?.length ||
        slots.some((slot) => !slot?.course || String(slot.course._id) !== String(course._id)),
    )
  )
    return null;

  const slots = schedule.items.flatMap((item) => item.slots);
  const slotIds = slots.map((slot) => String(slot._id)).sort();
  const templateSlots = schedule.template.slots.map(String).sort();
  if (
    slotIds.length !== templateSlots.length ||
    slotIds.some((id, index) => id !== templateSlots[index]) ||
    slots.some((slot) => !usableSwapSlot(slot))
  )
    return null;

  try {
    validateScheduleSlots(slots, { term: term._id, complete: true });
  } catch (error) {
    if (error instanceof AppError) return null;
    throw error;
  }

  const original = displayAssignment(schedule);
  return {
    schedule,
    requestedAt: request.createdAt,
    slots,
    slotIds,
    template: String(schedule.template._id),
    courseCodes: original.items.map(({ code }) => code),
    destinations: new Set(request.desiredGroups.map((group) => String(group.template))),
    participant: {
      student: student._id,
      request: request._id,
      scheduleVersion: schedule.version,
      fingerprint: fingerprint([String(schedule._id), schedule.version, slotIds, original]),
      original,
    },
  };
}
