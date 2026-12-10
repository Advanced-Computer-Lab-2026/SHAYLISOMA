import { withScheduleCoverageWrite } from './schedulePreparationCoverage.service.js';
import { closeCaseGrant } from './advisorDelegationAccess.service.js';
// Owner: Person 8 (Sprint 2) — building, finalising and reopening an advising schedule one action
// at a time: add/remove a course (REQ-71/72), its lecture/tutorial/lab groups (REQ-75–78), the
// validation issues (REQ-79), Ready for Student Review (REQ-80), process (REQ-81), reopen (REQ-82).
// Every change re-checks the edit lock and the draft version, and moves seats atomically.
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import {
  ADVISING_WORKFLOW_STATUSES as S,
  RESULT_STATUSES,
  SCHEDULE_SOURCES,
  SLOT_TYPES,
} from '../constants/enums.js';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { AppError } from '../utils/AppError.js';
import {
  EDITABLE_STATUSES,
  activeExtraHours,
  assertStaffViewer,
  creditHourSummary,
  editLock,
  getAdvisingSchedule,
  getAdvisingStudent,
  getCurrentTerm,
  mandatoryCourseResults,
  validateBachelorCompanions,
  validateCreditHours,
} from './advisingSchedule.service.js';
import { INELIGIBLE_REASONS, getEligibleCourses } from './advisingEligibility.service.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';
import { recordScheduleActivity } from './scheduleActivity.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { markAdvisingDraftSaved, moveAdvisingWorkflow } from './workflow.service.js';

const COURSE_FIELDS =
  'code name type creditHours lectureHours tutorialHours labHours prerequisites';
// The course fields that say which components a course needs (REQ-76/80)
const HOURS_FIELD = {
  [SLOT_TYPES.LECTURE]: 'lectureHours',
  [SLOT_TYPES.TUTORIAL]: 'tutorialHours',
  [SLOT_TYPES.LAB]: 'labHours',
};
const TYPE_ORDER = [SLOT_TYPES.LECTURE, SLOT_TYPES.TUTORIAL, SLOT_TYPES.LAB];
const DAY_NAMES = {
  SAT: 'Saturday',
  SUN: 'Sunday',
  MON: 'Monday',
  TUE: 'Tuesday',
  WED: 'Wednesday',
  THU: 'Thursday',
};

const STALE = 'The advising schedule was updated by someone else. Reload it before trying again';

// REQ-81: statuses the schedule can be processed from. The others mean something is still open:
// a slot-change request (P3), a coordinator approval (P6) or a payment choice (P10).
const PROCESSABLE_STATUSES = [
  S.READY_FOR_STUDENT_REVIEW,
  S.READY_TO_PROCESS,
  S.DEFERRED_TO_NEXT_INSTALLMENT,
];
const PROCESS_BLOCKED_BY = {
  [S.CHANGE_REQUEST_PENDING]:
    'A slot-change request is pending. Approve or reject it before processing the schedule',
  [S.PENDING_APPROVAL]:
    'A request is waiting for coordinator approval. Process the schedule once it is decided',
  [S.AWAITING_PAYMENT_CHOICE]:
    "The student hasn't chosen how to pay for the extra hours yet. Process the schedule after they do",
};

const typeLabel = (type) => type.toLowerCase();
const groupLabel = (slot) =>
  `${slot.course?.code ?? 'Course'} ${typeLabel(slot.type)} group ${slot.groupNumber}`;
const requiredTypes = (course) =>
  TYPE_ORDER.filter((type) => (course?.[HOURS_FIELD[type]] ?? 0) > 0);

function assertVersion(schedule, version) {
  if (version !== schedule.version) throw new AppError(409, STALE);
}

/**
 * The student's draft for the current term with every course and group populated. `editable`
 * also applies the edit lock (processed, in review, deadline passed) that REQ-6 requires.
 */
