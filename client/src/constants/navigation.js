// Sidebar items per role. Owned by the Scrum Master: add ONE line for your page, don't reorder.
// Icons: @mui/icons-material "Rounded" variants only, imported by path (faster dev server).
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import InsightsRounded from '@mui/icons-material/InsightsRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import PaletteRounded from '@mui/icons-material/PaletteRounded';
import ManageAccountsRounded from '@mui/icons-material/ManageAccountsRounded';
import SupervisorAccountRounded from '@mui/icons-material/SupervisorAccountRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import ViewModuleRounded from '@mui/icons-material/ViewModuleRounded';
import CalendarViewWeekRounded from '@mui/icons-material/CalendarViewWeekRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { ROLES, STUDENT_TYPES } from './enums';
import HistoryEduRounded from '@mui/icons-material/HistoryEduRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import AssignmentLateRounded from '@mui/icons-material/AssignmentLateRounded';
import TutoringBookIcon from '../features/peerBridge/components/TutoringBookIcon';

/**
 * { label, path, icon, studentTypes? }
 * `studentTypes` limits a STUDENT item to NORMAL and/or ADVISING students.
 * `advisingMember` hides an ADVISOR item from advisors removed from the advising system (REQ-12).
 */
export const NAVIGATION = {
  [ROLES.ADMIN]: [
    { label: 'Demand Analytics', path: '/demand-analytics', icon: InsightsRounded },
    { label: 'Home', path: '/', icon: HomeRounded },
    {
      label: 'Financial records',
      path: '/extra-hours-financial-records',
      icon: AccountBalanceWalletRounded,
    }, // REQ-98
    { label: 'Users', path: '/users', icon: ManageAccountsRounded }, // Person 4 — REQ-10
    { label: 'Students', path: '/students', icon: GroupsRounded }, // REQ-6, REQ-14
    { label: 'Academic terms', path: '/academic-terms', icon: EventRounded }, // Person 5 — REQ-16
    { label: 'Course catalogue', path: '/courses', icon: MenuBookRounded }, // Person 5 — REQ-19
    { label: 'Course offerings', path: '/course-offerings', icon: ViewModuleRounded }, // Person 6
    { label: 'Student schedules', path: '/student-schedules', icon: CalendarViewWeekRounded }, // REQ-31
    { label: 'Schedule history', path: '/schedule-history', icon: HistoryEduRounded }, // REQ-123–126
    { label: 'Tutoring reports', path: '/tutoring-reports', icon: MenuBookRounded }, // REQ-26
  ],
  [ROLES.COORDINATOR]: [
    { label: 'Demand Analytics', path: '/demand-analytics', icon: InsightsRounded },
    { label: 'Extra-hours history', path: '/extra-hours-history', icon: HistoryEduRounded }, // REQ-95
    { label: 'Exit-exam decisions', path: '/exit-exams', icon: SchoolRounded }, // REQ-109
    { label: 'Graduation plans', path: '/graduation-plans', icon: SchoolRounded }, // REQ-110–113
    { label: 'Home', path: '/', icon: HomeRounded },
    {
      label: 'Financial records',
      path: '/extra-hours-financial-records',
      icon: AccountBalanceWalletRounded,
    }, // REQ-98
    { label: 'Extra-hours requests', path: '/extra-hours-requests', icon: PendingActionsRounded }, // P6 — REQ-84–85
    { label: 'Students', path: '/students', icon: GroupsRounded }, // REQ-6, REQ-14
    { label: 'Advisors', path: '/advisors', icon: SupervisorAccountRounded }, // Person 4 — REQ-11
    { label: 'Advisor Workload', path: '/advisor-workload', icon: SupervisorAccountRounded },
    { label: 'Schedule groups', path: '/schedule-templates', icon: CalendarViewWeekRounded }, // Person 7 — REQ-28–30
    { label: 'Student schedules', path: '/student-schedules', icon: CalendarViewWeekRounded }, // REQ-31
    { label: 'Tutoring Management', path: '/tutoring-management', icon: TutoringBookIcon }, // REQ-17, REQ-26
    { label: 'Pending work', path: '/pending-work', icon: PendingActionsRounded }, // REQ-122
    {
      label: 'Removal requests',
      path: '/mandatory-course-removal-requests',
      icon: AssignmentLateRounded,
    }, // REQ-65
    { label: 'Schedule history', path: '/schedule-history', icon: HistoryEduRounded }, // REQ-123–126
    {
      label: 'Slot-change requests',
      path: '/advising-slot-change-requests',
      icon: CalendarViewWeekRounded,
    }, // P3 — REQ-43
  ],
  [ROLES.ADVISOR]: [
    { label: 'Tutoring', path: '/tutoring', icon: MenuBookRounded, advisingMember: true },
    { label: 'Extra-hours history', path: '/extra-hours-history', icon: HistoryEduRounded }, // REQ-95/96
    {
      label: 'Graduation plans',
      path: '/graduation-plans',
      icon: SchoolRounded,
      advisingMember: true,
    }, // REQ-103–108
    { label: 'Home', path: '/', icon: HomeRounded },
    {
      label: 'Request extra hours',
      path: '/extra-hours-requests/new',
      icon: PendingActionsRounded,
      advisingMember: true,
    }, // P6 — REQ-83
    {
      label: 'Delegated Work',
      path: '/delegated-work',
      icon: PendingActionsRounded,
      advisingMember: true,
    },
    {
      label: 'My availability',
      path: '/my-availability',
      icon: EventRounded,
      advisingMember: true,
    },
    { label: 'Inbox', path: '/inbox', icon: MailOutlineRounded }, // REQ-13
    {
      label: 'Student schedules',
      path: '/student-schedules',
      icon: CalendarViewWeekRounded,
      advisingMember: true,
    }, // REQ-31
    {
      label: 'Advising students',
      path: '/advising-students',
      icon: SchoolRounded,
      advisingMember: true,
    }, // Person 9 — REQ-50–53
    {
      label: 'Slot-change requests',
      path: '/advising-slot-change-requests',
      icon: CalendarViewWeekRounded,
      advisingMember: true,
    }, // P3 — REQ-43
  ],
  [ROLES.STUDENT]: [
    {
      label: 'Extra-hours history',
      path: '/extra-hours-history',
      icon: HistoryEduRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-95
    {
      label: 'My graduation plans',
      path: '/my-graduation-plans',
      icon: SchoolRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-114
    {
      label: 'My exit-exam requests',
      path: '/my-exit-exams',
      icon: SchoolRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-115
    { label: 'Home', path: '/', icon: HomeRounded },
    {
      label: 'Financial history',
      path: '/my-financial-history',
      icon: AccountBalanceWalletRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-97
    {
      label: 'Tutoring',
      path: '/find-a-tutor',
      icon: MenuBookRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-19/20/21/22/23/24
    {
      label: 'Approved extra hours',
      path: '/approved-extra-hours',
      icon: PendingActionsRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // REQ-88
    {
      label: 'Eligible tutorials',
      path: '/eligible-swap-groups',
      icon: CalendarViewWeekRounded,
      studentTypes: [STUDENT_TYPES.NORMAL],
    }, // REQ-34
    {
      label: 'Tutoring Hub',
      path: '/tutoring-hub',
      icon: MenuBookRounded,
      studentTypes: [STUDENT_TYPES.NORMAL],
    }, // REQ-17, REQ-18
    {
      label: 'Schedule swaps',
      path: '/swaps',
      icon: CalendarViewWeekRounded,
      studentTypes: [STUDENT_TYPES.NORMAL],
    }, // REQ-35–39
    {
      label: 'Registered courses',
      path: '/registered-courses',
      icon: MenuBookRounded,
      studentTypes: [STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING],
    }, // REQ-32
    { label: 'My schedule', path: '/my-schedule', icon: CalendarViewWeekRounded }, // Person 7 — REQ-31
    {
      label: 'Slot-change requests',
      path: '/slot-change-requests',
      icon: CalendarViewWeekRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // P3 — REQ-40, REQ-41
    {
      label: 'Transcript',
      path: '/transcript',
      icon: HistoryEduRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // Person 10
    {
      label: 'Scheduling Preferences',
      path: '/preferences',
      icon: CalendarViewWeekRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // Person 10 — REQ-57
    {
      label: 'Wallet',
      path: '/wallet',
      icon: AccountBalanceWalletRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // Person 2 — Req 89
  ],
};

// Every role: REQ-5 notifications (the rail shows the live unread count on it)
const COMMON_ITEMS = [
  {
    label: 'Notifications',
    path: '/notifications',
    icon: NotificationsNoneRounded,
    badge: 'unread',
  },
];

// Dev-only living style guide (never shown in a production build)
const DEV_ITEMS = import.meta.env.DEV
  ? [{ label: 'Design system', path: '/design-system', icon: PaletteRounded, dev: true }]
  : [];

// The order the rail shows each role's pages in: Home first, then the daily work, then records.
// The registry above stays "add one line, don't reorder"; a page missing here keeps its place
// after the listed ones.
const RAIL_ORDER = {
  [ROLES.STUDENT]: [
    '/',
    '/registered-courses',
    '/my-schedule',
    '/eligible-swap-groups',
    '/swaps',
    '/slot-change-requests',
    '/transcript',
    '/preferences',
    '/approved-extra-hours',
    '/wallet',
    '/my-financial-history',
    '/my-graduation-plans',
    '/my-exit-exams',
    '/extra-hours-history',
  ],
  [ROLES.ADVISOR]: [
    '/',
    '/advising-students',
    '/my-availability',
    '/delegated-work',
    '/student-schedules',
    '/advising-slot-change-requests',
    '/extra-hours-requests/new',
    '/graduation-plans',
    '/extra-hours-history',
    '/inbox',
  ],
  [ROLES.COORDINATOR]: [
    '/',
    '/demand-analytics',
    '/pending-work',
    '/students',
    '/advisors',
    '/advisor-workload',
    '/schedule-templates',
    '/student-schedules',
    '/advising-slot-change-requests',
    '/extra-hours-requests',
    '/graduation-plans',
    '/exit-exams',
    '/schedule-history',
    '/extra-hours-history',
    '/extra-hours-financial-records',
  ],
  [ROLES.ADMIN]: [
    '/',
    '/demand-analytics',
    '/users',
    '/students',
    '/academic-terms',
    '/courses',
    '/course-offerings',
    '/student-schedules',
    '/schedule-history',
    '/extra-hours-financial-records',
  ],
};
// Related pages sit together in the rail under one heading. A page not listed in any group
// (Home, Notifications, a page added later) stays on its own row.
const RAIL_GROUPS = {
  [ROLES.STUDENT]: [
    [
      'Schedule',
      [
        '/my-schedule',
        '/registered-courses',
        '/eligible-swap-groups',
        '/swaps',
        '/slot-change-requests',
        '/preferences',
      ],
    ],
    ['Academics', ['/transcript', '/my-graduation-plans', '/my-exit-exams']],
    [
      'Extra hours and payments',
      ['/approved-extra-hours', '/wallet', '/my-financial-history', '/extra-hours-history'],
    ],
  ],
  [ROLES.ADVISOR]: [
    [
      'Students',
      ['/advising-students', '/my-availability', '/student-schedules', '/graduation-plans'],
    ],
    [
      'Requests',
      ['/advising-slot-change-requests', '/extra-hours-requests/new', '/extra-hours-history'],
    ],
  ],
  [ROLES.COORDINATOR]: [
    ['People', ['/students', '/advisors', '/advisor-workload']],
    ['Schedules', ['/schedule-templates', '/student-schedules', '/schedule-history']],
    [
      'Requests',
      [
        '/advising-slot-change-requests',
        '/extra-hours-requests',
        '/graduation-plans',
        '/exit-exams',
      ],
    ],
    ['Finance', ['/extra-hours-history', '/extra-hours-financial-records']],
  ],
  [ROLES.ADMIN]: [
    ['People', ['/users', '/students']],
    ['Catalogue', ['/academic-terms', '/courses', '/course-offerings']],
    ['Schedules', ['/student-schedules', '/schedule-history']],
  ],
};

/**
 * The rail in sections: [{ label, items }] in display order. A section with `label: null` is a
 * single page on its own row. A group left with one visible page (role or student type hides
 * the rest) is shown as that page alone, without a heading.
 */
export function getNavigationSections(user) {
  const items = getNavigation(user);
  const groups = RAIL_GROUPS[user?.role] ?? [];
  const groupOf = (path) => groups.find(([, paths]) => paths.includes(path))?.[0] ?? null;
  const sections = [];
  for (const item of items) {
    const label = groupOf(item.path);
    const open = label && sections.find((section) => section.label === label);
    if (open) open.items.push(item);
    else sections.push({ label, items: [item] });
  }
  return sections.map((section) =>
    section.items.length === 1 ? { label: null, items: section.items } : section,
  );
}

const railRank = (role, path) => {
  const index = (RAIL_ORDER[role] ?? []).indexOf(path);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
};

export function getNavigation(user) {
  if (!user) return [];
  const items = NAVIGATION[user.role] ?? [];
  const studentType = user.studentProfile?.studentType;
  const isAdvisingMember = isInAdvisingSystem(user);
  return [
    ...items
      .filter(
        (item) =>
          (!item.studentTypes || item.studentTypes.includes(studentType)) &&
          (!item.advisingMember || isAdvisingMember),
      )
      // Array.sort is stable, so unlisted pages keep their registry order
      .sort((a, b) => railRank(user.role, a.path) - railRank(user.role, b.path)),
    ...COMMON_ITEMS,
    ...DEV_ITEMS,
  ];
}

/** REQ-11/12: false only for an Advisor who was removed from the advising system. */
export function isInAdvisingSystem(user) {
  return user?.role !== ROLES.ADVISOR || user.advisorProfile?.isInAdvisingSystem === true;
}
