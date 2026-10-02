import { tones } from './tokens';

// AGENTS.md §7.4: one mapping for the whole app, five tones. Add new statuses here, not in features.
export const TONE_BY_STATUS = {
  // gray: nothing has happened yet / no longer relevant
  NOT_STARTED: 'gray',
  DRAFT: 'gray',
  WITHDRAWN: 'gray',
  SWAP_WITHDRAWN: 'gray',
  EXPIRED: 'gray',
  CANCELLED: 'gray',
  UNPUBLISHED: 'gray',
  // blue: in review / ready for the next person
  READY_FOR_STUDENT_REVIEW: 'blue',
  READY_TO_PROCESS: 'blue',
  DEFERRED_TO_NEXT_INSTALLMENT: 'blue',
  OPEN: 'blue',
  IN_PROGRESS: 'blue',
  REFUNDED: 'blue',
  // orange: waiting on someone
  PENDING: 'orange',
  CHANGE_REQUEST_PENDING: 'orange',
  PENDING_APPROVAL: 'orange',
  AWAITING_PAYMENT_CHOICE: 'orange',
  SWAP_REQUEST_OPEN: 'orange',
  // green: done / good
  SCHEDULE_ASSIGNED: 'green',
  PROCESSED: 'green',
  SWAP_COMPLETED: 'green',
  COMPLETED: 'green',
  APPROVED: 'green',
  ACCEPTED: 'green',
  PAID: 'green',
  PASSED: 'green',
  PUBLISHED: 'green',
  ACTIVE: 'green',
  GOOD_STANDING: 'green',
  // red: needs rework / a problem
  REOPENED: 'red',
  SWAP_EXPIRED: 'red',
  REJECTED: 'red',
  FAILED: 'red',
  UNATTENDED: 'red',
  INACTIVE: 'red',
  PROBATION: 'red',
};

export const toneFor = (status) => tones[TONE_BY_STATUS[status] ?? 'gray'];
