// Owner: Person 2 (Req 5). Notifications for every seeded account, written from each person's real
// seeded state (student type, standing, workflow status, advisor, wallet), so "view and mark as
// read" can be demoed from any account. Links only point at pages each role can open.
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { Notification } from '../../models/Notification.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { User } from '../../models/User.js';
import { WALLET_HISTORIES } from './walletTransactions.js';
import { demoTerm, HISTORY, shortDate } from './calendar.js';

const TERM = demoTerm.name;
const HOUR = 3600 * 1000;
const DAY = 24;
const hoursAgo = (hours) => new Date(Date.now() - hours * HOUR);
const money = (amount) => `EGP ${amount.toLocaleString('en-US')}`;

// Row: { title, message, type, link?, hours (ago), read? }
const row = (title, message, type, hours, { link = null, read = false } = {}) => ({
  title,
  message,
  type,
  link,
  hours,
  read,
});

// What a student hears about their workflow status (newer, still-relevant ones are unread)
const ADVISING_STATUS = {
  DRAFT: [
    'Your Advisor started your schedule',
    `Your Advisor is building your ${TERM} schedule. You'll be notified when it's ready to review.`,
    48,
    true,
  ],
  READY_FOR_STUDENT_REVIEW: [
    'Your schedule is ready for review',
    'Your Advisor marked your schedule Ready for Student Review. Accept it or request a change.',
    5,
    false,
  ],
  CHANGE_REQUEST_PENDING: [
    'Change request sent',
    "Your change request was sent to your Advisor. You'll be notified when they reply.",
    14,
    true,
  ],
  PENDING_APPROVAL: [
    'Sent for coordinator approval',
    "Your schedule needs the coordinator's approval. Nothing to do for now.",
    8,
    false,
  ],
  AWAITING_PAYMENT_CHOICE: [
    'Choose how to pay for extra hours',
    'Your schedule includes extra credit hours. Pay from your wallet or defer to the next installment.',
    4,
    false,
  ],
  DEFERRED_TO_NEXT_INSTALLMENT: [
    'Payment deferred',
    'Your extra credit hours will be charged with your next installment.',
    30,
    true,
  ],
  READY_TO_PROCESS: [
    'Your schedule was approved',
    'Your schedule is approved and will be processed soon.',
    10,
    false,
  ],
  PROCESSED: [
    'Your schedule is final',
    `Your ${TERM} schedule was processed. You can view and download it.`,
    72,
    true,
  ],
  REOPENED: [
    'Your schedule was reopened',
    'The coordinator reopened your schedule for rework. Your Advisor will update it.',
    6,
    false,
  ],
};
// A Normal Student without a schedule hears this whatever the seeded status says
const NO_SCHEDULE_YET = [
  'Your schedule is not assigned yet',
  `The coordinator hasn't assigned your ${TERM} schedule group yet. You'll get a notification when it's ready.`,
  36,
  false,
];
const NORMAL_STATUS = {
  NOT_STARTED: NO_SCHEDULE_YET,
  SCHEDULE_ASSIGNED: [
    'Your schedule is ready',
    `Your standard ${TERM} schedule is ready. Open My schedule to see your week.`,
    50,
    true,
  ],
  SWAP_REQUEST_OPEN: [
    'Swap request submitted',
    "Your whole-schedule swap request is open. You'll be notified if a matching student accepts.",
    12,
    false,
  ],
  SWAP_COMPLETED: [
    'Swap completed',
    'Your schedule swap went through. Your new schedule group is now active.',
    40,
    true,
  ],
  SWAP_WITHDRAWN: [
    'Swap request withdrawn',
    'You withdrew your swap request. Your original schedule group stays.',
    26,
    true,
  ],
  SWAP_EXPIRED: [
    'Swap request expired',
    'No one accepted your swap request before the deadline. Your original schedule group stays.',
    8,
    false,
  ],
};
const STILL_ADVISING = [
  'NOT_STARTED',
  'DRAFT',
  'READY_FOR_STUDENT_REVIEW',
  'CHANGE_REQUEST_PENDING',
  'REOPENED',
];
const CAN_STILL_SWAP = ['NOT_STARTED', 'SCHEDULE_ASSIGNED', 'SWAP_REQUEST_OPEN'];

// "CS 5 · Group 1 · Tutorial 2" for a schedule built from a schedule group (REQ-30)
const groupName = (schedule) =>
  schedule?.template
    ? `${schedule.template.major} ${schedule.template.semester} · Group ${schedule.template.groupNumber} · Tutorial ${schedule.template.tutorialNumber ?? 1}`
    : null;