async function loadDraft(studentId, viewer, { editable = true, session = null } = {}) {
  assertStaffViewer(viewer);
  const [student, term] = session
    ? [
        await getAdvisingStudent(studentId, session),
        await getCurrentTerm(session, viewer.scheduleTerm),
      ]
    : await Promise.all([getAdvisingStudent(studentId), getCurrentTerm(null, viewer.scheduleTerm)]);
  const schedule = await StudentSchedule.findOne({ student: student._id, term: term._id })
    .session(session)
    .populate('items.course', COURSE_FIELDS)
    .populate({
      path: 'items.slots',
      populate: [
        { path: 'course', select: COURSE_FIELDS },
        { path: 'offering', select: 'course term eligibleGroups isPublished' },
      ],
    });
  if (!schedule) throw new AppError(409, 'Create the draft schedule first');
  if (schedule.source !== SCHEDULE_SOURCES.ADVISING)
    throw new AppError(409, 'The existing schedule is not an advising schedule');
  if (editable) {
    const lock = editLock(student, term, schedule);
    if (lock) throw new AppError(409, lock);
  }
  return { student, term, schedule };
}

const findItem = (schedule, courseId) =>
  schedule.items.find((item) => String(item.course?._id ?? item.course) === String(courseId));

// Stored shape of the draft's items ({ course, slots: [ids] }) after a change
const storedItems = (items) =>
  items.map((item) => ({
    course: item.course?._id ?? item.course,
    slots: (item.slots ?? []).map((slot) => slot?._id ?? slot),
  }));

