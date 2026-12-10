import {
  ADVISING_WORKFLOW_STATUSES as ADVISING,
  NORMAL_WORKFLOW_STATUSES as NORMAL,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { requestTypeFor, WORK_ITEM_TYPES } from '../constants/workflowDashboard.js';
import { User } from '../models/User.js';
import { paginate, searchFilter } from '../utils/query.js';
import { expirePastDeadlineRequests } from './swap.service.js';

const STUDENT_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

function advisorTarget(profile) {
  return {
    role: ROLES.ADVISOR,
    ...(profile.assignedAdvisor?._id && {
      userId: profile.assignedAdvisor._id,
      fullName: profile.assignedAdvisor.fullName,
    }),
  };
}

function studentTarget(student) {
  return { role: ROLES.STUDENT, userId: student._id, fullName: student.fullName };
}

function deriveAwaitingActions(student) {
  const profile = student.studentProfile;
  const status = profile.workflowStatus;

  if (profile.studentType === STUDENT_TYPES.NORMAL) {
    if (status === NORMAL.NOT_STARTED) {
      return [{ type: 'Schedule assignment', waitingOn: { role: ROLES.COORDINATOR } }];
    }
    if (status === NORMAL.SWAP_REQUEST_OPEN) {
      return [
        { type: 'Group swap', waitingOn: { role: ROLES.STUDENT, label: 'Matching student' } },
      ];
    }
    if (status === NORMAL.SCHEDULE_ASSIGNED && profile.blockingStep) {
      // The stored blocker identifies the step, but the current record doesn't identify an actor.
      return [{ type: profile.blockingStep, waitingOn: null }];
    }
    return [];
  }

  if (status === ADVISING.NOT_STARTED || status === ADVISING.DRAFT) {
    return [{ type: 'Advisor draft', waitingOn: advisorTarget(profile) }];
  }
  if (status === ADVISING.READY_FOR_STUDENT_REVIEW) {
    return [{ type: 'Schedule review', waitingOn: studentTarget(student) }];
  }
  if (status === ADVISING.CHANGE_REQUEST_PENDING) {
    return [{ type: 'Advising change request', waitingOn: advisorTarget(profile) }];
  }
  if (status === ADVISING.PENDING_APPROVAL) {
    return [{ type: 'Schedule approval', waitingOn: { role: ROLES.COORDINATOR } }];
  }
  if (status === ADVISING.AWAITING_PAYMENT_CHOICE) {
    return [{ type: 'Payment choice', waitingOn: studentTarget(student) }];
  }
  if (status === ADVISING.READY_TO_PROCESS) {
    // Processing is a pending step; its acting role is not exposed by the available process flow.
    return [{ type: 'Schedule processing', waitingOn: null }];
  }
  if (status === ADVISING.REOPENED) {
    return [{ type: 'Schedule revision', waitingOn: advisorTarget(profile) }];
  }

  return [];
}

// REQ-38/122: reconcile expiry before filtering and counting rows by their stored workflow.
export async function getWorkflowDashboard(query) {
  await expirePastDeadlineRequests();
  const filter = {
    role: ROLES.STUDENT,
    ...searchFilter(query.search, ['studentProfile.studentId', 'fullName', 'email']),
  };
  if (query.studentType) filter['studentProfile.studentType'] = query.studentType;
  if (query.advisor) filter['studentProfile.assignedAdvisor'] = query.advisor;
  if (query.requestType) {
    const requestedType = WORK_ITEM_TYPES[query.requestType];
    filter['studentProfile.studentType'] = filter['studentProfile.studentType']
      ? filter['studentProfile.studentType']
      : { $in: requestedType.studentTypes };
    filter['studentProfile.workflowStatus'] = { $in: requestedType.statuses };
  }

  const result = await paginate(User, filter, {
    query: { ...query, sort: query.sort ?? 'fullName' },
    sortable: ['fullName', 'studentProfile.studentId', 'studentProfile.workflowUpdatedAt'],
    select: STUDENT_FIELDS,
    populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email' },
  });

  return {
    ...result,
    data: result.data.map((student) => {
      const profile = student.studentProfile;
      const [requestType, requestTypeInfo] = requestTypeFor(
        profile.studentType,
        profile.workflowStatus,
      );
      return {
        _id: student._id,
        fullName: student.fullName,
        email: student.email,
        studentId: profile.studentId,
        studentType: profile.studentType,
        assignedAdvisor: profile.assignedAdvisor,
        workflowStatus: profile.workflowStatus,
        blockingStep: profile.blockingStep,
        workflowUpdatedAt: profile.workflowUpdatedAt,
        awaitingActions: deriveAwaitingActions(student),
        requestType,
        requestTypeLabel: requestTypeInfo.label,
      };
    }),
  };
}
