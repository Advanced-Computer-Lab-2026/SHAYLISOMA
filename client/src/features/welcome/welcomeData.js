// Copy and demo data for the public Welcome page (Claude Design handoff "Advisa Welcome").
// The step texts and previews are the design's FLOW, verbatim. Nothing here is real user data.
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import NotificationsRounded from '@mui/icons-material/NotificationsRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import { formatDate } from '../../utils/format';

export const SUPPORT_EMAIL = 'advisa.acl@gmail.com';
export const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];

// Mini timetable in the preview: [course, kind, day column, row]
export const PREVIEW_BLOCKS = [
  ['CSEN 501', 'Lec', 0, 0],
  ['DMET 502', 'Lec', 1, 1],
  ['MATH 501', 'Tut', 2, 0],
  ['CSEN 501', 'Tut', 3, 2],
  ['DMET 502', 'Lab', 4, 1],
  ['HUMA 101', 'Lec', 5, 3],
];

// tone: gray | blue | orange | green · grid: how many preview blocks · rows: [label, meta, dot]
// actions: [label, primary]
export const FLOW = {
  advising: [
    {
      title: 'Your advisor drafts it',
      body: 'Your advisor builds a schedule from your transcript, standing and the courses you still need.',
      pv: {
        eyebrow: 'Winter 2026 · Schedule',
        title: 'Being drafted',
        chip: 'Draft',
        tone: 'gray',
        grid: 3,
        rows: [['Advisor', 'Dr. Nada Hamed', '#a1a1a6']],
        actions: [],
      },
    },
    {
      title: 'You review it',
      body: 'You get a notification when it is ready. Accept it, or request a change with a short note.',
      pv: {
        eyebrow: 'Winter 2026 · Schedule',
        title: 'Ready for review',
        chip: 'Ready for Student Review',
        tone: 'blue',
        grid: 6,
        rows: [['Shared by your advisor', '1h', '#0a84ff']],
        actions: [
          ['Accept', true],
          ['Request change', false],
        ],
      },
    },
    {
      title: 'The coordinator approves',
      body: 'Once you accept, the coordinator checks it. If something needs fixing it comes back to your advisor, not to you.',
      pv: {
        eyebrow: 'Winter 2026 · Schedule',
        title: 'Waiting for approval',
        chip: 'Pending Approval',
        tone: 'orange',
        grid: 6,
        rows: [
          ['You accepted', '02 Oct', '#30d158'],
          ['With coordinator', 'now', '#ff9f0a'],
        ],
        actions: [],
      },
    },
    {
      title: 'Pay and you are done',
      body: 'If you take extra credit hours, choose how to pay. Refunds land in your Advisa wallet.',
      pv: {
        eyebrow: 'Winter 2026 · Schedule',
        title: 'Confirmed',
        chip: 'Processed',
        tone: 'green',
        grid: 6,
        solid: true,
        rows: [
          ['3 extra hours paid', 'EGP 2,250', '#30d158'],
          ['Wallet balance', 'EGP 4,250', '#0a84ff'],
        ],
        actions: [['View my week', true]],
      },
    },
  ],
  normal: [
    {
      title: 'Your schedule is assigned',
      body: 'Your group schedule appears automatically at the start of the semester. There is nothing to request.',
      pv: {
        eyebrow: 'Winter 2026 · Schedule',
        title: 'Assigned',
        chip: 'Schedule Assigned',
        tone: 'green',
        grid: 6,
        rows: [['Group', 'CS · Sem 3 · T07', '#30d158']],
        actions: [['View my week', true]],
      },
    },
    {
      title: 'Check your week',
      body: 'See every lecture, tutorial and lab from Saturday to Thursday, plus what is next.',
      pv: {
        eyebrow: 'This week',
        title: 'Next: Sat 08:15',
        chip: 'CSEN 501 Lecture',
        tone: 'blue',
        grid: 6,
        rows: [['5 courses', '18 hours', '#0a84ff']],
        actions: [],
      },
    },
    {
      title: 'Swap a tutorial',
      body: 'During the swap window, ask to move a tutorial. Advisa matches you with a classmate who wants the opposite.',
      pv: {
        eyebrow: 'Swap window · until 10 Oct',
        title: 'Looking for a match',
        chip: 'Swap Request Open',
        tone: 'orange',
        grid: 6,
        swap: true,
        rows: [['CSEN 501 Tut · Sun → Tue', 'open', '#ff9f0a']],
        actions: [['Withdraw', false]],
      },
    },
    {
      title: 'Stay updated',
      body: 'Swap matches, changes and deadlines arrive as notifications, so you never have to keep checking.',
      pv: {
        eyebrow: 'Notifications',
        title: '2 unread',
        chip: 'Swap Completed',
        tone: 'green',
        grid: 0,
        rows: [
          ['Your swap was matched', '25m', '#0a84ff'],
          ['Swap window closes Thursday', '1d', '#0a84ff'],
          ['Schedule assigned', '20 Sep', 'transparent'],
        ],
        actions: [['Open notifications', true]],
      },
    },
  ],
};

export const TYPE_NOTES = {
  advising:
    'Advising students have an assigned advisor who builds their schedule with them, for example students on probation.',
  normal:
    'Normal students follow their group schedule and can swap tutorials during the swap window.',
};

