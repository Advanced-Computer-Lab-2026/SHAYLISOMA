// Home page copy and groupings (one place, so wording stays consistent).
import { ROLES } from '../../constants/enums';
import { formatDate } from '../../utils/format';

// Shown in "Needs attention" on the coordinator / admin home
export const ATTENTION_STATUSES = [
  'CHANGE_REQUEST_PENDING',
  'PENDING_APPROVAL',
  'AWAITING_PAYMENT_CHOICE',
  'REOPENED',
  'NOT_STARTED',
];

export const DONE_STATUSES = ['PROCESSED', 'SCHEDULE_ASSIGNED', 'SWAP_COMPLETED'];

// "Where students are" on the staff Home: every workflow status falls in one stage
export const STAGES = [
  { label: 'Not started', statuses: ['NOT_STARTED'] },
  { label: 'Advisor drafting', statuses: ['DRAFT', 'REOPENED'] },
  { label: 'Student review', statuses: ['READY_FOR_STUDENT_REVIEW', 'CHANGE_REQUEST_PENDING'] },
  {
    label: 'Approval & payment',
    statuses: [
      'PENDING_APPROVAL',
      'AWAITING_PAYMENT_CHOICE',
      'DEFERRED_TO_NEXT_INSTALLMENT',
      'READY_TO_PROCESS',
    ],
  },
  { label: 'Swaps', statuses: ['SWAP_REQUEST_OPEN', 'SWAP_WITHDRAWN', 'SWAP_EXPIRED'] },
  { label: 'Done', statuses: DONE_STATUSES },
];

// The caption under each step in the student's "Your steps" list
export const STEP_HINTS = {
  ADVISING: [
    'Your advisor builds it',
    'Review it or request a change',
    'The coordinator checks it',
    'Only for extra credit hours',
    'Your schedule is final',
  ],
  NORMAL: [
    'Your group schedule is published',
    'Check your week',
    'Swap with a student',
    'No more changes',
  ],
};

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
    'Your advisor shared a proposed schedule. Review it and request a change if needed.',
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
    "We'll let you know when a student who takes exactly your courses agrees to swap.",
  ],
  SWAP_COMPLETED: ['Your swap is complete', 'Your updated schedule is final.'],
  SWAP_WITHDRAWN: ['You withdrew your swap request', 'Your assigned schedule stays as it is.'],
  SWAP_EXPIRED: [
    'Your swap request expired',
    'No student to swap with was found before the deadline. Your assigned schedule stays.',
  ],
};

export const ROLE_LINE = {
  [ROLES.ADMIN]: "Here's how the semester setup stands.",
  [ROLES.COORDINATOR]: "Here's where advising stands.",
  [ROLES.ADVISOR]: "Here's who is waiting on you.",
  // REQ-11/12: an advisor who isn't (or is no longer) in the advising system has no students
  ADVISOR_OUTSIDE: "Here's your inbox and the term's dates.",
  ADVISING: "Here's where your schedule stands.",
  NORMAL: "Here's your week at a glance.",
};
