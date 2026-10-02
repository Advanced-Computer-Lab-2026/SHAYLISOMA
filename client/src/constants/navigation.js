// Sidebar items per role. Owned by the Scrum Master: add ONE line for your page, don't reorder.
// Icons: @mui/icons-material "Rounded" variants only, imported by path (faster dev server).
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import EventRounded from '@mui/icons-material/EventRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import PaletteRounded from '@mui/icons-material/PaletteRounded';
import { ROLES, STUDENT_TYPES } from './enums';

/**
 * { label, path, icon, studentTypes? }
 * `studentTypes` limits a STUDENT item to NORMAL and/or ADVISING students.
 */
export const NAVIGATION = {
  [ROLES.ADMIN]: [
    { label: 'Home', path: '/', icon: HomeRounded },
    // { label: 'Students', path: '/students', icon: GroupsRounded },            // Person 3
    { label: 'Academic terms', path: '/academic-terms', icon: EventRounded }, // Person 5 — REQ-16
    { label: 'Course catalogue', path: '/courses', icon: MenuBookRounded }, // Person 5 — REQ-19
    // { label: 'Course offerings', path: '/course-offerings', icon: ViewModuleRounded }, // Person 6
  ],
  [ROLES.COORDINATOR]: [
    { label: 'Home', path: '/', icon: HomeRounded },
    // { label: 'Students', path: '/students', icon: GroupsRounded },            // Person 3
    // { label: 'Advisors', path: '/advisors', icon: SupervisorAccountRounded }, // Person 4
    // { label: 'Schedule groups', path: '/schedule-templates', icon: CalendarViewWeekRounded }, // Person 7
  ],
  [ROLES.ADVISOR]: [
    { label: 'Home', path: '/', icon: HomeRounded },
    // { label: 'Advising students', path: '/advising-students', icon: SchoolRounded }, // Person 9
  ],
  [ROLES.STUDENT]: [
    { label: 'Home', path: '/', icon: HomeRounded },
    // { label: 'My schedule', path: '/my-schedule', icon: CalendarMonthRounded },        // Person 7
    // { label: 'Transcript', path: '/transcript', icon: HistoryEduRounded, studentTypes: [STUDENT_TYPES.ADVISING] }, // Person 10
    {
      label: 'Wallet',
      path: '/wallet',
      icon: AccountBalanceWalletRounded,
      studentTypes: [STUDENT_TYPES.ADVISING],
    }, // Person 2 — Req 89
  ],
};

// Dev-only living style guide (never shown in a production build)
const DEV_ITEMS = import.meta.env.DEV
  ? [{ label: 'Design system', path: '/design-system', icon: PaletteRounded, dev: true }]
  : [];

export function getNavigation(user) {
  if (!user) return [];
  const items = NAVIGATION[user.role] ?? [];
  const studentType = user.studentProfile?.studentType;
  return [
    ...items.filter((item) => !item.studentTypes || item.studentTypes.includes(studentType)),
    ...DEV_ITEMS,
  ];
}