// REQ-76–78: one seat, taken only while one is free, so two users can't take the same last seat
async function takeSeat(slot, session) {
  const taken = await Slot.findOneAndUpdate(
    { _id: slot._id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
    { $inc: { assignedCount: 1 } },
    { session },
  );
  if (!taken) throw new AppError(409, `${groupLabel(slot)} is full`);
}

async function releaseSeats(slotIds, session) {
  if (!slotIds.length) return;
  await Slot.updateMany(
    { _id: { $in: slotIds }, assignedCount: { $gt: 0 } },
    { $inc: { assignedCount: -1 } },
    { session },
  );
}

// Saves the new items only if nobody changed the draft since it was read
async function commitItems(schedule, items, session, extraFilter = {}) {
  const updated = await StudentSchedule.findOneAndUpdate(
    { _id: schedule._id, version: schedule.version, processedAt: null, ...extraFilter },
    { $set: { items: storedItems(items) }, $inc: { version: 1 } },
    { session, returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, STALE);
  return updated;
}

/** Remove a course as part of an approved REQ-69 decision. The caller owns the transaction. */
export async function removeApprovedMandatoryCourseFromDraft(
  schedule,
  studentId,
  courseId,
  session,
) {
  if (
    String(schedule.student) !== String(studentId) ||
    schedule.source !== SCHEDULE_SOURCES.ADVISING ||
    schedule.processedAt
  ) {
    throw new AppError(409, 'The advising draft changed before the request could be approved');
  }

  const item = (schedule.items ?? []).find(
    (candidate) => String(candidate.course?._id ?? candidate.course) === String(courseId),
  );
  if (!item) return false;

  const slotIds = [...new Set((item.slots ?? []).map((slot) => String(slot?._id ?? slot)))];
  if (slotIds.length) {
    const released = await Slot.updateMany(
      { _id: { $in: slotIds }, assignedCount: { $gt: 0 } },
      { $inc: { assignedCount: -1 } },
      { session },
    );
    if (released.matchedCount !== slotIds.length) {
      throw new AppError(409, 'A draft course slot changed before the request could be approved');
    }
  }

  await commitItems(
    schedule,
    schedule.items.filter((candidate) => candidate !== item),
    session,
    { student: studentId, source: SCHEDULE_SOURCES.ADVISING },
  );
  return true;
}

async function offeredMandatory(student, termId) {
  const mandatory = await mandatoryCourseResults(student._id);
  const offered = new Set(
    (
      await CourseOffering.find({
        term: termId,
        isPublished: true,
        course: { $in: mandatory.map((result) => result.course._id) },
        eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
      })
        .select('course')
        .lean()
    ).map((offering) => String(offering.course)),
  );
  return {
    mandatoryIds: new Set(mandatory.map((result) => String(result.course._id))),
    offeredMandatory: mandatory.filter((result) => offered.has(String(result.course._id))),
  };
}

const INELIGIBLE_MESSAGE = {
  [INELIGIBLE_REASONS.COMPLETED]: 'the student has already passed it',
  [INELIGIBLE_REASONS.IN_PROGRESS]: 'the student is taking it now',
  [INELIGIBLE_REASONS.NOT_OFFERED_IN_SEASON]: "it isn't offered in this term's season",
  [INELIGIBLE_REASONS.NO_PUBLISHED_OFFERING]:
    'it has no published offering for the student this term',
  [INELIGIBLE_REASONS.LATER_SEMESTER]: "it belongs to a later semester than the student's",
  [INELIGIBLE_REASONS.MISSING_PREREQUISITES]: 'its prerequisites are not passed',
};

// --- REQ-71 / REQ-72: courses ---

/** REQ-71: add an eligible non-mandatory course (its groups are assigned next, REQ-76). */
export async function addDraftCourse(studentId, viewer, { courseId, version }) {
  await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', async (session) => {
    const { student, term, schedule } = await loadDraft(studentId, viewer, { session });
    assertVersion(schedule, version);
    if (findItem(schedule, courseId))
      throw new AppError(409, 'This course is already in the draft');

    const { mandatoryIds, offeredMandatory: mandatory } = await offeredMandatory(student, term._id);
    if (mandatoryIds.has(String(courseId))) {
      throw new AppError(
        409,
        'This is a mandatory course. Include it from the mandatory courses, which come first',
      );
    }
    // REQ-63: mandatory courses that can be taken this term are selected before other courses
    const missing = mandatory.filter((result) => !findItem(schedule, result.course._id));
    if (missing.length) {
      throw new AppError(
        409,
        `Add the mandatory courses first (${missing
          .map((r) => r.course.code)
          .sort()
          .join(', ')}). Other courses come after them`,
      );
    }

    // REQ-70: only a course from the eligible list can be added
    const { eligible, excluded } = await getEligibleCourses(student._id, viewer);
    const course = eligible.find((entry) => String(entry._id) === String(courseId));
    if (!course) {
      const blocked = excluded.find((entry) => String(entry._id) === String(courseId));
      throw new AppError(
        409,
        blocked
          ? `${blocked.code} can't be added: ${INELIGIBLE_MESSAGE[blocked.reason] ?? 'it is not eligible'}`
          : "This course can't be taken by this student this term",
      );
    }

    const courses = [...schedule.items.map((item) => item.course), course];
    validateCreditHours(
      student,
      courses,
      mandatoryIds,
      await activeExtraHours(student._id, term._id),
    );
    if (schedule.bachelorProject) validateBachelorCompanions(courses);

    await commitItems(schedule, [...schedule.items, { course: course._id, slots: [] }], session);
    await markAdvisingDraftSaved(student._id, session);
  });
  return getAdvisingSchedule(studentId, viewer);
}

/** REQ-72: remove a non-mandatory course and give back its seats in the same transaction. */
export async function removeDraftCourse(studentId, viewer, { courseId, version }) {
  await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', async (session) => {
    const { student, term, schedule } = await loadDraft(studentId, viewer, { session });
    assertVersion(schedule, version);
    const item = findItem(schedule, courseId);
    if (!item) throw new AppError(404, 'This course is not in the draft');

    const { mandatoryIds } = await offeredMandatory(student, term._id);
    if (mandatoryIds.has(String(courseId))) {
      throw new AppError(
        409,
        `${item.course.code} is a mandatory course. It can only be removed through an approved mandatory-course removal request`,
      );
    }

    await (async () => {
      await releaseSeats(
        item.slots.map((slot) => slot._id),
        session,
      );
      await commitItems(
        schedule,
        schedule.items.filter((other) => other !== item),
        session,
      );
    })();
  });
  return getAdvisingSchedule(studentId, viewer);
}

