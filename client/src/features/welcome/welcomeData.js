// Copy and demo data for the public Welcome page (Claude Design handoff "Advisa Welcome v7").
// The people, courses and numbers in the mock screens are illustrations, not real user data.
// The key dates are real: they come from the current academic term (GET /public/key-dates).
import { formatDate } from '../../utils/format';

export const SUPPORT_EMAIL = 'advisa.acl@gmail.com';
export const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
export const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45'];

// Set to a video file to play the product tour in the campus section
export const TOUR_VIDEO_URL = '';

// Stroke icons (24×24 paths) used across the mock screens
export const ICON = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  swap: 'M7 7h12l-3-3M17 17H5l3 3',
  wallet: 'M3 7a2 2 0 0 1 2-2h13v4M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2M16 14.5h.01',
  bell: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a2 2 0 0 0 3.4 0',
  user: 'M20 21v-1a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  chat: 'M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  office: 'M3 21V8l9-5 9 5v13M9 21v-6h6v6',
  warn: 'M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0',
  bars: 'M4 19V9M10 19V5M16 19v-7M22 19H2',
  team: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 19v-1a4 4 0 0 0-3-3.9',
  keys: 'M3 6h18v12H3zM7 10h.01M11 10h.01M15 10h.01M7 14h10',
  gear: 'M12 3v3M12 18v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M3 12h3M18 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  screen: 'M3 5h18v11H3zM8 21h8M12 16v5',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3M5 11a7 7 0 0 0 14 0',
  pause: 'M9 6v12M15 6v12',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
};

// Status chips in the mock screens: [background, text]
export const TONE = {
  gray: ['rgba(17,17,17,.07)', '#4B4B4B'],
  blue: ['rgba(226,0,26,.12)', '#B8001A'],
  amber: ['rgba(255,194,14,.18)', '#7A5300'],
  green: ['rgba(31,191,117,.14)', '#137A4B'],
};

// Mini timetable in the step preview: [course, kind, day column, row]
export const PREVIEW_BLOCKS = [
  ['CSEN 501', 'Lec', 0, 0],
  ['DMET 502', 'Lec', 1, 1],
  ['MATH 501', 'Tut', 2, 0],
  ['CSEN 501', 'Tut', 3, 2],
  ['DMET 502', 'Lab', 4, 1],
  ['HUMA 101', 'Lec', 5, 3],
];

// How it works, per student type. tone: TONE key · grid: how many preview blocks ·
// rows: [label, meta, dot] · actions: [label, primary]
export const FLOW = {
  advising: [
    {
      title: 'Your advisor drafts it',
      body: 'Your advisor builds a schedule from your transcript, standing and the courses you still need.',
      pv: { eyebrow: 'Winter 2026 · Schedule', title: 'Being drafted', chip: 'Draft', tone: 'gray', grid: 3, rows: [['Advisor', 'Dr. Nada Hamed', '#A6A6A6']], actions: [] },
    },
    {
      title: 'You review it',
      body: 'You get a notification when it is ready. Accept it, or request a change with a short note.',
      pv: { eyebrow: 'Winter 2026 · Schedule', title: 'Ready for review', chip: 'Ready for Student Review', tone: 'blue', grid: 6, rows: [['Shared by your advisor', '1h', '#E2001A']], actions: [['Accept', true], ['Request change', false]] },
    },
    {
      title: 'The coordinator approves',
      body: 'Once you accept, the coordinator checks it. If something needs fixing it goes back to your advisor, not to you.',
      pv: { eyebrow: 'Winter 2026 · Schedule', title: 'Waiting for approval', chip: 'Pending Approval', tone: 'amber', grid: 6, rows: [['You accepted', '02 Oct', '#1FBF75'], ['With coordinator', 'now', '#FFC20E']], actions: [] },
    },
    {
      title: 'Pay and you are done',
      body: 'If you take extra credit hours, choose how to pay. Refunds land in your Advisa wallet.',
      pv: { eyebrow: 'Winter 2026 · Schedule', title: 'Confirmed', chip: 'Processed', tone: 'green', grid: 6, solid: true, rows: [['3 extra hours paid', 'EGP 2,250', '#1FBF75'], ['Wallet balance', 'EGP 4,250', '#E2001A']], actions: [['View my week', true]] },
    },
  ],
  normal: [
    {
      title: 'Your schedule is assigned',
      body: 'Your group schedule appears automatically at the start of the semester. There is nothing to request.',
      pv: { eyebrow: 'Winter 2026 · Schedule', title: 'Assigned', chip: 'Schedule Assigned', tone: 'green', grid: 6, rows: [['Group', 'CS · Sem 3 · T07', '#1FBF75']], actions: [['View my week', true]] },
    },
    {
      title: 'Check your week',
      body: 'See every lecture, tutorial and lab from Saturday to Thursday, plus what is next.',
      pv: { eyebrow: 'This week', title: 'Next: Sat 08:15', chip: 'CSEN 501 Lecture', tone: 'blue', grid: 6, rows: [['5 courses', '18 hours', '#E2001A']], actions: [] },
    },
    {
      title: 'Swap your tutorial',
      body: 'During the swap window, pick another tutorial with exactly your courses. When a student in it wants yours, you trade whole tutorial schedules.',
      pv: { eyebrow: 'Swap window · G2 T3 → G4 T1', title: 'Looking for a match', chip: 'Swap Request Open', tone: 'amber', grid: 6, rows: [["Group 4 · Tutorial 1's whole week", 'same 6 courses', '#FFC20E']], actions: [['Withdraw', false]] },
    },
    {
      title: 'Stay updated',
      body: 'Swap matches, changes and deadlines arrive as notifications, so you never have to keep checking.',
      pv: { eyebrow: 'Notifications', title: '2 unread', chip: 'Swap Completed', tone: 'green', grid: 0, rows: [['Your swap was matched', '25m', '#E2001A'], ['Swap window closes Thursday', '1d', '#E2001A'], ['Schedule assigned', '20 Sep', 'transparent']], actions: [['Open notifications', true]] },
    },
  ],
};

export const QUIZ = [
  { key: 'q1', text: 'Do you have an assigned academic advisor?' },
  { key: 'q2', text: 'Are you currently on academic probation?' },
];

// The scroll-lit statement; KEY words light up red
export const STATEMENT =
  'Advisa connects you, your advisor and the coordinator. Your advisor builds the schedule, you review it, the coordinator approves it, and you always know what happens next.';
export const STATEMENT_KEY = new Set(['you,', 'advisor', 'coordinator.', 'schedule,', 'review', 'approves', 'next.']);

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

/**
 * The current term's key dates (from GET /public/key-dates) as tiles, highlighting the next one.
 * Each tile: { label, date, value, days, when, past, highlight }.
 */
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
  const tutorialsStart =
    term.tutorialsStartDate ?? new Date(new Date(term.teachingStartDate).getTime() + LECTURE_WEEK_MS);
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
  ]
    .filter(([, value]) => value)
    .sort((a, b) => new Date(a[1]) - new Date(b[1]));
  let highlighted = false;
  return items.map(([label, value]) => {
    const days = diff(value);
    const past = days < 0;
    const highlight = !past && !highlighted;
    if (highlight) highlighted = true;
    const when = past ? 'Done' : days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`;
    // The app's date format without the year ("19 Sep", "3 Dec"), the same on every page
    const date = formatDate(value).replace(/ \d{4}$/, '');
    return { label, date, value, days, when, past, highlight };
  });
}
