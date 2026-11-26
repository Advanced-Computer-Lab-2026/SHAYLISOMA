// Page registry. Owned by the Scrum Master: add your routes in your slice's block, don't reorder.
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import ExtraHoursHistoryRoute from '../features/extraHoursHistory/ExtraHoursHistoryRoute';
import FullPageLoader from '../components/common/FullPageLoader';
import AppShell from '../components/layout/AppShell';
import ForgotPasswordPage from '../features/auth/pages/ForgotPasswordPage';
import LoginPage from '../features/auth/pages/LoginPage';
import ResetPasswordPage from '../features/auth/pages/ResetPasswordPage';
import HomePage from '../features/home/pages/HomePage';
import OfferingsPage from '../features/offerings/pages/OfferingsPage';
import OfferingDetailsPage from '../features/offerings/pages/OfferingDetailsPage';
import AcademicTermsPage from '../features/academicTerms/pages/AcademicTermsPage';
import CreateCoursePage from '../features/courses/pages/CreateCoursePage';
import CourseCatalogPage from '../features/courses/pages/CourseCatalogPage';
import CourseDetailsPage from '../features/courses/pages/CourseDetailsPage';
import EditCoursePage from '../features/courses/pages/EditCoursePage';
import NotificationsPage from '../features/notifications/pages/NotificationsPage';
import ProfilePage from '../features/profile/pages/ProfilePage';
import StudentsPage from '../features/students/pages/StudentsPage';
import StudentDetailsPage from '../features/students/pages/StudentDetailsPage';
import NotFoundPage from '../features/system/pages/NotFoundPage';
import WalletPage from '../features/wallet/pages/WalletPage';
import MyFinancialHistoryPage from '../features/financialRecords/pages/MyFinancialHistoryPage';
import FinancialRecordsPage from '../features/financialRecords/pages/FinancialRecordsPage';
import FinancialRecordDetailsPage from '../features/financialRecords/pages/FinancialRecordDetailsPage';
import UsersPage from '../features/users/pages/UsersPage';
import UserDetailsPage from '../features/users/pages/UserDetailsPage';
import AdvisorsPage from '../features/advisors/pages/AdvisorsPage';
import GraduationPlansPage from '../features/graduationPlans/pages/GraduationPlansPage';
import GraduationPlanPage from '../features/graduationPlans/pages/GraduationPlanPage';
import MyGraduationPlansPage from '../features/graduationPlans/pages/MyGraduationPlansPage';
import MyExitExamsPage from '../features/graduationPlans/pages/MyExitExamsPage';
import ExitExamsPage from '../features/graduationPlans/pages/ExitExamsPage';
import AdvisorInboxPage from '../features/advisorEmails/pages/AdvisorInboxPage';
import AdvisorEmailDetailsPage from '../features/advisorEmails/pages/AdvisorEmailDetailsPage';
import { ROLES, STUDENT_TYPES } from '../constants/enums';
import ProtectedRoute from './ProtectedRoute';
import WelcomeAtRoot from './WelcomeAtRoot';
import ScheduleTemplatesPage from '../features/scheduleTemplates/pages/ScheduleTemplatesPage';
import SchedulePage from '../features/schedules/pages/SchedulePage';
import AdvisingSchedulePage from '../features/schedules/pages/AdvisingSchedulePage';
import StudentSchedulesPage from '../features/schedules/pages/StudentSchedulesPage';
import RegisteredCoursesPage from '../features/registration/pages/RegisteredCoursesPage';
import RegisteredCourseDetailsPage from '../features/registration/pages/RegisteredCourseDetailsPage';
import EligibleSwapGroupsPage from '../features/registration/pages/EligibleSwapGroupsPage';
import ProcessedSchedulePage from '../features/registration/pages/ProcessedSchedulePage';
import AdvisorStudentsPage from '../features/advisorStudents/pages/AdvisorStudentsPage';
import AdvisorStudentDetailsPage from '../features/advisorStudents/pages/AdvisorStudentDetailsPage';
import AdvisingMemberRoute from '../features/advisorStudents/components/AdvisingMemberRoute';
import TranscriptPage from '../features/transcript/pages/TranscriptPage';
import StudentTranscriptPage from '../features/transcript/pages/StudentTranscriptPage';
import SchedulingPreferencesPage from '../features/preferences/pages/SchedulingPreferencesPage.jsx';
import OfferingDuplicationPage from '../features/offeringDuplication/pages/OfferingDuplicationPage.jsx';
import WorkflowDashboardPage from '../features/workflowDashboard/pages/WorkflowDashboardPage.jsx';
import ScheduleHistoryPage from '../features/scheduleHistory/pages/ScheduleHistoryPage.jsx';
import SwapRequestPage from '../features/swaps/pages/SwapRequestPage.jsx';
import CreateExtraHoursRequestPage from '../features/extraHours/pages/CreateExtraHoursRequestPage.jsx';
import ExtraHoursRequestsPage from '../features/extraHours/pages/ExtraHoursRequestsPage.jsx';
import ExtraHoursRequestDetailsPage from '../features/extraHours/pages/ExtraHoursRequestDetailsPage.jsx';
import ExtraHoursReviewPage from '../features/extraHoursReview/pages/ExtraHoursReviewPage.jsx';
import ExtraHoursDecisionPage from '../features/extraHoursReview/pages/ExtraHoursDecisionPage.jsx';
import ApprovedExtraHoursPage from '../features/extraHoursReview/pages/ApprovedExtraHoursPage.jsx';
import ApprovedExtraHoursDetailsPage from '../features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx';
import SlotChangeRequestsPage from '../features/slotChangeRequests/pages/SlotChangeRequestsPage';
import SlotChangeRequestDetailsPage from '../features/slotChangeRequests/pages/SlotChangeRequestDetailsPage';
import StaffSlotChangeRequestsPage from '../features/slotChangeRequests/pages/StaffSlotChangeRequestsPage';
import MandatoryRemovalRequestsPage from '../features/mandatoryRemoval/pages/MandatoryRemovalRequestsPage.jsx';