// --- REQ-75–78: lecture, tutorial and lab groups ---

function overlapWith(slot, others) {
  for (const meeting of slot.meetings) {
    for (const other of others) {
      const hit = other.meetings.find(
        (m) =>
          m.day === meeting.day && m.startTime < meeting.endTime && meeting.startTime < m.endTime,
      );
      if (hit) {
        const at = meeting.startTime > hit.startTime ? meeting.startTime : hit.startTime;
        return `${groupLabel(other)} on ${DAY_NAMES[meeting.day] ?? meeting.day} at ${at}`;
      }
    }
  }
  return null;
}

/**
 * REQ-75: the chosen course's lecture, tutorial and lab groups with remaining seats. Each group
 * says whether the student holds it, whether it's full, and what it would clash with.
 */
export async function getCourseSlots(studentId, viewer, { courseId }) {
  const { student, term, schedule } = await loadDraft(studentId, viewer, { editable: false });
  const item = findItem(schedule, courseId);
  if (!item) throw new AppError(404, 'Add this course to the draft first, then choose its groups');

  const offerings = await CourseOffering.find({
    term: term._id,
    course: item.course._id,
    isPublished: true,
    eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
  })
    .select('_id')
    .lean();
  const slots = await Slot.find({ offering: { $in: offerings.map((o) => o._id) }, term: term._id })
    .populate('course', 'code name')
    .sort({ type: 1, groupNumber: 1 })
    .lean();

  const held = new Set(item.slots.map((slot) => String(slot._id)));
  const otherCourseSlots = schedule.items
    .filter((other) => other !== item)
    .flatMap((other) => other.slots);

  const components = requiredTypes(item.course).map((type) => {
    const assigned = item.slots.find((slot) => slot.type === type) ?? null;
    // A group can't clash with the group of the same component it would replace
    const others = [...otherCourseSlots, ...item.slots.filter((slot) => slot.type !== type)];
    return {
      type,
      assignedSlotId: assigned?._id ?? null,
      groups: slots
        .filter((slot) => slot.type === type)
        .map((slot) => {
          const remaining = Math.max(0, slot.capacity - slot.assignedCount);
          const isHeld = held.has(String(slot._id));
          return {
            _id: slot._id,
            groupNumber: slot.groupNumber,
            meetings: slot.meetings,
            capacity: slot.capacity,
            assignedCount: slot.assignedCount,
            remainingCapacity: remaining,
            held: isHeld,
            full: !isHeld && remaining === 0,
            clashesWith: overlapWith(slot, others),
          };
        }),
    };
  });

  return {
    course: item.course,
    version: schedule.version,
    locked: editLock(student, term, schedule),
    components,
  };
}

/**
 * REQ-76 (assign) and REQ-77 (change) of one component: in one transaction the new group's seat
 * is taken (only while one is free), the old one is released and the draft is saved, so seat
 * counts and the schedule never disagree.
 */