function studentRows(student, advisor, schedule) {
  const profile = student.studentProfile;
  const advising = profile.studentType === STUDENT_TYPES.ADVISING;
  const group = groupName(schedule);
  const rows = [
    row(
      'Welcome to Advisa',
      `Your ${advising ? 'advising' : 'student'} account is ready. Check your profile to confirm your details.`,
      'WELCOME',
      DAY * HISTORY.accountsCreated,
      { link: '/profile', read: true },
    ),
  ];
  if (!student.isActive) return rows; // deactivated accounts can't log in to read more

  if (advising && advisor) {
    rows.push(
      row(
        'Advisor assigned',
        `${advisor.fullName} is now your Advisor for ${TERM}. Their name and GUC email are on your profile.`,
        'ADVISOR_ASSIGNED',
        DAY * HISTORY.advisorsAssigned,
        { link: '/profile', read: true },
      ),
    );
  } else if (advising) {
    rows.push(
      row(
        'Advisor not assigned yet',
        "The coordinator will assign your Advisor soon. You'll get a notification when it happens.",
        'ADVISOR_PENDING',
        24 * 3,
        { link: '/profile' },
      ),
    );
  }

  if (profile.academicStanding === 'PROBATION') {
    rows.push(
      row(
        'Academic standing: Probation',
        advising
          ? 'You are on academic probation this term, so your credit-hour limit is lower. Your Advisor will plan your schedule with you.'
          : 'You are on academic probation this term. Keep your credit-hour limit in mind when you request a swap.',
        'ACADEMIC_STANDING',
        24 * 10,
        { link: '/profile', read: true },
      ),
    );
  }

  // Normal Students: the notification follows the real schedule, not only the seeded status
  const status = advising
    ? ADVISING_STATUS[profile.workflowStatus]
    : schedule
      ? NORMAL_STATUS[profile.workflowStatus]
      : NO_SCHEDULE_YET;
  if (status) {
    const [title, message, hours, read] = status;
    const assigned = !advising && profile.workflowStatus === 'SCHEDULE_ASSIGNED' && group;
    rows.push(
      row(
        title,
        assigned
          ? `You are in ${group} for ${TERM}. Open My schedule to see your week.`
          : message,
        'SCHEDULE_STATUS',
        hours,
        // The schedule page shows the state this message is about (or "not ready yet")
        { link: advising || schedule ? '/my-schedule' : '/profile', read },
      ),
    );
  }

  if (advising && STILL_ADVISING.includes(profile.workflowStatus)) {
    rows.push(
      row(
        `Advising deadline: ${shortDate(demoTerm.advisingDeadline)}`,
        `Your schedule must be finalised by ${shortDate(demoTerm.advisingDeadline)}, 23:59. After that, changes go through the coordinator.`,
        'DEADLINE',
        20,
        { link: '/preferences' },
      ),
    );
  }
  if (!advising && schedule && CAN_STILL_SWAP.includes(profile.workflowStatus)) {
    rows.push(
      row(
        `Swap window open until ${shortDate(demoTerm.swapDeadline)}`,
        `You can request a whole-schedule swap with a student taking the same courses until ${shortDate(demoTerm.swapDeadline)}, 23:59.`,
        'SWAP_WINDOW',
        30,
        { link: '/eligible-swap-groups' },
      ),
    );
  }

  // The latest two wallet movements (Advising Students with a wallet history)
  const history = WALLET_HISTORIES[student.email] ?? [];
  for (const [type, amount, reason, , days] of history.slice(-2)) {
    const credit = type === 'CREDIT';
    rows.push(
      row(
        credit ? 'Refund credited to your wallet' : 'Wallet payment successful',
        `${money(amount)} was ${credit ? 'refunded to' : 'paid from'} your wallet: ${reason.charAt(0).toLowerCase()}${reason.slice(1)}.`,
        credit ? 'WALLET_REFUND' : 'PAYMENT_SUCCEEDED',
        days * 24,
        { link: '/wallet', read: days > 2 },
      ),
    );
  }
  return rows;
}

