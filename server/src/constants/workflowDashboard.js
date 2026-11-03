import {
  ADVISING_WORKFLOW_STATUSES as ADVISING,
  NORMAL_WORKFLOW_STATUSES as NORMAL,
  STUDENT_TYPES,
} from './enums.js';
import { PENDING_REQUEST_TYPES } from './advisorStudents.js';

// These categories describe the stored workflow state; they are not persisted as statuses.
export const WORK_ITEM_TYPES = Object.freeze({
  NOT_STARTED: {
    label: 'Not started',
    studentTypes: [STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING],
    statuses: [NORMAL.NOT_STARTED, ADVISING.NOT_STARTED],
  },
  SCHEDULE_ASSIGNED: {
    label: 'Schedule assigned',
    studentTypes: [STUDENT_TYPES.NORMAL],
    statuses: [NORMAL.SCHEDULE_ASSIGNED],
  },
  OPEN_GROUP_SWAP: {
    label: 'Open group swap',
    studentTypes: [STUDENT_TYPES.NORMAL],
    statuses: [NORMAL.SWAP_REQUEST_OPEN],
  },
  COMPLETED_GROUP_SWAP: {
    label: 'Completed group swap',
    studentTypes: [STUDENT_TYPES.NORMAL],
    statuses: [NORMAL.SWAP_COMPLETED],
  },
  WITHDRAWN_GROUP_SWAP: {
    label: 'Withdrawn group swap',
    studentTypes: [STUDENT_TYPES.NORMAL],
    statuses: [NORMAL.SWAP_WITHDRAWN],
  },
  EXPIRED_GROUP_SWAP: {
    label: 'Expired group swap',
    studentTypes: [STUDENT_TYPES.NORMAL],
    statuses: [NORMAL.SWAP_EXPIRED],
  },
  ADVISOR_DRAFT: {
    label: 'Advisor draft',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [ADVISING.DRAFT],
  },
  STUDENT_REVIEW: {
    label: 'Student review',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [ADVISING.READY_FOR_STUDENT_REVIEW],
  },
  CHANGE_REQUEST: {
    label: 'Change request',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: PENDING_REQUEST_TYPES.CHANGE_REQUEST,
  },
  APPROVAL: {
    label: 'Approval',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: PENDING_REQUEST_TYPES.APPROVAL,
  },
  SETTLEMENT: {
    label: 'Settlement',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [...PENDING_REQUEST_TYPES.PAYMENT_CHOICE, ADVISING.DEFERRED_TO_NEXT_INSTALLMENT],
  },
  PROCESSING: {
    label: 'Processing',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [ADVISING.READY_TO_PROCESS],
  },
  PROCESSED: {
    label: 'Processed',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [ADVISING.PROCESSED],
  },
  REOPENED: {
    label: 'Reopened',
    studentTypes: [STUDENT_TYPES.ADVISING],
    statuses: [ADVISING.REOPENED],
  },
});

export function requestTypeFor(studentType, workflowStatus) {
  return (
    Object.entries(WORK_ITEM_TYPES).find(
      ([, type]) =>
        type.studentTypes.includes(studentType) && type.statuses.includes(workflowStatus),
    ) ?? [null, { label: 'Other workflow state' }]
  );
}

