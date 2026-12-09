import { findCaseGrant, closeCaseGrant } from './advisorDelegationAccess.service.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import { isDelegatorEvaluationEmail } from '../utils/delegatorEvaluationIdentity.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { Slot } from '../models/Slot.js';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import {
  ADVISING_WORKFLOW_STATUSES,
  REQUEST_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { TIMEZONE } from '../constants/rules.js';
import { lockSlotSources, slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { recomputeWorkflowStatus } from './workflow.service.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';

dayjs.extend(utc);
dayjs.extend(timezone);

function assertAdvisingStudent(viewer) {
  if (
    viewer?.role !== ROLES.STUDENT ||
    viewer.studentProfile?.studentType !== STUDENT_TYPES.ADVISING
  ) {
    throw new AppError(403, 'Slot-change requests are available only to Advising Students');
  }
}

// REQ-40: submission does not move the schedule out of Ready for Student Review (Req 48).
export function submissionLock(student, term, schedule, now = new Date()) {
  if (!term) return 'There is no current academic term. Contact your Coordinator.';
  if (
    !term.advisingDeadline ||
    !Number.isFinite(new Date(term.advisingDeadline).getTime()) ||
    now >= new Date(term.advisingDeadline)
  )
    return 'The advising deadline has passed or is unavailable. Contact your Coordinator.';
  if (
    student.studentProfile?.workflowStatus !== ADVISING_WORKFLOW_STATUSES.READY_FOR_STUDENT_REVIEW
  )
    return 'Your schedule must be Ready for Student Review. Contact your Advisor.';
  if (!schedule || schedule.source !== SCHEDULE_SOURCES.ADVISING)
    return 'You do not have a completed advising schedule. Contact your Advisor.';
  if (schedule.processedAt)
    return 'Your schedule has already been processed. Pre-processing slot changes are closed.';
  return null;
}

const scheduleSlotPopulation = {
  path: 'items.slots',
  ordered: true,
  options: { retainNullValues: true },
  populate: slotPopulation,
};

function hasIncompleteAssignments(items) {
  return items.some(
    (item) =>
      !item.course ||
      !item.slots.length ||
      item.slots.some(
        (slot) =>
          !slot?.course ||
          !slot.offering ||
          String(item.course._id ?? item.course) !== String(slot.course._id),
      ),
  );
}

async function submissionContext(viewer, session = null, now = new Date()) {
  assertAdvisingStudent(viewer);
  const term = await AcademicTerm.findOne({ isCurrent: true })
    .select('season academicYear advisingDeadline')
    .session(session);
  const schedule = term
    ? await StudentSchedule.findOne({ student: viewer._id, term: term._id })
        .populate({
          path: 'items.course',
          select: 'code name creditHours lectureHours tutorialHours labHours',
          ordered: true,
        })
        .populate(scheduleSlotPopulation)
        .session(session)
    : null;
  let reason = submissionLock(viewer, term, schedule, now);
  if (!reason) {
    try {
      // REQ-40: a stale review status must not expose an incomplete or invalid schedule.
      if (hasIncompleteAssignments(schedule.items))
        throw new AppError(409, 'Your schedule is incomplete. Contact your Advisor.');
      validateScheduleSlots(
        schedule.items.flatMap((item) => item.slots),
        {
          term: term._id,
          complete: true,
        },
      );
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      reason = `Your schedule is not eligible for changes: ${error.message}`;
    }
  }
  return { term, schedule, reason };
}

function publicSlot(slot) {
  return {
    _id: slot._id,
    course: slot.course && { _id: slot.course._id, code: slot.course.code, name: slot.course.name },
    type: slot.type,
    groupNumber: slot.groupNumber,
    meetings: slot.meetings,
  };
}

// REQ-40: only currently assigned slots are choices; notes describe preferences, not changes.
export async function getSubmissionOptions(viewer) {
  const { term, schedule, reason } = await submissionContext(viewer);
  if (reason) return { term, canSubmit: false, reason, slots: [] };

  const assigned = schedule.items.flatMap((item) => item.slots);
  const pending = await SlotChangeRequest.distinct('originalSlot', {
    student: viewer._id,
    term: term._id,
    status: REQUEST_STATUSES.PENDING,
    originalSlot: { $in: assigned.map((slot) => slot._id) },
  });
  const pendingIds = new Set(pending.map(String));
  return {
    term,
    canSubmit: true,
    reason: null,
    slots: assigned.map((slot) => ({
      ...publicSlot(slot),
      hasPendingRequest: pendingIds.has(String(slot._id)),
    })),
  };
}

const requestPopulation = [
  { path: 'term', select: 'season academicYear' },
  ...['originalSlot', 'replacementSlot'].map((path) => ({
    path,
    select: 'course type groupNumber meetings capacity assignedCount',
    populate: { path: 'course', select: 'code name' },
  })),
  { path: 'respondedBy', select: 'fullName role' },
];
const orderedRequestPopulation = requestPopulation.map((path) => ({ ...path, ordered: true }));

// Internal evaluation installer only. HTTP submissions always use the actual clock.
export async function validateDelegatorEvaluationSubmission(student, slotId, session) {
  if (!isDelegatorEvaluationEmail(student.email) || !session?.inTransaction()) {
    throw new AppError(
      403,
      'Slot-change fixture validation is limited to synthetic evaluation installs',
    );
  }
  const { schedule, reason } = await submissionContext(student, session);
  if (reason) throw new AppError(409, reason);
  if (
    !schedule.items.some((item) => item.slots.some((slot) => String(slot._id) === String(slotId)))
  ) {
    throw new AppError(
      409,
      'Evaluation request must refer to a slot on its own validated schedule',
    );
  }
}

// REQ-40: processing already uses a schedule version check. Share that write guard so
// processing cannot commit after its pending-request check if a new request wins the race.
export async function createSlotChangeRequest(viewer, input) {
  assertAdvisingStudent(viewer);
  return SlotChangeRequest.db.transaction(async (session) => {
    const student = await User.findById(viewer._id).session(session);
    if (!student?.isActive) throw new AppError(401, 'Your account is no longer active');
    const { term, schedule, reason } = await submissionContext(student, session);
    if (reason) throw new AppError(409, reason);
    const assigned = schedule.items.flatMap((item) => item.slots);
    if (!assigned.some((slot) => String(slot._id) === String(input.originalSlot))) {
      throw new AppError(403, 'Choose a slot assigned to your own current schedule');
    }

    const guarded = await StudentSchedule.updateOne(
      { _id: schedule._id, version: schedule.version, processedAt: null },
      { $inc: { version: 1 } },
      { session },
    );
    if (!guarded.modifiedCount)
      throw new AppError(409, 'Your schedule changed. Review it and try again.');

    // The version write serializes submissions for this schedule. A competing transaction
    // retries with a fresh snapshot and sees the Pending request before it can insert another.
    const duplicate = await SlotChangeRequest.exists({
      student: student._id,
      term: term._id,
      originalSlot: input.originalSlot,
      status: REQUEST_STATUSES.PENDING,
    }).session(session);
    if (duplicate)
      throw new AppError(
        409,
        'You already have a pending slot-change request for this class. Please wait for your advisor to review it.',
      );

    const finalLock = submissionLock(student, term, schedule);
    if (finalLock) throw new AppError(409, finalLock);

    const request = new SlotChangeRequest({
      student: student._id,
      term: term._id,
      schedule: schedule._id,
      originalSlot: input.originalSlot,
      preferenceNote: input.preferenceNote,
      status: REQUEST_STATUSES.PENDING,
    });
    await request.save({ session });
    // REQ-119: notify the assigned Advisor atomically with request submission.
    await publishNotificationEvent(
      {
        type: 'SLOT_CHANGE_SUBMITTED',
        studentId: String(student._id),
        resourceId: String(request._id),
        transitionId: `slot-change-submitted:${request._id}`,
      },
      { session },
    );
    return request.populate(orderedRequestPopulation);
  });
}

// REQ-41: history remains readable after the deadline, processing or term rollover.
export async function listSlotChangeRequests(viewer, query) {
  assertAdvisingStudent(viewer);
  return paginate(
    SlotChangeRequest,
    { student: viewer._id, ...(query.status && { status: query.status }) },
    {
      query,
      sortable: ['createdAt', 'updatedAt'],
      populate: requestPopulation,
    },
  );
}

// REQ-41: filter by ownership in the database, including direct requests for an ID.
export async function getSlotChangeRequest(viewer, id) {
  assertAdvisingStudent(viewer);
  const request = await SlotChangeRequest.findOne({ _id: id, student: viewer._id }).populate(
    requestPopulation,
  );
  if (!request) throw new AppError(404, 'Slot-change request not found');
  return request;
}

// REQ-42 / REQ-119: ownership, Pending check, and Advisor alert commit atomically.
export async function withdrawSlotChangeRequest(viewer, id) {
  assertAdvisingStudent(viewer);
  return withAllocationFence(async (session) => {
    const request = await SlotChangeRequest.findOneAndUpdate(
      { _id: id, student: viewer._id, status: REQUEST_STATUSES.PENDING },
      { $set: { status: REQUEST_STATUSES.WITHDRAWN } },
      { returnDocument: 'after', session },
    ).populate(orderedRequestPopulation);
    if (!request) {
      const owned = await SlotChangeRequest.findOne({ _id: id, student: viewer._id })
        .select('_id')
        .session(session);
      if (!owned) throw new AppError(404, 'Slot-change request not found');
      throw new AppError(
        409,
        'Only a Pending request can be withdrawn. Refresh your request history.',
      );
    }
    await recomputeWorkflowStatus(viewer._id, session);
    await publishNotificationEvent(
      {
        type: 'SLOT_CHANGE_WITHDRAWN',
        studentId: String(viewer._id),
        resourceId: String(request._id),
        transitionId: `slot-change-withdrawn:${request._id}`,
      },
      { session },
    );
    await closeCaseGrant(request._id, viewer._id, 'WITHDRAWN', session);
    return request;
  });
}

// REQ-43–47: every staff query starts with this same role and assignment boundary.
function staffStudentFilter(viewer, advisor) {
  if (![ROLES.ADVISOR, ROLES.COORDINATOR].includes(viewer?.role))
    throw new AppError(403, 'Only Advisors and Coordinators can view student slot-change requests');
  if (viewer.role === ROLES.ADVISOR && !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(
      403,
      'You are not in the advising system. Ask a coordinator to add you back',
    );
  return {
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    ...(viewer.role === ROLES.ADVISOR && { 'studentProfile.assignedAdvisor': viewer._id }),
    ...(advisor && { $and: [{ 'studentProfile.assignedAdvisor': advisor }] }),
  };
}

const ids = (documents) => documents.map((document) => document._id);

// REQ-45: parse both local midnights separately so DST days need not be 24 hours long.
export function submissionDateRange(date) {
  const next = dayjs(date).add(1, 'day').format('YYYY-MM-DD');
  return {
    $gte: dayjs.tz(`${date} 00:00`, TIMEZONE).toDate(),
    $lt: dayjs.tz(`${next} 00:00`, TIMEZONE).toDate(),
  };
}

// REQ-43, REQ-44, REQ-45: search is OR across identifiers, AND with all filters and access.
export async function listStaffSlotChangeRequests(viewer, query) {
  const scope = staffStudentFilter(viewer, query.advisor);
  const students = await User.find(scope).select('_id');
  const filter = { student: { $in: ids(students) } };
  if (query.status) filter.status = query.status;
  if (query.submittedOn) filter.createdAt = submissionDateRange(query.submittedOn);
  if (query.course)
    filter.originalSlot = { $in: ids(await Slot.find({ course: query.course }).select('_id')) };
  if (query.search) {
    const matchingStudents = await User.find({
      ...scope,
      ...searchFilter(query.search, ['fullName', 'studentProfile.studentId']),
    }).select('_id');
    const courses = await Course.find(searchFilter(query.search, ['code'])).select('_id');
    const slots = await Slot.find({ course: { $in: ids(courses) } }).select('_id');
    filter.$or = [
      { student: { $in: ids(matchingStudents) } },
      { originalSlot: { $in: ids(slots) } },
    ];
  }
  return paginate(SlotChangeRequest, filter, {
    query,
    select: 'student originalSlot createdAt status',
    populate: [
      { path: 'student', select: 'fullName studentProfile.studentId' },
      ...requestPopulation.filter(({ path }) => path === 'originalSlot'),
    ],
  });
}

// REQ-45: dropdown choices come only from students/requests visible to this staff member.
export async function getStaffFilterOptions(viewer) {
  const students = await User.find(staffStudentFilter(viewer)).select(
    '_id studentProfile.assignedAdvisor',
  );
  const requests = await SlotChangeRequest.find({ student: { $in: ids(students) } }).select(
    'originalSlot',
  );
  const slots = await Slot.find({
    _id: { $in: requests.map((request) => request.originalSlot) },
  }).select('course');
  const courses = await Course.find({ _id: { $in: slots.map((slot) => slot.course) } })
    .select('code name')
    .sort({ code: 1 });
  const advisors = await User.find({
    role: ROLES.ADVISOR,
    _id: { $in: students.map((student) => student.studentProfile.assignedAdvisor).filter(Boolean) },
  })
    .select('fullName')
    .sort({ fullName: 1 });
  return { advisors, courses };
}

// REQ-46: direct URLs enforce the same scope as the staff list, including reassignment.
export async function getStaffSlotChangeRequest(viewer, id, action = 'VIEW') {
  const scope = staffStudentFilter(viewer);
  const request = await SlotChangeRequest.findOne({ _id: id }).populate([
    ...requestPopulation,
    { path: 'student', select: 'fullName studentProfile.studentId studentProfile.workflowStatus' },
  ]);
  if (!request?.student || !(await authorizedCaseStudent(viewer, request, scope, action))) {
    throw new AppError(404, 'Slot-change request not found');
  }
  return request;
}

async function authorizedCaseStudent(viewer, request, scope, action, session = null) {
  const id = request.student?._id ?? request.student;
  const owner = await User.findOne({ ...scope, _id: id }).session(session);
  if (owner) return owner;
  const grant = await findCaseGrant(viewer, request._id, action, session);
  if (!grant || request.status !== REQUEST_STATUSES.PENDING || String(grant.student) !== String(id))
    return null;
  return User.findOne({
    _id: id,
    role: ROLES.STUDENT,
    isActive: true,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    'studentProfile.assignedAdvisor': grant.originalAdvisor,
  }).session(session);
}

// REQ-47: reuse the complete timetable validator; removing the current slot avoids self-clashes.
export function compareSlotAlternative(assignedSlots, currentSlot, alternative, term) {
  const reasons = [];
  const remainingCapacity = Math.max(0, alternative.capacity - alternative.assignedCount);
  if (!remainingCapacity) reasons.push('This slot is full.');
  let validationMessage = null;
  try {
    validateScheduleSlots(
      [
        ...assignedSlots.filter((slot) => String(slot._id) !== String(currentSlot._id)),
        alternative,
      ],
      { term, complete: true },
    );
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    validationMessage = error.message;
    reasons.push(error.message);
  }
  return {
    ...publicSlot(alternative),
    capacity: alternative.capacity,
    assignedCount: alternative.assignedCount,
    remainingCapacity,
    isTimetableValid: !validationMessage,
    validationMessage,
    isFeasible: reasons.length === 0,
    reasons,
  };
}

// REQ-47: read only; no status checks here authorize a decision or reserve a seat.
export async function getSlotChangeComparison(viewer, id) {
  const request = await getStaffSlotChangeRequest(viewer, id, 'COMPARE');
  const term = await AcademicTerm.findOne({ isCurrent: true }).select('_id');
  const unavailable = (reason) => ({ currentSlot: null, alternatives: [], reason });
  if (!term || String(request.term?._id) !== String(term._id))
    return unavailable('This request is not for the current academic term.');
  if (!request.originalSlot?.course)
    return unavailable('The original slot or course is no longer available.');
  const schedule = await StudentSchedule.findOne({
    student: request.student._id,
    term: term._id,
  }).populate(scheduleSlotPopulation);
  if (!schedule || schedule.source !== SCHEDULE_SOURCES.ADVISING)
    return unavailable('There is no current advising schedule to compare.');
  const assigned = schedule.items.flatMap((item) => item.slots);
  if (hasIncompleteAssignments(schedule.items))
    return unavailable('The current schedule contains unavailable slot information.');
  const current = assigned.filter(
    (slot) =>
      String(slot.course._id) === String(request.originalSlot.course._id) &&
      slot.type === request.originalSlot.type,
  );
  if (current.length !== 1)
    return unavailable(
      'The current schedule does not contain one assigned slot for this course component.',
    );
  const alternatives = await Slot.find({
    course: request.originalSlot.course._id,
    type: request.originalSlot.type,
    term: term._id,
    _id: { $ne: current[0]._id },
  })
    .populate(slotPopulation)
    .sort({ groupNumber: 1 });
  return {
    currentSlot: {
      ...publicSlot(current[0]),
      capacity: current[0].capacity,
      assignedCount: current[0].assignedCount,
      remainingCapacity: current[0].remainingCapacity,
    },
    canApprove:
      request.status === REQUEST_STATUSES.PENDING &&
      !schedule.processedAt &&
      String(schedule._id) === String(request.schedule) &&
      String(current[0]._id) === String(request.originalSlot._id) &&
      request.student.studentProfile.workflowStatus ===
        ADVISING_WORKFLOW_STATUSES.READY_FOR_STUDENT_REVIEW,
    alternatives: alternatives.map((slot) =>
      compareSlotAlternative(assigned, current[0], slot, term._id),
    ),
    reason: null,
  };
}

// REQ-48: reread the assignment inside the transaction; comparison results are never trusted.
async function applySlotReplacement(request, student, replacementId, session) {
  const term = await AcademicTerm.findOne({ _id: request.term, isCurrent: true }).session(session);
  const schedule = await StudentSchedule.findOne({
    _id: request.schedule,
    student: student._id,
    term: request.term,
  })
    .session(session)
    .populate(scheduleSlotPopulation);
  if (
    !term ||
    !schedule ||
    schedule.source !== SCHEDULE_SOURCES.ADVISING ||
    schedule.processedAt ||
    student.studentProfile.workflowStatus !== ADVISING_WORKFLOW_STATUSES.READY_FOR_STUDENT_REVIEW
  )
    throw new AppError(
      409,
      'The current schedule must be unprocessed and Ready for Student Review.',
    );
  const assigned = schedule.items.flatMap((item) => item.slots);
  if (hasIncompleteAssignments(schedule.items))
    throw new AppError(
      409,
      'The schedule contains unavailable or inconsistent slot information. Reload it.',
    );
  const original = assigned.find((slot) => String(slot._id) === String(request.originalSlot));
  if (!original)
    throw new AppError(409, 'The original slot is no longer assigned. Reload the request.');
  const replacement = await Slot.findOne({
    _id: replacementId,
    course: original.course._id,
    type: original.type,
    term: term._id,
  })
    .session(session)
    .populate(slotPopulation);
  if (!replacement || String(replacement._id) === String(original._id))
    throw new AppError(
      409,
      'Select a different slot for the same course and component in this term.',
    );
  const comparison = compareSlotAlternative(assigned, original, replacement, term._id);
  if (!comparison.isFeasible) throw new AppError(409, comparison.reasons.join(' '));
  // Reuse the team's source locks so concurrent meeting/offering edits cannot invalidate clashes.
  await lockSlotSources([...assigned, replacement], session);

  // REQ-48: conditional seat updates and the version check must commit or roll back together.
  const reserved = await Slot.updateOne(
    { _id: replacement._id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
    { $inc: { assignedCount: 1 } },
    { session },
  );
  if (!reserved.modifiedCount) throw new AppError(409, 'This slot is full. Reload alternatives.');
  const released = await Slot.updateOne(
    { _id: original._id, assignedCount: { $gt: 0 } },
    { $inc: { assignedCount: -1 } },
    { session },
  );
  if (!released.modifiedCount)
    throw new AppError(409, 'The original seat information has changed. Contact your Coordinator.');
  const updated = await StudentSchedule.updateOne(
    { _id: schedule._id, version: schedule.version, processedAt: null },
    {
      $set: {
        items: schedule.items.map((item) => ({
          course: item.course,
          slots: item.slots.map((slot) =>
            String(slot._id) === String(original._id) ? replacement._id : slot._id,
          ),
        })),
      },
      $inc: { version: 1 },
    },
    { session, runValidators: true },
  );
  if (!updated.modifiedCount)
    throw new AppError(409, 'The schedule changed while reviewing this request. Reload it.');
}

// REQ-48: only one Pending decision/withdrawal can win; failures roll back all seat/schedule writes.
export async function decideSlotChangeRequest(viewer, id, input, approve) {
  const scope = staffStudentFilter(viewer);
  return withAllocationFence(async (session) => {
    const request = await SlotChangeRequest.findOne({ _id: id }).session(session);
    const student = request
      ? await authorizedCaseStudent(viewer, request, scope, approve ? 'APPROVE' : 'REJECT', session)
      : null;
    if (!student) throw new AppError(404, 'Slot-change request not found');
    if (request.status !== REQUEST_STATUSES.PENDING)
      throw new AppError(409, 'Only a Pending request can be approved or rejected. Reload it.');
    if (approve) await applySlotReplacement(request, student, input.replacementSlot, session);
    const delegated =
      viewer.role === ROLES.ADVISOR &&
      String(student.studentProfile.assignedAdvisor ?? '') !== String(viewer._id);
    if (
      delegated &&
      !(await findCaseGrant(viewer, request._id, approve ? 'APPROVE' : 'REJECT', session))
    ) {
      throw new AppError(409, 'The delegation expired or is no longer available.');
    }
    const decided = await SlotChangeRequest.findOneAndUpdate(
      { _id: request._id, student: student._id, status: REQUEST_STATUSES.PENDING },
      {
        $set: {
          status: approve ? REQUEST_STATUSES.APPROVED : REQUEST_STATUSES.REJECTED,
          responseNote: input.responseNote ?? '',
          respondedBy: viewer._id,
          replacementSlot: approve ? input.replacementSlot : null,
        },
      },
      { session, returnDocument: 'after', runValidators: true },
    ).populate([
      ...orderedRequestPopulation,
      { path: 'student', select: 'fullName studentProfile.studentId', ordered: true },
    ]);
    if (!decided) throw new AppError(409, 'This request has already changed. Reload it.');
    await closeCaseGrant(request._id, viewer._id, decided.status, session);
    // The shared derivation currently leaves advising review status unchanged (REQ-48).
    await recomputeWorkflowStatus(student._id, session);
    // REQ-117: notify the Advising Student atomically with the decision.
    await publishNotificationEvent(
      {
        type: approve ? 'SLOT_CHANGE_APPROVED' : 'SLOT_CHANGE_REJECTED',
        studentId: String(student._id),
        resourceId: String(decided._id),
        transitionId: `slot-change-${approve ? 'approved' : 'rejected'}:${decided._id}`,
      },
      { session },
    );
    return decided;
  });
}