const DesignSystemPage = lazy(() => import('../features/system/pages/DesignSystemPage'));
const ExtraHoursHistoryPage = lazy(() => import('../features/extraHoursHistory/pages/ExtraHoursHistoryPage'));
const ExtraHoursHistoryDetailsPage = lazy(() => import('../features/extraHoursHistory/pages/ExtraHoursHistoryDetailsPage'));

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
          <Route element={<ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />}>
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
              <ProtectedRoute
                roles={[ROLES.STUDENT]}
                studentTypes={[STUDENT_TYPES.ADVISING]}
              />
            }
          >
            <Route path="/transcript" element={<TranscriptPage />} />
          </Route>

          {/* Person 10 — REQ-57 */}
          <Route
            element={
              <ProtectedRoute
                roles={[ROLES.STUDENT]}
                studentTypes={[STUDENT_TYPES.ADVISING]}
              />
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
          <Route element={<ProtectedRoute roles={[ROLES.COORDINATOR]} />}>
            <Route path="/advisors" element={<AdvisorsPage />} />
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
              <Route path="/advising-students" element={<AdvisorStudentsPage />} />
              <Route path="/advising-students/:id" element={<AdvisorStudentDetailsPage />} />
            </Route>
          </Route>

          {/* Person 5 — REQ-110–113: one shared route branch preserves access for both roles. */}
          <Route element={<ProtectedRoute roles={[ROLES.ADVISOR, ROLES.COORDINATOR]} />}>
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/graduation-plans" element={<GraduationPlansPage />} />
              <Route path="/graduation-plans/:id" element={<GraduationPlanPage />} />
            </Route>
          </Route>

          {/* Person 10 — REQ-58 */}
          <Route
          element={
            <ProtectedRoute
            roles={[ROLES.ADVISOR, ROLES.COORDINATOR]}
            />
          }
          >
            <Route element={<AdvisingMemberRoute />}>
              <Route path="/advising-schedules/:id" element={<AdvisingSchedulePage />} />
            </Route>
          </Route>

          {/* Person 10 — REQ-54–56, 61 */}
          <Route
            element={
              <ProtectedRoute
                roles={[ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN]}
              />
            }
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