// What an Advisor hears about each of their students' status
const ADVISOR_NEWS = {
  READY_FOR_STUDENT_REVIEW: (name) => [
    `${name} is reviewing the schedule`,
    `You marked ${name}'s schedule Ready for Student Review.`,
    5,
  ],
  CHANGE_REQUEST_PENDING: (name) => [
    `${name} requested a schedule change`,
    `${name} asked for a change to the proposed schedule. Review it before the advising deadline.`,
    14,
  ],
  PENDING_APPROVAL: (name) => [
    `${name}'s schedule is waiting for approval`,
    `The coordinator is reviewing ${name}'s schedule.`,
    8,
  ],
  AWAITING_PAYMENT_CHOICE: (name) => [
    `${name} needs to choose a payment option`,
    `${name}'s schedule has extra credit hours. It can be processed once a payment option is chosen.`,
    4,
  ],
  READY_TO_PROCESS: (name) => [
    `${name}'s schedule was approved`,
    `${name}'s schedule is ready to process.`,
    10,
  ],
  PROCESSED: (name) => [
    `${name}'s schedule was processed`,
    `${name}'s ${TERM} schedule is final.`,
    72,
  ],
  REOPENED: (name) => [
    `${name}'s schedule was reopened`,
    `The coordinator reopened ${name}'s schedule for rework.`,
    6,
  ],
};

function advisorRows(advisor, students) {
  const rows = [
    row(
      'Welcome to Advisa',
      'Your staff account is ready. Check your profile to confirm your details.',
      'WELCOME',
      DAY * HISTORY.accountsCreated,
      { link: '/profile', read: true },
    ),
  ];
  if (!advisor.advisorProfile?.isInAdvisingSystem) {
    rows.push(
      row(
        'Removed from the advising system',
        'You were removed from the advising system. Your earlier actions stay in the history. The email is in your Inbox.',
        'ADVISOR_MEMBERSHIP',
        DAY * HISTORY.advisorsRemoved,
        { link: '/inbox', read: true },
      ),
    );
    return rows;
  }
  rows.push(
    row(
      'Added to the advising system',
      `You were added to the advising system for ${TERM}. The email is in your Inbox.`,
      'ADVISOR_MEMBERSHIP',
      DAY * HISTORY.advisorsBack,
      { link: '/inbox', read: true },
    ),
  );
  const mine = students.filter(
    (s) => String(s.studentProfile.assignedAdvisor) === String(advisor._id) && s.isActive,
  );
  for (const student of mine) {
    rows.push(
      row(
        `New advising student: ${student.fullName}`,
        `${student.fullName} (${student.studentProfile.studentId}) was assigned to you.`,
        'ADVISOR_ASSIGNED',
        DAY * HISTORY.advisorsAssigned,
        { link: `/advising-students/${student._id}`, read: true },
      ),
    );
    const news = ADVISOR_NEWS[student.studentProfile.workflowStatus];
    if (news) {
      const [title, message, hours] = news(student.fullName);
      rows.push(
        row(title, message, 'STUDENT_UPDATE', hours, {
          link: `/advising-students/${student._id}`,
          read: hours > 24,
        }),
      );
    }
  }
  if (mine.length) {
    rows.push(
      row(
        `Advising deadline: ${shortDate(demoTerm.advisingDeadline)}`,
        `${mine.length} of your advising students must be finalised by ${shortDate(demoTerm.advisingDeadline)}, 23:59.`,
        'DEADLINE',
        20,
        { link: '/advising-students' },
      ),
    );
  }
  return rows;
}

function coordinatorRows(students, advisors) {
  const advising = students.filter(
    (s) => s.studentProfile.studentType === STUDENT_TYPES.ADVISING && s.isActive,
  );
  const rows = [
    row(
      'Welcome to Advisa',
      'Your staff account is ready. Check your profile to confirm your details.',
      'WELCOME',
      DAY * HISTORY.accountsCreated,
      { link: '/profile', read: true },
    ),
    row(
      `${TERM} is being set up`,
      'Review schedule groups before they are published.',
      'TERM_SETUP',
      DAY * HISTORY.termSetup,
      { link: '/schedule-templates', read: true },
    ),
  ];
  const unassigned = advising.filter((s) => !s.studentProfile.assignedAdvisor);
  if (unassigned.length) {
    rows.push(
      row(
        `${unassigned.length} advising ${unassigned.length === 1 ? 'student has' : 'students have'} no Advisor`,
        `Assign an Advisor to ${unassigned.map((s) => s.fullName).join(', ')} before the advising deadline.`,
        'ADVISOR_PENDING',
        3,
        { link: '/students' },
      ),
    );
  }
  const asks = {
    CHANGE_REQUEST_PENDING: ['Change request', 'sent a change request to their Advisor', 14],
    PENDING_APPROVAL: ['Approval needed', "'s schedule is waiting for your approval", 7],
    AWAITING_PAYMENT_CHOICE: [
      'Waiting on a payment choice',
      ' must choose how to pay for extra credit hours',
      4,
    ],
  };
  for (const student of advising) {
    const ask = asks[student.studentProfile.workflowStatus];
    if (!ask) continue;
    const [label, what, hours] = ask;
    const joiner = what.startsWith("'") ? '' : ' ';
    rows.push(
      row(
        `${label}: ${student.fullName}`,
        `${student.fullName}${joiner}${what}.`,
        'STUDENT_UPDATE',
        hours,
        {
          link: `/students?selected=${student._id}`,
          read: hours > 10,
        },
      ),
    );
  }
  for (const advisor of advisors.filter((a) => !a.advisorProfile?.isInAdvisingSystem)) {
    rows.push(
      row(
        `Advisor not in the advising system: ${advisor.fullName}`,
        `${advisor.fullName} can't be assigned students until you add them again.`,
        'ADVISOR_MEMBERSHIP',
        DAY * HISTORY.advisorsRemoved,
        { link: '/advisors', read: true },
      ),
    );
  }
  return rows;
}