export async function assignDraftSlot(studentId, viewer, { courseId, type, slotId, version }) {
  const changed = await withScheduleCoverageWrite(
    studentId,
    viewer,
    'EDIT_PREPARATION',
    async (session) => {
      const { student, term, schedule } = await loadDraft(studentId, viewer, { session });
      assertVersion(schedule, version);
      const item = findItem(schedule, courseId);
      if (!item)
        throw new AppError(409, 'Add this course to the draft first, then choose its groups');
      if (!requiredTypes(item.course).includes(type)) {
        throw new AppError(409, `${item.course.code} has no ${typeLabel(type)}`);
      }

      const slot = await Slot.findOne({ _id: slotId, term: term._id })
        .populate('course', COURSE_FIELDS)
        .populate('offering', 'course term eligibleGroups isPublished');
      if (!slot || String(slot.course?._id) !== String(item.course._id) || slot.type !== type) {
        throw new AppError(409, `Choose a ${typeLabel(type)} group of ${item.course.code}`);
      }
      if (!slot.offering?.isPublished)
        throw new AppError(409, 'Only published course offerings can be scheduled');
      if (
        !slot.offering.eligibleGroups.some((group) => group.major === student.studentProfile.major)
      ) {
        throw new AppError(409, `${item.course.code} is not offered for this student's major`);
      }

      const current = item.slots.find((assigned) => assigned.type === type) ?? null;
      if (current && String(current._id) === String(slot._id)) {
        throw new AppError(409, `The student already has ${groupLabel(slot)}`);
      }

      // No overlapping groups (REQ-76/77): checked against everything else the student holds
      const others = schedule.items
        .flatMap((other) => other.slots)
        .filter((assigned) => !current || String(assigned._id) !== String(current._id));
      validateScheduleSlots([...others, slot], { term: term._id });

      const items = schedule.items.map((other) =>
        other === item
          ? { course: item.course, slots: [...item.slots.filter((s) => s.type !== type), slot] }
          : other,
      );
      await (async () => {
        await takeSeat(slot, session);
        if (current) await releaseSeats([current._id], session);
        await commitItems(schedule, items, session);
      })();
      await markAdvisingDraftSaved(student._id, session);
      return Boolean(current);
    },
  );
  return { ...(await getAdvisingSchedule(studentId, viewer)), changed };
}

/** REQ-78: remove the student's lecture, tutorial or lab group and give back its seat. */
export async function removeDraftSlot(studentId, viewer, { courseId, type, version }) {
  await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', async (session) => {
    const { schedule } = await loadDraft(studentId, viewer, { session });
    assertVersion(schedule, version);
    const item = findItem(schedule, courseId);
    if (!item) throw new AppError(404, 'This course is not in the draft');
    const current = item.slots.find((assigned) => assigned.type === type);
    if (!current)
      throw new AppError(404, `${item.course.code} has no ${typeLabel(type)} group assigned`);

    const items = schedule.items.map((other) =>
      other === item
        ? { course: item.course, slots: item.slots.filter((s) => s !== current) }
        : other,
    );
    await (async () => {
      await releaseSeats([current._id], session);
      await commitItems(schedule, items, session);
    })();
  });
  return getAdvisingSchedule(studentId, viewer);
}

// --- REQ-79: validation issues ---

export const ISSUE_CODES = Object.freeze({
  EMPTY: 'EMPTY',
  MISSING_MANDATORY: 'MISSING_MANDATORY',
  MISSING_SLOT: 'MISSING_SLOT',
  PREREQUISITE: 'PREREQUISITE',
  UNPUBLISHED_OFFERING: 'UNPUBLISHED_OFFERING',
  CLASH: 'CLASH',
  CAPACITY: 'CAPACITY',
  CREDIT_HOURS: 'CREDIT_HOURS',
  BACHELOR_LIMITS: 'BACHELOR_LIMITS',
  BACHELOR_EXTRA_HOURS: 'BACHELOR_EXTRA_HOURS',
});

const issue = (code, message, course = null) => ({
  code,
  severity: 'blocking',
  message,
  course: course ? { _id: course._id, code: course.code } : null,
});

/**
 * REQ-79: every problem in the draft at once (not just the first), so the advisor can fix them in
 * one pass. Any issue blocks Ready for Student Review (REQ-80) and processing (REQ-81).
 */
