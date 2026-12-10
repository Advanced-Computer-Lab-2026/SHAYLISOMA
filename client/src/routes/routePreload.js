import http from '../api/http';

const ROUTE_LOADERS = {
  '/': () => import('../features/home/pages/HomePage'),
  '/advisor-workload': () => import('../features/advisorWorkload/pages/AdvisorWorkloadPage'),
  '/advisor-workload/insights': () =>
    import('../features/advisorWorkload/pages/DelegatorInsightsPage'),
  '/delegated-work': () => import('../features/advisorWorkload/pages/DelegatedWorkPage'),

  '/notifications': () => import('../features/notifications/pages/NotificationsPage'),
  '/profile': () => import('../features/profile/pages/ProfilePage'),
  '/students': () => import('../features/students/pages/StudentsPage'),
  '/advisors': () => import('../features/advisors/pages/AdvisorsPage'),
  '/users': () => import('../features/users/pages/UsersPage'),
  '/academic-terms': () => import('../features/academicTerms/pages/AcademicTermsPage'),
  '/courses': () => import('../features/courses/pages/CourseCatalogPage'),
  '/course-offerings': () => import('../features/offerings/pages/OfferingsPage'),
  '/course-offering-duplication': () =>
    import('../features/offeringDuplication/pages/OfferingDuplicationPage.jsx'),
  '/schedule-templates': () => import('../features/scheduleTemplates/pages/ScheduleTemplatesPage'),
  '/student-schedules': () => import('../features/schedules/pages/StudentSchedulesPage'),
  '/my-schedule': () => import('../features/schedules/pages/SchedulePage'),
  '/schedule-history': () => import('../features/scheduleHistory/pages/ScheduleHistoryPage.jsx'),
  '/pending-work': () => import('../features/workflowDashboard/pages/WorkflowDashboardPage.jsx'),
  '/advising-students': () => import('../features/advisorStudents/pages/AdvisorStudentsPage'),
  '/advising-slot-change-requests': () =>
    import('../features/slotChangeRequests/pages/StaffSlotChangeRequestsPage'),
  '/slot-change-requests': () =>
    import('../features/slotChangeRequests/pages/SlotChangeRequestsPage'),
  '/registered-courses': () => import('../features/registration/pages/RegisteredCoursesPage'),
  '/eligible-swap-groups': () => import('../features/registration/pages/EligibleSwapGroupsPage'),
  '/swaps': () => import('../features/swaps/pages/SwapRequestPage.jsx'),
  '/transcript': () => import('../features/transcript/pages/TranscriptPage'),
  '/preferences': () => import('../features/preferences/pages/SchedulingPreferencesPage.jsx'),
  '/wallet': () => import('../features/wallet/pages/WalletPage'),
  '/inbox': () => import('../features/advisorEmails/pages/AdvisorInboxPage'),
  '/graduation-plans': () => import('../features/graduationPlans/pages/GraduationPlansPage'),
  '/my-graduation-plans': () => import('../features/graduationPlans/pages/MyGraduationPlansPage'),
  '/exit-exams': () => import('../features/graduationPlans/pages/ExitExamsPage'),
  '/my-exit-exams': () => import('../features/graduationPlans/pages/MyExitExamsPage'),
  '/extra-hours-requests': () => import('../features/extraHours/pages/ExtraHoursRequestsPage.jsx'),
  '/extra-hours-requests/new': () =>
    import('../features/extraHours/pages/CreateExtraHoursRequestPage.jsx'),
  '/approved-extra-hours': () =>
    import('../features/extraHoursReview/pages/ApprovedExtraHoursPage.jsx'),
  '/extra-hours-history': () => import('../features/extraHoursHistory/pages/ExtraHoursHistoryPage'),
  '/my-financial-history': () =>
    import('../features/financialRecords/pages/MyFinancialHistoryPage'),
  '/extra-hours-financial-records': () =>
    import('../features/financialRecords/pages/FinancialRecordsPage'),
  '/mandatory-course-removal-requests': () =>
    import('../features/mandatoryRemoval/pages/MandatoryRemovalRequestsPage.jsx'),
};

const DATA_PREFETCHERS = {
  '/': () => http.get('/home'),
  '/notifications': () =>
    http.get('/notifications', { params: { status: 'all', page: 1, limit: 10 } }),
  '/students': () => http.get('/students', { params: { page: 1, limit: 20 } }),
  '/my-schedule': () => http.get('/schedules/my'),
  '/wallet': () => http.get('/wallet'),
  '/profile': () => http.get('/users/me'),
  '/inbox': () => http.get('/advisor-emails', { params: { page: 1, limit: 20 } }),
};

const preloadedChunks = new Set();
const idlePriority = [
  '/advisor-workload',
  '/delegated-work',
  '/graduation-plans',
  '/advising-students',
];

export function preloadRoute(path, { withData = false } = {}) {
  const loader = ROUTE_LOADERS[path];
  if (loader && !preloadedChunks.has(path)) {
    preloadedChunks.add(path);
    loader().catch(() => {
      preloadedChunks.delete(path);
    });
  }
  if (withData && DATA_PREFETCHERS[path]) {
    DATA_PREFETCHERS[path]().catch(() => {});
  }
}

export function preloadRoleChunks(paths = []) {
  const queue = idlePriority
    .filter((path) => paths.includes(path) && !preloadedChunks.has(path))
    .slice(0, 2);
  if (!queue.length) return undefined;

  let cancelled = false;
  let timerId = 0;
  let idleId = 0;
  let index = 0;

  const scheduleNext = () => {
    if (cancelled || index >= queue.length) return;
    const nextPath = queue[index++];
    const run = () => {
      if (cancelled || document.hidden) return;
      preloadRoute(nextPath);
      if (index < queue.length) {
        timerId = window.setTimeout(scheduleNext, 70);
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(run);
    } else {
      timerId = window.setTimeout(run, 70);
    }
  };

  timerId = window.setTimeout(scheduleNext, 900);

  return () => {
    cancelled = true;
    window.clearTimeout(timerId);
    if (idleId && typeof window.cancelIdleCallback === 'function') {
      window.cancelIdleCallback(idleId);
    }
  };
}
