import { NAVIGATION } from '../../constants/navigation';

// Pages a notification can point at that aren't sidebar items
const EXTRA_PAGES = { '/profile': 'My profile', '/notifications': 'Notifications' };
const DETAIL_PAGES = {
  '/advising-students/': 'Student details',
  '/students/': 'Student details',
  '/extra-hours-financial-records/': 'Financial record details',
  '/extra-hours-review/': 'Extra-hours request review',
  '/approved-extra-hours/': 'Approved extra-hours request',
  '/extra-hours-history/': 'Extra-hours request history',
  '/my-graduation-plans/': 'My graduation plan',
  '/my-exit-exams/': 'My exit-exam request',
};

/** "Go to Wallet": the page a notification link opens, named like the sidebar names it. */
export function linkLabel(link) {
  const [path, query = ''] = link.split('?');
  if (path === '/swaps' && new URLSearchParams(query).has('proposal'))
    return 'Double Switch proposal';
  if (EXTRA_PAGES[path]) return EXTRA_PAGES[path];
  // "/students?selected=<id>" opens one student's panel
  if (new URLSearchParams(query).has('selected')) return 'Student details';
  const item = Object.values(NAVIGATION)
    .flat()
    .find((entry) => entry.path === path);
  if (item) return item.label;
  const detail = Object.keys(DETAIL_PAGES).find((prefix) => path.startsWith(prefix));
  return detail ? DETAIL_PAGES[detail] : 'Open page';
}