export async function collectIssues(student, term, schedule, { extraHours } = {}) {
  const issues = [];
  const items = schedule.items.filter((item) => item.course);
  if (!items.length) issues.push(issue(ISSUE_CODES.EMPTY, 'The draft has no courses yet'));

  // Missing mandatory courses (REQ-61/63)
  const { mandatoryIds, offeredMandatory: mandatory } = await offeredMandatory(student, term._id);
  for (const result of mandatory) {
    if (!findItem(schedule, result.course._id)) {
      issues.push(
        issue(
          ISSUE_CODES.MISSING_MANDATORY,
          `${result.course.code} is a mandatory course and must be in the schedule`,
          result.course,
        ),
      );
    }
  }

  // Missing required groups and unpublished offerings (REQ-76)
  for (const item of items) {
    for (const type of requiredTypes(item.course)) {
      if (!item.slots.some((slot) => slot.type === type)) {
        issues.push(
          issue(
            ISSUE_CODES.MISSING_SLOT,
            `${item.course.code} needs a ${typeLabel(type)} group`,
            item.course,
          ),
        );
      }
    }
    for (const slot of item.slots) {
      if (!slot.offering?.isPublished || String(slot.offering.term) !== String(term._id)) {
        issues.push(
          issue(
            ISSUE_CODES.UNPUBLISHED_OFFERING,
            `${groupLabel(slot)} belongs to an offering that is no longer published this term`,
            item.course,
          ),
        );
      }
      if (slot.assignedCount > slot.capacity) {
        issues.push(
          issue(
            ISSUE_CODES.CAPACITY,
            `${groupLabel(slot)} has ${slot.assignedCount} students for ${slot.capacity} seats`,
            item.course,
          ),
        );
      }
    }
  }

  // Timetable clashes: each pair once
  const slots = items.flatMap((item) => item.slots);
  for (let i = 0; i < slots.length; i += 1) {
    const clash = overlapWith(slots[i], slots.slice(i + 1));
    if (clash) {
      issues.push(
        issue(ISSUE_CODES.CLASH, `${groupLabel(slots[i])} clashes with ${clash}`, slots[i].course),
      );
    }
  }

  // Prerequisites
  const passed = new Set(
    (
      await CourseResult.find({ student: student._id, status: RESULT_STATUSES.PASSED })
        .populate('course', 'code')
        .select('course')
        .lean()
    )
      .map((result) => result.course?.code)
      .filter(Boolean),
  );
  for (const item of items) {
    const missing = (item.course.prerequisites ?? []).filter((code) => !passed.has(code));
    if (missing.length) {
      issues.push(
        issue(
          ISSUE_CODES.PREREQUISITE,
          `${item.course.code} requires ${missing.join(', ')}, which the student hasn't passed`,
          item.course,
        ),
      );
    }
  }

  // Allowed or approved credit hours (REQ-59/73)
  const courses = items.map((item) => item.course);
  const hours = creditHourSummary(
    student,
    courses,
    extraHours ?? (await activeExtraHours(student._id, term._id)),
  );
  if (hours.allowed === null) {
    issues.push(
      issue(
        ISSUE_CODES.CREDIT_HOURS,
        'Advising schedules start from semester 3, which has the first credit-hour allowance',
      ),
    );
  } else if (hours.remaining < 0) {
    issues.push(
      issue(
        ISSUE_CODES.CREDIT_HOURS,
        `The schedule has ${hours.selected} credit hours; the allowed and approved limit is ${hours.allowed + hours.extra}`,
      ),
    );
  }

  if (schedule.bachelorProject) {
    try {
      validateBachelorCompanions(courses);
    } catch (error) {
      issues.push(issue(ISSUE_CODES.BACHELOR_LIMITS, error.message));
    }

    // REQ-60: "These courses are treated as extra hours and follow the extra-hours approval and
    // payment flow." Every course taken with the project needs its hours covered by extra hours
    // that are approved and paid or deferred (REQ-83–92) before the schedule goes on.
    const companionHours = hours.selected;
    if (companionHours > 0 && hours.isOnProbation) {
      issues.push(
        issue(
          ISSUE_CODES.BACHELOR_EXTRA_HOURS,
          `Courses taken with the bachelor project count as extra hours, and probation students cannot get extra hours. Remove ${courses.map((course) => course.code).join(', ')} or the project`,
        ),
      );
    } else if (companionHours > hours.extra) {
      issues.push(
        issue(
          ISSUE_CODES.BACHELOR_EXTRA_HOURS,
          `Courses taken with the bachelor project count as extra hours: ${companionHours} needed, ${hours.extra} approved and paid or deferred. Request the extra hours first`,
        ),
      );
    }
  }

  return { issues, creditHours: hours, mandatoryIds };
}