function adminRows(students) {
  const inactive = students.filter((s) => !s.isActive).length;
  return [
    row(
      'Welcome to Advisa',
      'Your staff account is ready. Check your profile to confirm your details.',
      'WELCOME',
      DAY * HISTORY.accountsCreated,
      { link: '/profile', read: true },
    ),
    row(
      'Academic term created',
      `${TERM} was created with its advising (${shortDate(demoTerm.advisingDeadline)}) and swap (${shortDate(demoTerm.swapDeadline)}) deadlines.`,
      'TERM_SETUP',
      DAY * HISTORY.termCreated,
      { link: '/academic-terms', read: true },
    ),
    // The catalogue and offerings exist in the seed, so these report finished steps
    row(
      'Course catalogue imported',
      'The MET and DMET curriculum, electives and language courses are in the course catalogue.',
      'TERM_SETUP',
      DAY * (HISTORY.termCreated - 1),
      { link: '/courses', read: true },
    ),
    row(
      'Course offerings published',
      `The ${TERM} course offerings are published with their lecture, tutorial and lab slots.`,
      'TERM_SETUP',
      DAY * HISTORY.termSetup,
      { link: '/course-offerings', read: true },
    ),
    row(
      `${inactive} student ${inactive === 1 ? 'account is' : 'accounts are'} deactivated`,
      "Deactivated accounts can't log in. Their academic and scheduling history is kept.",
      'ACCOUNTS',
      30,
      { link: '/users', read: true },
    ),
  ];
}

const toDocs = (user, rows) =>
  rows.map(({ title, message, type, link, hours, read }) => ({
    user: user._id,
    title,
    message,
    type,
    link,
    isRead: read,
    readAt: read ? hoursAgo(Math.max(hours - 1, 0)) : null,
    createdAt: hoursAgo(hours),
  }));

export const notificationsSeeder = {
  name: 'Notifications',
  async run({ users, term }) {
    const { advisors, coordinator, admin } = users;
    const advisorById = new Map(advisors.map((a) => [String(a._id), a]));
    // Read the students back from the database: the schedule seeder runs earlier, adds the
    // schedule.student1-10 accounts and recomputes workflow statuses when it assigns schedules
    const students = await User.find({ role: ROLES.STUDENT }).sort({ email: 1 });
    const schedules = term
      ? await StudentSchedule.find({ term: term._id }).populate(
          'template',
          'major semester groupNumber tutorialNumber',
        )
      : [];
    const scheduleOf = new Map(schedules.map((schedule) => [String(schedule.student), schedule]));

    const docs = [
      ...students.flatMap((student) =>
        toDocs(
          student,
          studentRows(
            student,
            advisorById.get(String(student.studentProfile.assignedAdvisor)),
            scheduleOf.get(String(student._id)),
          ),
        ),
      ),
      ...advisors.flatMap((advisor) => toDocs(advisor, advisorRows(advisor, students))),
      ...toDocs(coordinator, coordinatorRows(students, advisors)),
      ...toDocs(admin, adminRows(students)),
    ];

    await Notification.create(docs);
    const unread = docs.filter((d) => !d.isRead).length;
    return `${docs.length} notifications for ${students.length + advisors.length + 2} accounts (${unread} unread)`;
  },
};
