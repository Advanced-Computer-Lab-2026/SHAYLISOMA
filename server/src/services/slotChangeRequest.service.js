import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { User } from '../models/User.js';
import {
  ADVISING_WORKFLOW_STATUSES,
  REQUEST_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { recomputeWorkflowStatus } from './workflow.service.js';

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

async function submissionContext(viewer) {
  assertAdvisingStudent(viewer);
  const term = await AcademicTerm.findOne({ isCurrent: true }).select(
    'season academicYear advisingDeadline',
  );
  const schedule = term
    ? await StudentSchedule.findOne({ student: viewer._id, term: term._id })
        .populate('items.course', 'code name creditHours lectureHours tutorialHours labHours')
        .populate({ path: 'items.slots', populate: slotPopulation })
    : null;
  let reason = submissionLock(viewer, term, schedule);
  if (!reason) {
    try {
      // REQ-40: a stale review status must not expose an incomplete or invalid schedule.
      if (
        schedule.items.some(
          (item) =>
            !item.course ||
            !item.slots.length ||
            item.slots.some(
              (slot) => !slot || String(slot.course?._id) !== String(item.course._id),
            ),
        )
      )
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
    course: { _id: slot.course._id, code: slot.course.code, name: slot.course.name },
    type: slot.type,
    groupNumber: slot.groupNumber,
    meetings: slot.meetings,
  };
}

// REQ-40: only currently assigned slots are choices; notes describe preferences, not changes.
export async function getSubmissionOptions(viewer) {
  const { term, schedule, reason } = await submissionContext(viewer);
  return {
    term,
    canSubmit: !reason,
    reason,
    slots: reason ? [] : schedule.items.flatMap((item) => item.slots.map(publicSlot)),
  };
}

const requestPopulation = [
  { path: 'term', select: 'season academicYear' },
  ...['originalSlot', 'replacementSlot'].map((path) => ({
    path,
    select: 'course type groupNumber meetings',
    populate: { path: 'course', select: 'code name' },
  })),
  { path: 'respondedBy', select: 'fullName role' },
];

// REQ-40: one document insert; neither schedule items/version nor seat counts are written.
export async function createSlotChangeRequest(viewer, input) {
  const { term, schedule, reason } = await submissionContext(viewer);
  if (reason) throw new AppError(409, reason);
  const assigned = schedule.items.flatMap((item) => item.slots);
  if (!assigned.some((slot) => String(slot._id) === String(input.originalSlot))) {
    throw new AppError(403, 'Choose a slot assigned to your own current schedule');
  }
  const request = await SlotChangeRequest.create({
    student: viewer._id,
    term: term._id,
    schedule: schedule._id,
    originalSlot: input.originalSlot,
    preferenceNote: input.preferenceNote,
    status: REQUEST_STATUSES.PENDING,
  });
  await recomputeWorkflowStatus(viewer._id);
  return getSlotChangeRequest(viewer, request._id);
}

// REQ-41: history remains readable after the deadline, processing or term rollover.
export async function listSlotChangeRequests(viewer, query) {
  assertAdvisingStudent(viewer);
  return paginate(
    SlotChangeRequest,
    { student: viewer._id },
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

// REQ-42: ownership and Pending are part of the same atomic update, so only one caller wins.
export async function withdrawSlotChangeRequest(viewer, id) {
  assertAdvisingStudent(viewer);
  const request = await SlotChangeRequest.findOneAndUpdate(
    { _id: id, student: viewer._id, status: REQUEST_STATUSES.PENDING },
    { $set: { status: REQUEST_STATUSES.WITHDRAWN } },
    { returnDocument: 'after' },
  ).populate(requestPopulation);
  if (!request) {
    const owned = await SlotChangeRequest.findOne({ _id: id, student: viewer._id }).select('_id');
    if (!owned) throw new AppError(404, 'Slot-change request not found');
    throw new AppError(
      409,
      'Only a Pending request can be withdrawn. Refresh your request history.',
    );
  }
  await recomputeWorkflowStatus(viewer._id);
  return request;
}

// REQ-43: current student assignments define visibility, never a client-supplied advisor ID.
export async function listStaffSlotChangeRequests(viewer, query) {
  if (![ROLES.ADVISOR, ROLES.COORDINATOR].includes(viewer?.role))
    throw new AppError(403, 'Only Advisors and Coordinators can view student slot-change requests');
  if (viewer.role === ROLES.ADVISOR && !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(
      403,
      'You are not in the advising system. Ask a coordinator to add you back',
    );
  const students = await User.find({
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    ...(viewer.role === ROLES.ADVISOR && { 'studentProfile.assignedAdvisor': viewer._id }),
  }).select('_id');
  return paginate(
    SlotChangeRequest,
    { student: { $in: students.map((student) => student._id) } },
    {
      query,
      select: 'student originalSlot createdAt status',
      populate: [
        { path: 'student', select: 'fullName studentProfile.studentId' },
        ...requestPopulation.filter(({ path }) => path === 'originalSlot'),
      ],
    },
  );
}