/** REQ-79: the validation issues of the student's draft and whether it can go to the student. */
export async function getDraftValidation(studentId, viewer) {
  const { student, term, schedule } = await loadDraft(studentId, viewer, { editable: false });
  const [{ issues, creditHours }, blockers] = await Promise.all([
    collectIssues(student, term, schedule),
    Promise.all(processingBlockers.map((blocker) => blocker(student, schedule))),
  ]);
  const status = student.studentProfile.workflowStatus;
  // REQ-81: what processing is still waiting on (e.g. a pending slot-change request), so the
  // page can say so instead of offering a Process button that is then refused
  const processBlockers = blockers.filter(Boolean);
  return {
    issues,
    creditHours,
    processBlockers,
    version: schedule.version,
    canMarkReady:
      issues.length === 0 && EDITABLE_STATUSES.includes(status) && !schedule.processedAt,
  };
}

function refuseWithIssues(issues, action) {
  throw new AppError(
    409,
    `Fix the ${issues.length === 1 ? 'issue' : `${issues.length} issues`} in the draft before ${action}: ${issues[0].message}`,
    issues.map((found) => ({ field: found.code, message: found.message })),
  );
}

// --- REQ-80–82: review, processing, reopening ---

/**
 * REQ-80: a complete, valid draft goes to the student read-only. They can then request slot
 * changes before processing (REQ-40–48).
 */
export async function markReadyForReview(studentId, viewer, { version }) {
  await withScheduleCoverageWrite(
    studentId,
    viewer,
    'SEND_FOR_STUDENT_REVIEW',
    async (session, { grant }) => {
      const { student, term, schedule } = await loadDraft(studentId, viewer, { session });
      assertVersion(schedule, version);
      const { issues } = await collectIssues(student, term, schedule);
      if (issues.length) refuseWithIssues(issues, 'sending it to the student');

      await (async () => {
        if (grant) {
          const current = await StudentSchedule.updateOne(
            { _id: schedule._id, version, processedAt: null },
            { $inc: { version: 1 } },
            { session },
          );
          if (!current.matchedCount) throw new AppError(409, STALE);
        }
        const moved = await moveAdvisingWorkflow(
          student._id,
          {
            from: [S.DRAFT, S.REOPENED, S.NOT_STARTED],
            to: S.READY_FOR_STUDENT_REVIEW,
            blockingStep: 'Student review',
          },
          session,
        );
        if (!moved) throw new AppError(409, STALE);
        await publishNotificationEvent(
          {
            type: 'SCHEDULE_REVIEW_READY',
            studentId: String(student._id),
            resourceId: String(schedule._id),
            transitionId: `review-ready:${schedule._id}:${grant ? version + 1 : version}`,
          },
          { session },
        );
      })();
      if (
        grant &&
        !(await closeCaseGrant(
          grant.source,
          viewer._id,
          'SENT_FOR_STUDENT_REVIEW',
          session,
          'SCHEDULE_PREPARATION',
        ))
      )
        throw new AppError(409, 'Schedule coverage ended before the review was sent.');
    },
  );
  return getAdvisingSchedule(studentId, viewer);
}

/**
 * REQ-81: P3/P6/P10 plug database checks in here (e.g. a Pending slot-change request) if their
 * workflow statuses alone aren't enough. Each returns a message, or null when nothing blocks.
 */
export const processingBlockers = [];

