// Source of truth for every stored enum value (AGENTS.md §6.1).
// If you change this file, change client/src/constants/enums.js in the SAME pull request.

export const ROLES = Object.freeze({
  STUDENT: 'STUDENT',
  ADVISOR: 'ADVISOR',
  COORDINATOR: 'COORDINATOR',
  ADMIN: 'ADMIN',
});

export const STUDENT_TYPES = Object.freeze({
  NORMAL: 'NORMAL',
  ADVISING: 'ADVISING',
});

export const MAJORS = Object.freeze({
  CS: 'CS',
  DMET: 'DMET',
});

export const FACULTY = 'MET';

export const ACADEMIC_STANDING = Object.freeze({
  GOOD_STANDING: 'GOOD_STANDING',
  PROBATION: 'PROBATION',
});

export const ADVISING_REASONS = Object.freeze({
  PROBATION: 'PROBATION',
  MORE_THAN_TWO_FAILED: 'MORE_THAN_TWO_FAILED',
  UNATTENDED_COURSES: 'UNATTENDED_COURSES',
  UNDECLARED_MAJOR: 'UNDECLARED_MAJOR',
  TRANSFER: 'TRANSFER',
});

export const SEASONS = Object.freeze({
  WINTER: 'WINTER',
  SPRING: 'SPRING',
  SUMMER: 'SUMMER',
});

export const RESULT_PERIODS = Object.freeze({
  WINTER: 'WINTER',
  SPRING: 'SPRING',
  SUMMER: 'SUMMER',
  FIRST_MAKEUP: 'FIRST_MAKEUP',
  SECOND_MAKEUP: 'SECOND_MAKEUP',
});

export const RESULT_STATUSES = Object.freeze({
  PASSED: 'PASSED',
  FAILED: 'FAILED',
  UNATTENDED: 'UNATTENDED',
  IN_PROGRESS: 'IN_PROGRESS',
});

export const COURSE_TYPES = Object.freeze({
  CORE: 'CORE',
  ELECTIVE: 'ELECTIVE',
  HUMA: 'HUMA',
});

export const SLOT_TYPES = Object.freeze({
  LECTURE: 'LECTURE',
  TUTORIAL: 'TUTORIAL',
  LAB: 'LAB',
});

// Sprint 3 · Survivability score: what a course timeline is made of. An announcement is a date
// students should know about (a guest lecture, a results day); it never counts in the score.
export const ASSESSMENT_TYPES = Object.freeze({
  QUIZ: 'QUIZ',
  MIDTERM: 'MIDTERM',
  FINAL: 'FINAL',
  PROJECT: 'PROJECT',
  ANNOUNCEMENT: 'ANNOUNCEMENT',
});

// GUC teaching week: Saturday to Thursday (Friday is off)
export const DAYS = Object.freeze({
  SAT: 'SAT',
  SUN: 'SUN',
  MON: 'MON',
  TUE: 'TUE',
  WED: 'WED',
  THU: 'THU',
});

export const NORMAL_WORKFLOW_STATUSES = Object.freeze({
  NOT_STARTED: 'NOT_STARTED',
  SCHEDULE_ASSIGNED: 'SCHEDULE_ASSIGNED',
  SWAP_REQUEST_OPEN: 'SWAP_REQUEST_OPEN',
  SWAP_COMPLETED: 'SWAP_COMPLETED',
  SWAP_WITHDRAWN: 'SWAP_WITHDRAWN',
  SWAP_EXPIRED: 'SWAP_EXPIRED',
});

export const ADVISING_WORKFLOW_STATUSES = Object.freeze({
  NOT_STARTED: 'NOT_STARTED',
  DRAFT: 'DRAFT',
  READY_FOR_STUDENT_REVIEW: 'READY_FOR_STUDENT_REVIEW',
  CHANGE_REQUEST_PENDING: 'CHANGE_REQUEST_PENDING',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  AWAITING_PAYMENT_CHOICE: 'AWAITING_PAYMENT_CHOICE',
  DEFERRED_TO_NEXT_INSTALLMENT: 'DEFERRED_TO_NEXT_INSTALLMENT',
  READY_TO_PROCESS: 'READY_TO_PROCESS',
  PROCESSED: 'PROCESSED',
  REOPENED: 'REOPENED',
});

export const WORKFLOW_STATUSES = Object.freeze({
  ...NORMAL_WORKFLOW_STATUSES,
  ...ADVISING_WORKFLOW_STATUSES,
});

export const SCHEDULE_SOURCES = Object.freeze({
  TEMPLATE: 'TEMPLATE',
  ADVISING: 'ADVISING',
});

// REQ-103–115
export const GRADUATION_PLAN_STATUSES = Object.freeze({
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  ACCEPTED: 'ACCEPTED',
});

export const REQUEST_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  WITHDRAWN: 'WITHDRAWN',
});

export const SWAP_STATUSES = Object.freeze({
  OPEN: 'OPEN',
  COMPLETED: 'COMPLETED',
  WITHDRAWN: 'WITHDRAWN',
  EXPIRED: 'EXPIRED',
});

export const PREFERENCE_KINDS = Object.freeze({
  PREFERRED_DAY: 'PREFERRED_DAY',
  AVOIDED_DAY: 'AVOIDED_DAY',
  PREFERRED_TIME: 'PREFERRED_TIME',
  AVOIDED_TIME: 'AVOIDED_TIME',
  PREFERRED_GROUP: 'PREFERRED_GROUP',
  DAY_OFF: 'DAY_OFF',
});

export const WALLET_TX_TYPES = Object.freeze({
  CREDIT: 'CREDIT',
  DEBIT: 'DEBIT',
});

/** Mongoose helper: `enum: values(ROLES)` */
export const values = (enumObject) => Object.values(enumObject);
