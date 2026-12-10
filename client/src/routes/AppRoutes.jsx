// Page registry. Owned by the Scrum Master: add your routes in your slice's block, don't reorder.
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ExtraHoursHistoryRoute from '../features/extraHoursHistory/ExtraHoursHistoryRoute';
import FullPageLoader from '../components/common/FullPageLoader';
import AppShell from '../components/layout/AppShell';
import LoginPage from '../features/auth/pages/LoginPage';
import { ROLES, STUDENT_TYPES } from '../constants/enums';
import ProtectedRoute from './ProtectedRoute';
import WelcomeAtRoot from './WelcomeAtRoot';
import GraduationPlanBoundary from '../features/graduationPlans/components/GraduationPlanBoundary';
import AdvisingMemberRoute from '../features/advisorStudents/components/AdvisingMemberRoute';

const ForgotPasswordPage = lazy(() => import('../features/auth/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../features/auth/pages/ResetPasswordPage'));
const HomePage = lazy(() => import('../features/home/pages/HomePage'));
const DemandAnalyticsPage = lazy(
  () => import('../features/demandAnalytics/pages/DemandAnalyticsPage'),
);
const OfferingsPage = lazy(() => import('../features/offerings/pages/OfferingsPage'));
const OfferingDetailsPage = lazy(() => import('../features/offerings/pages/OfferingDetailsPage'));
const AcademicTermsPage = lazy(() => import('../features/academicTerms/pages/AcademicTermsPage'));
const CreateCoursePage = lazy(() => import('../features/courses/pages/CreateCoursePage'));
const CourseCatalogPage = lazy(() => import('../features/courses/pages/CourseCatalogPage'));
const CourseDetailsPage = lazy(() => import('../features/courses/pages/CourseDetailsPage'));
const EditCoursePage = lazy(() => import('../features/courses/pages/EditCoursePage'));
const NotificationsPage = lazy(() => import('../features/notifications/pages/NotificationsPage'));
const ProfilePage = lazy(() => import('../features/profile/pages/ProfilePage'));
const StudentsPage = lazy(() => import('../features/students/pages/StudentsPage'));
const StudentDetailsPage = lazy(() => import('../features/students/pages/StudentDetailsPage'));
const NotFoundPage = lazy(() => import('../features/system/pages/NotFoundPage'));
const WalletPage = lazy(() => import('../features/wallet/pages/WalletPage'));
const MyFinancialHistoryPage = lazy(
  () => import('../features/financialRecords/pages/MyFinancialHistoryPage'),
);
const FinancialRecordsPage = lazy(
  () => import('../features/financialRecords/pages/FinancialRecordsPage'),
);
const FinancialRecordDetailsPage = lazy(
  () => import('../features/financialRecords/pages/FinancialRecordDetailsPage'),
);
const UsersPage = lazy(() => import('../features/users/pages/UsersPage'));
const UserDetailsPage = lazy(() => import('../features/users/pages/UserDetailsPage'));
const AdvisorsPage = lazy(() => import('../features/advisors/pages/AdvisorsPage'));
const DelegatorInsightsPage = lazy(
  () => import('../features/advisorWorkload/pages/DelegatorInsightsPage'),
);
const AdvisorWorkloadPage = lazy(
  () => import('../features/advisorWorkload/pages/AdvisorWorkloadPage'),
);
const GraduationPlansPage = lazy(
  () => import('../features/graduationPlans/pages/GraduationPlansPage'),
);
const GraduationPlanPage = lazy(
  () => import('../features/graduationPlans/pages/GraduationPlanPage'),
);
const MyGraduationPlansPage = lazy(
  () => import('../features/graduationPlans/pages/MyGraduationPlansPage'),
);
const MyExitExamsPage = lazy(() => import('../features/graduationPlans/pages/MyExitExamsPage'));
const ExitExamsPage = lazy(() => import('../features/graduationPlans/pages/ExitExamsPage'));
const DelegatedWorkPage = lazy(() => import('../features/advisorWorkload/pages/DelegatedWorkPage'));
const AdvisorAvailabilityPage = lazy(
  () => import('../features/advisorWorkload/pages/AdvisorAvailabilityPage'),
);
const AdvisorInboxPage = lazy(() => import('../features/advisorEmails/pages/AdvisorInboxPage'));
const AdvisorEmailDetailsPage = lazy(
  () => import('../features/advisorEmails/pages/AdvisorEmailDetailsPage'),
);
const ScheduleTemplatesPage = lazy(
  () => import('../features/scheduleTemplates/pages/ScheduleTemplatesPage'),
);
const SchedulePage = lazy(() => import('../features/schedules/pages/SchedulePage'));
const AdvisingSchedulePage = lazy(() => import('../features/schedules/pages/AdvisingSchedulePage'));
const StudentSchedulesPage = lazy(() => import('../features/schedules/pages/StudentSchedulesPage'));
const RegisteredCoursesPage = lazy(
  () => import('../features/registration/pages/RegisteredCoursesPage'),
);
const RegisteredCourseDetailsPage = lazy(
  () => import('../features/registration/pages/RegisteredCourseDetailsPage'),
);
const EligibleSwapGroupsPage = lazy(
  () => import('../features/registration/pages/EligibleSwapGroupsPage'),
);
const TutoringManagementPage = lazy(
  () => import('../features/peerBridge/pages/TutoringManagementPage'),
);
const TutoringReportsRoute = lazy(() => import('../features/peerBridge/TutoringReportsRoute'));
const TutoringHubPage = lazy(() => import('../features/peerBridge/pages/TutoringHubPage'));
const FindTutorPage = lazy(() => import('../features/peerBridge/pages/FindTutorPage'));
const AdvisorTutoringPage = lazy(() => import('../features/peerBridge/pages/AdvisorTutoringPage'));
const MyContributionsPage = lazy(() => import('../features/peerBridge/pages/MyContributionsPage'));
const ProcessedSchedulePage = lazy(
  () => import('../features/registration/pages/ProcessedSchedulePage'),
);
const AdvisorStudentsPage = lazy(
  () => import('../features/advisorStudents/pages/AdvisorStudentsPage'),
);
const AdvisorStudentDetailsPage = lazy(
  () => import('../features/advisorStudents/pages/AdvisorStudentDetailsPage'),
);
const TranscriptPage = lazy(() => import('../features/transcript/pages/TranscriptPage'));
const StudentTranscriptPage = lazy(
  () => import('../features/transcript/pages/StudentTranscriptPage'),
);
const SchedulingPreferencesPage = lazy(
  () => import('../features/preferences/pages/SchedulingPreferencesPage.jsx'),
);
const OfferingDuplicationPage = lazy(
  () => import('../features/offeringDuplication/pages/OfferingDuplicationPage.jsx'),
);
const WorkflowDashboardPage = lazy(
  () => import('../features/workflowDashboard/pages/WorkflowDashboardPage.jsx'),
);
const ScheduleHistoryPage = lazy(
  () => import('../features/scheduleHistory/pages/ScheduleHistoryPage.jsx'),
);
const SwapRequestPage = lazy(() => import('../features/swaps/pages/SwapRequestPage.jsx'));
const CreateExtraHoursRequestPage = lazy(
  () => import('../features/extraHours/pages/CreateExtraHoursRequestPage.jsx'),
);
const ExtraHoursRequestsPage = lazy(
  () => import('../features/extraHours/pages/ExtraHoursRequestsPage.jsx'),
);
const ExtraHoursRequestDetailsPage = lazy(
  () => import('../features/extraHours/pages/ExtraHoursRequestDetailsPage.jsx'),
);
const ExtraHoursReviewPage = lazy(
  () => import('../features/extraHoursReview/pages/ExtraHoursReviewPage.jsx'),
);
const ExtraHoursDecisionPage = lazy(
  () => import('../features/extraHoursReview/pages/ExtraHoursDecisionPage.jsx'),
);
const ApprovedExtraHoursPage = lazy(
  () => import('../features/extraHoursReview/pages/ApprovedExtraHoursPage.jsx'),
);
const ApprovedExtraHoursDetailsPage = lazy(
  () => import('../features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx'),
);
const SlotChangeRequestsPage = lazy(
  () => import('../features/slotChangeRequests/pages/SlotChangeRequestsPage'),
);
const SlotChangeRequestDetailsPage = lazy(
  () => import('../features/slotChangeRequests/pages/SlotChangeRequestDetailsPage'),
);
const StaffSlotChangeRequestsPage = lazy(
  () => import('../features/slotChangeRequests/pages/StaffSlotChangeRequestsPage'),
);
const MandatoryRemovalRequestsPage = lazy(
  () => import('../features/mandatoryRemoval/pages/MandatoryRemovalRequestsPage.jsx'),
);
const DesignSystemPage = lazy(() => import('../features/system/pages/DesignSystemPage'));
const ExtraHoursHistoryPage = lazy(
  () => import('../features/extraHoursHistory/pages/ExtraHoursHistoryPage'),
);
const ExtraHoursHistoryDetailsPage = lazy(
  () => import('../features/extraHoursHistory/pages/ExtraHoursHistoryDetailsPage'),
);