/** REQ-81: finalise a valid schedule that nothing is still waiting on. */
export async function processSchedule(studentId, viewer, { version }) {
  if (viewer.scheduleGrantId)
    throw new AppError(403, 'This action is outside temporary schedule coverage.');
  await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', async (session) => {
    const { student, term, schedule } = await loadDraft(studentId, viewer, {
      editable: false,
      session,
    });
    assertVersion(schedule, version);
    if (schedule.processedAt) throw new AppError(409, 'This schedule has already been processed');

    const status = student.studentProfile.workflowStatus;
    if (PROCESS_BLOCKED_BY[status]) throw new AppError(409, PROCESS_BLOCKED_BY[status]);
    if (!PROCESSABLE_STATUSES.includes(status)) {
      throw new AppError(409, 'Mark the schedule Ready for Student Review before processing it');
    }
    for (const blocker of processingBlockers) {
      const message = await blocker(student, schedule);
      if (message) throw new AppError(409, message);
    }
    const { issues } = await collectIssues(student, term, schedule);
    if (issues.length) refuseWithIssues(issues, 'processing it');

    await (async () => {
      const processed = await StudentSchedule.findOneAndUpdate(
        { _id: schedule._id, version: schedule.version, processedAt: null },
        { $set: { processedAt: new Date() }, $inc: { version: 1 } },
        { session, returnDocument: 'after' },
      );
      if (!processed) throw new AppError(409, STALE);
      const moved = await moveAdvisingWorkflow(
        student._id,
        { from: PROCESSABLE_STATUSES, to: S.PROCESSED, blockingStep: null },
        session,
      );
      if (!moved) throw new AppError(409, STALE);
      await recordScheduleActivity({
        studentId: student._id,
        action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
        scheduleVersion: processed.version,
        actor: viewer,
        session,
      });
      await publishNotificationEvent(
        {
          type: 'SCHEDULE_PROCESSED',
          studentId: String(student._id),
          resourceId: String(schedule._id),
          transitionId: `processed:${schedule._id}:${processed.version}`,
        },
        { session },
      );
    })();
  });
  return getAdvisingSchedule(studentId, viewer);
}

/**
 * REQ-82: back to an editable draft (Reopened), hidden from the student until it is completed,
 * validated and marked Ready for Student Review again. The reason is kept in the activity log.
 */
export async function reopenSchedule(studentId, viewer, { version, reason }) {
  if (viewer.scheduleGrantId)
    throw new AppError(403, 'This action is outside temporary schedule coverage.');
  await withScheduleCoverageWrite(studentId, viewer, 'EDIT_PREPARATION', async (session) => {
    const { student, schedule } = await loadDraft(studentId, viewer, { editable: false, session });
    assertVersion(schedule, version);
    if (!schedule.processedAt) throw new AppError(409, 'Only a processed schedule can be reopened');
    const why = reason?.trim();
    if (!why) throw new AppError(400, 'Give a reason for reopening the schedule');

    await (async () => {
      const reopened = await StudentSchedule.findOneAndUpdate(
        { _id: schedule._id, version: schedule.version, processedAt: { $ne: null } },
        { $set: { processedAt: null }, $inc: { version: 1 } },
        { session, returnDocument: 'after' },
      );
      if (!reopened) throw new AppError(409, STALE);
      const moved = await moveAdvisingWorkflow(
        student._id,
        { from: [S.PROCESSED], to: S.REOPENED, blockingStep: 'Advisor draft' },
        session,
      );
      if (!moved) throw new AppError(409, STALE);
      await recordScheduleActivity({
        studentId: student._id,
        action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
        scheduleVersion: reopened.version,
        actor: viewer,
        reason: why,
        session,
      });
      await publishNotificationEvent(
        {
          type: 'SCHEDULE_REOPENED',
          studentId: String(student._id),
          resourceId: String(schedule._id),
          transitionId: `reopened:${schedule._id}:${reopened.version}`,
        },
        { session },
      );
    })();
  });
  return getAdvisingSchedule(studentId, viewer);
}