export const QUIZ = [
  { key: 'q1', text: 'Do you have an assigned academic advisor?' },
  { key: 'q2', text: 'Are you currently on academic probation?' },
];

// Floating course tiles around the hero (laptops only): [left, top, course, kind]
export const FLOATERS = [
  ['4%', '14%', 'CSEN 501', 'Lecture'],
  ['9%', '62%', 'DMET 502', 'Tutorial'],
  ['2%', '38%', 'MATH 501', 'Lab'],
  ['6%', '84%', 'CSEN 603', 'Lab'],
  ['86%', '12%', 'DMET 604', 'Lecture'],
  ['90%', '40%', 'MATH 301', 'Tutorial'],
  ['84%', '66%', 'CSEN 301', 'Lecture'],
  ['78%', '88%', 'HUMA 101', 'Lecture'],
  ['12%', '4%', 'DMET 606', 'Lab'],
  ['70%', '4%', 'CSEN 702', 'Tutorial'],
];

export const FEATURES = [
  {
    title: 'See your week',
    body: 'Every lecture, tutorial and lab on one Saturday-to-Thursday timetable, with your next class at the top.',
    who: 'All students',
    Icon: CalendarMonthRounded,
    iconBg: 'rgba(10,132,255,.14)',
    iconFg: '#0a6fd8',
  },
  {
    title: 'Review with your advisor',
    body: 'Accept the proposed schedule or request a change, and follow it through approval.',
    who: 'Advising',
    Icon: TaskAltRounded,
    iconBg: 'rgba(150,90,250,.15)',
    iconFg: '#6a3fd0',
  },
  {
    title: 'Swap tutorials',
    body: 'Ask to move a tutorial during the swap window and get matched with a classmate automatically.',
    who: 'Normal',
    Icon: SwapHorizRounded,
    iconBg: 'rgba(255,149,0,.15)',
    iconFg: '#a54d00',
  },
  {
    title: 'Wallet & payments',
    body: 'Pay for extra credit hours and get refunds back as wallet credit, with every transaction listed.',
    who: 'Advising',
    Icon: AccountBalanceWalletRounded,
    iconBg: 'rgba(20,190,170,.16)',
    iconFg: '#0b6e62',
  },
  {
    title: 'Notifications',
    body: 'Know right away when your schedule is ready, a swap is matched or a deadline is close.',
    who: 'All students',
    Icon: NotificationsRounded,
    iconBg: 'rgba(255,59,48,.12)',
    iconFg: '#c4140b',
  },
  {
    title: 'Your profile',
    body: 'Check your student ID, major, semester, standing and advisor, and contact the admin if something is wrong.',
    who: 'All students',
    Icon: PersonRounded,
    iconBg: 'rgba(118,118,128,.14)',
    iconFg: '#3a3a3c',
  },
];

export const FAQS = [
  [
    'How do I get an account?',
    'You already have one. The university creates every account, so there is no sign-up. Log in with your GUC email: @student.guc.edu.eg for students, @guc.edu.eg for staff.',
  ],
  [
    'Am I a normal or an advising student?',
    'Your profile shows your student type. Advising students (for example on probation, with failed or unattended courses, or transferring) get an advisor who builds their schedule with them. Everyone else is a normal student with a ready-made schedule group.',
  ],
  [
    'I forgot my password.',
    'Choose "Forgot?" on the login page. We send a 6-digit code to your GUC email; it works for 10 minutes and lets you set a new password.',
  ],
  [
    'My details are wrong. What do I do?',
    'Your details come from university records. Use Contact us on this page and tell us what is wrong; the administrator will correct it.',
  ],
];

const LECTURE_WEEK_MS = 7 * 86_400_000;

/** The current term's key dates (from GET /public/key-dates) as tiles, highlighting the next one. */
export function keyDateTiles(term, today = new Date()) {
  if (!term) return [];
  const day = (value) => {
    const d = new Date(value);
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const start = day(today);
  const diff = (value) => Math.round((day(value) - start) / 86_400_000);
  // Week 1 is lectures only; tutorials and labs start a week later
  const tutorialsStart = new Date(new Date(term.teachingStartDate).getTime() + LECTURE_WEEK_MS);
  const items = [
    // The term and its lectures usually start on the same day: show that day once
    ...(diff(term.startDate) === diff(term.teachingStartDate)
      ? []
      : [['Term starts', term.startDate]]),
    ['Lectures start', term.teachingStartDate],
    ['Tutorials start', tutorialsStart],
    ['Advising deadline', term.advisingDeadline],
    ['Swap deadline', term.swapDeadline],
    ['Classes end', term.teachingEndDate],
  ].sort((a, b) => new Date(a[1]) - new Date(b[1]));
  let highlighted = false;
  return items.map(([label, value]) => {
    const days = diff(value);
    const past = days < 0;
    const highlight = !past && !highlighted;
    if (highlight) highlighted = true;
    const when = past ? 'Done' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
    // The app's date format without the year ("19 Sep", "3 Dec"), the same on every page
    const date = formatDate(value).replace(/ \d{4}$/, '');
    return { label, date, when, past, highlight };
  });
}