export default function AppRoutes() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        {/* Public (Person 1) */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        {/* REQ-49: no navigation shell in the printable document. */}
        <Route
          path="/processed-schedule"
          element={
            <ProtectedRoute
              roles={[ROLES.STUDENT]}
              studentTypes={[STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING]}
            >
              <ProcessedSchedulePage />
            </ProtectedRoute>
          }
        />

        {/* Logged in: every page below renders inside the AppShell.
            "/" shows the public Welcome page to visitors who aren't logged in (Person 1). */}
        <Route
          element={
            <WelcomeAtRoot>
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            </WelcomeAtRoot>
          }
        >
          <Route index element={<HomePage />} />
          {/* REQ-95/96: ownership and student type are also enforced by the API. */}
          <Route element={<ExtraHoursHistoryRoute />}>
            <Route path="/extra-hours-history" element={<ExtraHoursHistoryPage />} />
            <Route path="/extra-hours-history/:id" element={<ExtraHoursHistoryDetailsPage />} />
          </Route>
          {/* P6 — REQ-86–88 */}
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR]} />}>
            <Route path="/extra-hours-review" element={<ExtraHoursReviewPage />} />
            <Route path="/extra-hours-review/:id" element={<ExtraHoursDecisionPage />} />
          </Route>
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/approved-extra-hours" element={<ApprovedExtraHoursPage />} />
            <Route path="/approved-extra-hours/:id" element={<ApprovedExtraHoursDetailsPage />} />
            {/* REQ-97 */}
            <Route path="/my-financial-history" element={<MyFinancialHistoryPage />} />
          </Route>
          {/* P6 — REQ-83–85 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/extra-hours-requests/new" element={<CreateExtraHoursRequestPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR]} />}>
            <Route path="/extra-hours-requests" element={<ExtraHoursRequestsPage />} />
            <Route path="/extra-hours-requests/:id" element={<ExtraHoursRequestDetailsPage />} />
          </Route>
          {/* P3 — REQ-40, REQ-41 */}
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/slot-change-requests" element={<SlotChangeRequestsPage />} />
            <Route path="/slot-change-requests/:id" element={<SlotChangeRequestDetailsPage />} />
          </Route>
          {/* P3 — REQ-43 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route
                path="/advising-slot-change-requests"
                element={<StaffSlotChangeRequestsPage />}
              />
              {/* P3 — REQ-46, REQ-47 */}
              <Route
                path="/advising-slot-change-requests/:id"
                element={<SlotChangeRequestDetailsPage staff />}
              />
            </Route>
          </Route>
          {/* REQ-34 */}
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.NORMAL]} />
            }
          >
            <Route path="/eligible-swap-groups" element={<EligibleSwapGroupsPage />} />
            <Route path="/tutoring-hub" element={<TutoringHubPage />} />
            <Route path="/my-tutor-eligibility" element={<TutoringHubPage />} />
            <Route path="/volunteer-as-tutor" element={<TutoringHubPage />} />
            <Route path="/tutor-sessions" element={<TutoringHubPage />} />
            <Route path="/my-contributions" element={<MyContributionsPage />} />
            {/* REQ-35–39 */}
            <Route path="/swaps" element={<SwapRequestPage />} />
          </Route>
          {/* Person 8 — REQ-32 */}
          <Route
            element={
              <ProtectedRoute
                roles={[ROLES.STUDENT]}
                studentTypes={[STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING]}
              />
            }
          >
            <Route path="/registered-courses" element={<RegisteredCoursesPage />} />
            <Route path="/registered-courses/:id" element={<RegisteredCourseDetailsPage />} />
          </Route>
          {/* Person 7 — REQ-31 */}
          <Route element={<ProtectedRoute roles={[ROLES.STUDENT]} />}>
            <Route path="/my-schedule" element={<SchedulePage />} />
          </Route>
          <Route
            element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN]} />}
          >
            {/* REQ-12: removed Advisors see one "not in the advising system" message */}
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/student-schedules" element={<StudentSchedulesPage />} />
              <Route path="/student-schedules/:id" element={<SchedulePage />} />
            </Route>
          </Route>

          {/* Person 5 — REQ-114/115 */}
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/my-graduation-plans" element={<MyGraduationPlansPage />} />
            <Route path="/my-graduation-plans/:id" element={<GraduationPlanPage studentView />} />
            <Route path="/my-exit-exams" element={<MyExitExamsPage />} />
            <Route path="/my-exit-exams/:id" element={<MyExitExamsPage />} />
          </Route>

          {/* Person 10 — REQ-54–56, 61 */}
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/transcript" element={<TranscriptPage />} />
            <Route path="/find-a-tutor" element={<FindTutorPage />} />
            <Route path="/my-tutoring-sessions" element={<FindTutorPage />} />
          </Route>

          {/* Person 10 — REQ-57 */}
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/preferences" element={<SchedulingPreferencesPage />} />
          </Route>

          {/* Person 2 — profile (REQ-4), notifications (REQ-5), wallet (REQ-89) */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route
            element={
              <ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />
            }
          >
            <Route path="/wallet" element={<WalletPage />} />
          </Route>

          {/* Person 3 — student directory (Coordinator/Admin) */}
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR, ROLES.ADMIN]} />}>
            <Route path="/demand-analytics" element={<DemandAnalyticsPage />} />
            <Route path="/students" element={<StudentsPage />} />
            {/* REQ-98 */}
            <Route path="/extra-hours-financial-records" element={<FinancialRecordsPage />} />
            {/* REQ-101 */}
            <Route
              path="/extra-hours-financial-records/:resource/:id"
              element={<FinancialRecordDetailsPage />}
            />
            <Route path="/students/:id" element={<StudentDetailsPage />} />
            {/* REQ-123–126 */}
            <Route path="/schedule-history" element={<ScheduleHistoryPage />} />
          </Route>

          {/* Person 6 — Course offerings (REQ-23) */}
          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="/course-offerings" element={<OfferingsPage />} />
            <Route path="/course-offerings/:id" element={<OfferingDetailsPage />} />
            <Route path="/course-offering-duplication" element={<OfferingDuplicationPage />} />
          </Route>
          {/* Person 5 — REQ-16 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/users/:id" element={<UserDetailsPage />} />
          </Route>
          {/* Person 4 — REQ-11 */}
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR, ROLES.ADMIN]} />}>
            <Route path="/tutoring-reports" element={<TutoringReportsRoute />} />
          </Route>
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR]} />}>
            <Route path="/tutoring-management" element={<TutoringManagementPage />} />
            <Route
              path="/peer-tutor-eligibility"
              element={<Navigate to="/tutoring-management" replace />}
            />
            <Route
              path="/tutoring-settings"
              element={<Navigate to="/tutoring-management" replace />}
            />
            <Route path="/advisors" element={<AdvisorsPage />} />
            <Route path="/advisor-workload" element={<AdvisorWorkloadPage />} />
            <Route path="/advisor-workload/insights" element={<DelegatorInsightsPage />} />
            <Route path="/schedule-templates" element={<ScheduleTemplatesPage />} />
            <Route path="/pending-work" element={<WorkflowDashboardPage />} />
            <Route path="/exit-exams" element={<ExitExamsPage />} />
            <Route
              path="/mandatory-course-removal-requests"
              element={<MandatoryRemovalRequestsPage />}
            />
          </Route>
          {/* Person 4 — REQ-13 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR]} />}>
            <Route path="/inbox" element={<AdvisorInboxPage />} />
            <Route path="/inbox/:id" element={<AdvisorEmailDetailsPage />} />
          </Route>
          {/* Person 9 — REQ-50–53 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/tutoring" element={<AdvisorTutoringPage />} />
              <Route path="/delegated-work" element={<DelegatedWorkPage />} />
              <Route path="/my-availability" element={<AdvisorAvailabilityPage />} />
              <Route path="/advising-students" element={<AdvisorStudentsPage />} />
              <Route path="/advising-students/:id" element={<AdvisorStudentDetailsPage />} />
            </Route>
          </Route>

          {/* Person 5 — REQ-110–113: one shared route branch preserves access for both roles. */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/graduation-plans" element={<GraduationPlansPage />} />
              <Route
                path="/graduation-plans/:id"
                element={
                  <GraduationPlanBoundary>
                    <GraduationPlanPage />
                  </GraduationPlanBoundary>
                }
              />
            </Route>
          </Route>

          {/* Person 10 — REQ-58 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/advising-schedules/:id" element={<AdvisingSchedulePage />} />
              <Route path="/delegated-work/schedules/:id" element={<AdvisingSchedulePage coverage />} />
            </Route>
          </Route>

          {/* Person 10 — REQ-54–56, 61 */}
          <Route
            element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN]} />}
          >
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/student-transcript/:id" element={<StudentTranscriptPage />} />
            </Route>
          </Route>

          {/* Person 5 — REQ-16 */}
          <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
            <Route path="/academic-terms" element={<AcademicTermsPage />} />
            <Route path="/courses/new" element={<CreateCoursePage />} />
            <Route path="/courses" element={<CourseCatalogPage />} />
            <Route path="/courses/:id" element={<CourseDetailsPage />} />
            <Route path="/courses/:id/edit" element={<EditCoursePage />} />
          </Route>

          {import.meta.env.DEV && <Route path="/design-system" element={<DesignSystemPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
