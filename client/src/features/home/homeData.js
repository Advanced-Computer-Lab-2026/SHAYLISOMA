// Home page copy and groupings (one place, so wording stays consistent).
import { ROLES } from '../../constants/enums';
import { formatDate } from '../../utils/format';
import { sessionTone } from '../../theme/tokens';

// The session colours (lecture red, tutorial rose, lab gold) double as the Home's chart colours
export const RED = sessionTone('LECTURE').bg;
export const ROSE = sessionTone('TUTORIAL').bg;
export const GOLD = sessionTone('LAB').bg;

// Where each workflow status sits in the advising pipeline (home hero for staff)
export const PIPELINE_STAGES = [
  { label: 'Not started', color: 'rgba(118,118,128,.45)', statuses: ['NOT_STARTED', 'DRAFT'] },
  {
    label: 'In review',
    color: '#E2001A',
    statuses: ['READY_FOR_STUDENT_REVIEW', 'CHANGE_REQUEST_PENDING', 'SWAP_REQUEST_OPEN'],
  },
  {
    label: 'Approval & payment',
    color: '#FF9F0A',
    statuses: [
      'PENDING_APPROVAL',
      'AWAITING_PAYMENT_CHOICE',
      'READY_TO_PROCESS',
      'DEFERRED_TO_NEXT_INSTALLMENT',
    ],
  },
  { label: 'Needs rework', color: '#FF453A', statuses: ['REOPENED', 'SWAP_EXPIRED'] },
  {
    label: 'Done',
    color: '#30D158',
    statuses: ['PROCESSED', 'SCHEDULE_ASSIGNED', 'SWAP_COMPLETED'],
  },
];

// Shown in "Needs attention" on the coordinator / admin home
export const ATTENTION_STATUSES = [
  'CHANGE_REQUEST_PENDING',
  'PENDING_APPROVAL',
  'AWAITING_PAYMENT_CHOICE',
  'REOPENED',
  'NOT_STARTED',
];

export const DONE_STATUSES = ['PROCESSED', 'SCHEDULE_ASSIGNED', 'SWAP_COMPLETED'];

// The student's journey on their home hero: steps + which step each status is on
export const JOURNEYS = {
  ADVISING: {
    steps: ['Draft', 'Student review', 'Approval', 'Payment', 'Processed'],
    stepOf: {
      NOT_STARTED: 0,
      DRAFT: 0,
      REOPENED: 0,
      READY_FOR_STUDENT_REVIEW: 1,
      CHANGE_REQUEST_PENDING: 1,
      PENDING_APPROVAL: 2,
      AWAITING_PAYMENT_CHOICE: 3,
      DEFERRED_TO_NEXT_INSTALLMENT: 3,
      READY_TO_PROCESS: 4,
      PROCESSED: 5,
    },
  },
  NORMAL: {
    steps: ['Not started', 'Schedule assigned', 'Swap window', 'Final'],
    stepOf: {
      NOT_STARTED: 0,
      SCHEDULE_ASSIGNED: 1,
      SWAP_REQUEST_OPEN: 2,
      SWAP_WITHDRAWN: 2,
      SWAP_EXPIRED: 2,
      SWAP_COMPLETED: 3,
    },
  },
};

// "29 Oct": the app's date format without the year
const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');

/**
 * A student's journey on the home hero, following both their status and the term's dates
 * (GET /public/key-dates): a Normal Student with a schedule is in the swap window until the swap
 * deadline, and their schedule is final after it.
 */
export function studentJourney(type, status, term, today = new Date()) {
  const journey = JOURNEYS[type];
  let current = journey.stepOf[status] ?? 0;
  const notes = [];
  if (type === 'NORMAL' && term?.swapDeadline) {
    const swapOpen = today <= new Date(term.swapDeadline);
    if (current >= 1 && current < 3) current = swapOpen ? 2 : 3;
    notes[2] = `${swapOpen ? 'Until' : 'Closed'} ${shortDay(term.swapDeadline)}`;
  }
  if (type === 'ADVISING' && term?.advisingDeadline) {
    notes[journey.steps.length - 1] = `By ${shortDay(term.advisingDeadline)}`;
  }
  return { steps: journey.steps, current, notes };
}

// Hero title + line per workflow status (students). NOT_STARTED differs by student type.
export const STUDENT_HERO = {
  NOT_STARTED: {
    ADVISING: [
      "Advising hasn't started yet",
      "Your advisor will build your schedule. You'll get a notification when it's ready to review.",
    ],
    NORMAL: [
      "Your schedule isn't assigned yet",
      "You'll get a notification as soon as your schedule group is published.",
    ],
  },
  DRAFT: [
    'Your advisor is building your schedule',
    "You'll be notified as soon as it's ready for your review.",
  ],
  READY_FOR_STUDENT_REVIEW: [
    'Your schedule is ready for review',
    'Your advisor shared a proposed schedule. Accept it or request a change.',
  ],
  CHANGE_REQUEST_PENDING: [
    'Your change request is with your advisor',
    'Your advisor will update the schedule or reply to your request.',
  ],
  PENDING_APPROVAL: [
    "Waiting for the coordinator's approval",
    'Your schedule was sent for approval. Nothing to do for now.',
  ],
  AWAITING_PAYMENT_CHOICE: [
    'Choose how to pay for extra hours',
    'Your schedule needs extra credit hours. Pick a payment option to continue.',
  ],
  DEFERRED_TO_NEXT_INSTALLMENT: [
    'Payment deferred to the next installment',
    'Your extra hours will be charged with your next installment.',
  ],
  READY_TO_PROCESS: ['Almost done', 'Your schedule is approved and ready to be processed.'],
  PROCESSED: ['Your schedule is final', 'Everything is done for this semester.'],
  REOPENED: [
    'Your schedule was reopened',
    "Your advisor is reworking it. You'll be notified when it's ready again.",
  ],
  SCHEDULE_ASSIGNED: ['Your schedule is assigned', 'Check your week below.'],
  SWAP_REQUEST_OPEN: [
    'Your swap request is open',
    "We'll let you know when a matching swap is found.",
  ],
  SWAP_COMPLETED: ['Your swap is complete', 'Your updated schedule is final.'],
  SWAP_WITHDRAWN: ['You withdrew your swap request', 'Your assigned schedule stays as it is.'],
  SWAP_EXPIRED: [
    'Your swap request expired',
    'No match was found before the deadline. Your assigned schedule stays.',
  ],
};

export const ROLE_LINE = {
  [ROLES.ADMIN]: "Let's get the semester ready.",
  [ROLES.COORDINATOR]: "Here's where advising stands.",
  [ROLES.ADVISOR]: 'Your advising students are waiting.',
  // REQ-11/12: an advisor who isn't (or is no longer) in the advising system has no students
  ADVISOR_OUTSIDE: 'You are not in the advising system right now.',
  ADVISING: "Let's plan your semester.",
  NORMAL: "Here's your week at a glance.",
};
