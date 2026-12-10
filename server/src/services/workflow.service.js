import { AcademicTerm } from '../models/AcademicTerm.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { User } from '../models/User.js';
import {
  ADVISING_WORKFLOW_STATUSES,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
  SWAP_STATUSES,
} from '../constants/enums.js';

// REQ-37: a direct taker has no request of their own. Both participants' receipts commit
// with the exchange and remain available after the notification is delivered or read.
async function receivedDirectSwap(schedule, session) {
  if (schedule.version < 2) return false;
  const receipt = { recipient: schedule.student, channel: 'IN_APP', eventType: 'SWAP_COMPLETED' };
  const revisionKey = `SWAP_COMPLETED:${schedule._id}:${schedule.version}`;
  if (await NotificationDelivery.exists({ ...receipt, eventKey: revisionKey }).session(session)) {
    return true;
  }

  // Earlier receipts identify the swap request. Require evidence that the taker received
  // this template in this term, after the last schedule change.
  const oldReceipts = await NotificationDelivery.find(
    {
      ...receipt,
      eventKey: /^SWAP_COMPLETED:[a-f0-9]{24}:completed$/,
      createdAt: { $gte: schedule.updatedAt },
    },
    'eventKey',
  ).session(session);
  if (!oldReceipts.length) return false;
  return SwapRequest.exists({
    _id: { $in: oldReceipts.map(({ eventKey }) => eventKey.split(':')[1]) },
    term: schedule.term,
    requester: { $ne: schedule.student },
    status: SWAP_STATUSES.COMPLETED,
    'requesterSchedule.template': schedule.template,
  }).session(session);
}

// REQ-6, REQ-30, REQ-122: this is the sole runtime writer of normal workflow fields.
export async function recomputeWorkflowStatus(studentId, session = null) {
  const student = await User.findById(studentId).session(session);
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
  // REQ-6, REQ-122: only a request for this assignment can describe its workflow.
  let status = assigned
    ? NORMAL_WORKFLOW_STATUSES.SCHEDULE_ASSIGNED
    : NORMAL_WORKFLOW_STATUSES.NOT_STARTED;
  if (assigned) {
    const request = await SwapRequest.findOne(
      {
        requester: studentId,
        term: term._id,
        $or: [
          { scheduleVersion: schedule.version },
          { scheduleVersion: schedule.version - 1, status: 'COMPLETED' },
        ],
      },
      'status',
      { sort: { scheduleVersion: -1, updatedAt: -1, _id: -1 } },
    ).session(session);
    if (request) {
      const state =
        request.status === 'OPEN' && term.swapDeadline <= new Date() ? 'EXPIRED' : request.status;
      status =
        state === 'OPEN'
          ? NORMAL_WORKFLOW_STATUSES.SWAP_REQUEST_OPEN
          : NORMAL_WORKFLOW_STATUSES[`SWAP_${state}`];
    } else if (await receivedDirectSwap(schedule, session)) {
      status = NORMAL_WORKFLOW_STATUSES.SWAP_COMPLETED;
    }
  }
  await User.updateOne(
    { _id: studentId },
    {
      $set: {
        'studentProfile.workflowStatus': status,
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
// Draft. The fixture installer initializes several already-persisted drafts at once.
export async function markAdvisingDraftSaved(studentId, session = null) {
  const isBatch = Array.isArray(studentId);
  await User[isBatch ? 'updateMany' : 'updateOne'](
    {
      _id: isBatch ? { $in: studentId } : studentId,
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
    { session },
  );
}
