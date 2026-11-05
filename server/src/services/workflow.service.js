import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import {
  ADVISING_WORKFLOW_STATUSES,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';

// REQ-6, REQ-30: this is the sole runtime writer of workflow fields. Sprint 2's
// swap/advising modules must extend this derivation when their models are introduced.
export async function recomputeWorkflowStatus(studentId, session = null) {
  const student = await User.findById(studentId).session(session);
  // REQ-90, REQ-91, REQ-92: derive financial blocking state from server-owned requests.
  if (
    student?.role === ROLES.STUDENT &&
    student.studentProfile.studentType === STUDENT_TYPES.ADVISING
  ) {
    const term = await AcademicTerm.findOne({ isCurrent: true }).session(session);
    if (!term) return;
    const schedule = await StudentSchedule.findOne({ student: studentId, term: term._id }).session(
      session,
    );
    if (schedule?.processedAt) return;
    const requests = await ExtraHoursRequest.find({
      student: studentId,
      term: term._id,
      decision: { $in: ['PENDING', 'APPROVED'] },
    }).session(session);
    if (!requests.length) return;
    const pending = requests.some((request) => request.decision === 'PENDING');
    const unpaid = requests.some(
      (request) =>
        request.decision === 'APPROVED' && request.settlementStatus === 'AWAITING_PAYMENT_CHOICE',
    );
    const active = requests.some((request) =>
      ['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(request.settlementStatus),
    );
    if (!pending && !unpaid && !active) return;
    const incomplete = schedule?.items.some((item) => !item.slots.length);
    const status = pending
      ? 'PENDING_APPROVAL'
      : unpaid
        ? 'AWAITING_PAYMENT_CHOICE'
        : incomplete
          ? 'DRAFT'
          : requests.some((request) => request.settlementStatus === 'DEFERRED_TO_NEXT_INSTALLMENT')
            ? 'DEFERRED_TO_NEXT_INSTALLMENT'
            : 'READY_TO_PROCESS';
    await User.updateOne(
      { _id: studentId },
      {
        $set: {
          'studentProfile.workflowStatus': status,
          'studentProfile.blockingStep': pending
            ? 'Coordinator approval'
            : unpaid
              ? 'Extra-hours payment'
              : incomplete
                ? 'Advisor: select course groups'
                : null,
          'studentProfile.workflowUpdatedAt': new Date(),
        },
      },
      { session },
    );
    return;
  }

  if (
    student?.role !== ROLES.STUDENT ||
    student.studentProfile.studentType !== STUDENT_TYPES.NORMAL
  )
    return;
  const term = await AcademicTerm.findOne({ isCurrent: true }).session(session);
  const schedule = term
    ? await StudentSchedule.findOne({ student: studentId, term: term._id }).session(session)
    : null;
  const assigned = Boolean(schedule?.processedAt);
  await User.updateOne(
    { _id: studentId },
    {
      $set: {
        'studentProfile.workflowStatus': assigned
          ? NORMAL_WORKFLOW_STATUSES.SCHEDULE_ASSIGNED
          : NORMAL_WORKFLOW_STATUSES.NOT_STARTED,
        'studentProfile.blockingStep': assigned ? null : 'Schedule assignment',
        'studentProfile.workflowUpdatedAt': new Date(),
      },
    },
    { session },
  );
}

/**
 * REQ-80–82: move an advising student between workflow statuses, only from one of `from`, so a
 * concurrent change can't be overwritten. Returns true when the status changed.
 */
export async function moveAdvisingWorkflow(studentId, { from, to, blockingStep }, session = null) {
  const result = await User.updateOne(
    {
      _id: studentId,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      'studentProfile.workflowStatus': { $in: from },
    },
    {
      $set: {
        'studentProfile.workflowStatus': to,
        'studentProfile.blockingStep': blockingStep,
        'studentProfile.workflowUpdatedAt': new Date(),
      },
    },
    { session },
  );
  return result.modifiedCount === 1;
}

// REQ-6, REQ-58: an advisor's first saved draft moves an advising student from Not Started to
// Draft. Later statuses (review, approval, payment, processing) come from Sprint 2 actions.
export async function markAdvisingDraftSaved(studentId) {
  await User.updateOne(
    {
      _id: studentId,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      'studentProfile.workflowStatus': ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
    },
    {
      $set: {
        'studentProfile.workflowStatus': ADVISING_WORKFLOW_STATUSES.DRAFT,
        'studentProfile.blockingStep': 'Advisor draft',
        'studentProfile.workflowUpdatedAt': new Date(),
      },
    },
  );
}
