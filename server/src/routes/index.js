// Route registry — mounted at /api by app.js.
// Owned by the Scrum Master: add ONE line for your router, don't reorder other lines.
import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import academicTermRoutes from './academicTerm.routes.js';
import courseRoutes from './course.routes.js';
import notificationRoutes from './notification.routes.js';
import studentRoutes from './student.routes.js';
import userRoutes from './user.routes.js';
import walletRoutes from './wallet.routes.js';
import advisorRoutes from './advisor.routes.js';
import advisorEmailRoutes from './advisorEmail.routes.js';
import courseOfferingRoutes from './courseOffering.routes.js';
import publicRoutes from './public.routes.js';
import scheduleTemplateRoutes from './scheduleTemplate.routes.js';
import scheduleRoutes from './schedule.routes.js';
import registrationRoutes from './registration.routes.js';
import advisorStudentsRoutes from './advisorStudents.routes.js';
import transcriptRoutes from './transcript.routes.js';
import schedulingPreferenceRoutes from './schedulingPreference.routes.js';
import advisingScheduleRoutes from './advisingSchedule.routes.js';
import mandatoryRemovalRoutes from './mandatoryRemoval.routes.js';
import courseOfferingDuplicationRoutes from './courseOfferingDuplication.routes.js';
import workflowDashboardRoutes from './workflowDashboard.routes.js';
import scheduleActivityRoutes from './scheduleActivity.routes.js';
import swapRoutes from './swap.routes.js';
import doubleSwitchRoutes from './doubleSwitch.routes.js';
import calendarConnectionRoutes from './calendarConnection.routes.js';
import extraHoursRoutes from './extraHours.routes.js';
import extraHoursReviewRoutes from './extraHoursReview.routes.js';
import graduationPlanRoutes from './graduationPlan.routes.js';
import slotChangeRequestRoutes from './slotChangeRequest.routes.js';
import extraHoursHistoryRoutes from './extraHoursHistory.routes.js';

import paymentRoutes from './payment.routes.js';
import deferredChargeRoutes from './deferredCharge.routes.js';
import settlementDocumentRoutes from './settlementDocument.routes.js';
import financialRecordRoutes from './financialRecord.routes.js';
import homeRoutes from './home.routes.js';
import peerBridgeRoutes from '../features/peerBridge/peerBridge.routes.js';
import advisorWorkloadRoutes from './advisorWorkload.routes.js';

import demandAnalyticsRoutes from './demandAnalytics.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  const dbStates = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  res.json({ data: { status: 'ok', db: dbStates[mongoose.connection.readyState] ?? 'unknown' } });
});

router.use('/auth', authRoutes); // Person 1 — Reqs 1–3
router.use('/public', publicRoutes); // Person 1 — Welcome page (no login)
router.use('/students', studentRoutes); // Person 3 — Reqs 6–9
router.use('/users', userRoutes); // Persons 2, 3, 4
router.use('/notifications', notificationRoutes); // Person 2 — Req 5
router.use('/wallet', walletRoutes); // Person 2 — Req 89
router.use('/academic-terms', academicTermRoutes); // Person 5 — REQ-16
router.use('/courses', courseRoutes); // Person 5 — REQ-18
router.use('/advisors', advisorRoutes); // Person 4 — REQ-11
router.use('/advisor-emails', advisorEmailRoutes); // Person 4 — REQ-13

router.use('/course-offerings', courseOfferingRoutes); // Person 6
router.use('/course-offering-duplications', courseOfferingDuplicationRoutes); // REQ-24
router.use('/workflow-dashboard', workflowDashboardRoutes); // REQ-122
router.use('/schedule-activities', scheduleActivityRoutes); // REQ-123–125
router.use('/swaps', swapRoutes); // Person 2 — REQ-35–39
router.use('/double-switches', doubleSwitchRoutes); // DS-02–DS-06
router.use('/schedule-templates', scheduleTemplateRoutes); // Person 7 — REQ-28–30
router.use('/schedules', scheduleRoutes); // Persons 7, 8 — REQ-30, REQ-31
router.use('/preferences', schedulingPreferenceRoutes); // Person 10 REQ-57, REQ-58
router.use('/registrations', registrationRoutes); // Person 8 — REQ-32
router.use('/advisor/students', advisorStudentsRoutes); // Person 9 — REQ-50–53
router.use('/transcripts', transcriptRoutes);
router.use('/advising-schedules', advisingScheduleRoutes);
router.use('/mandatory-course-removal-requests', mandatoryRemovalRoutes); // REQ-64
router.use('/calendar-connections', calendarConnectionRoutes); // REQ-116
router.use('/extra-hours-requests', extraHoursRoutes); // P6 — REQ-83–85
router.use('/extra-hours-review', extraHoursReviewRoutes); // P6 — REQ-86–88
router.use('/graduation-plans', graduationPlanRoutes); // REQ-103–109
router.use('/slot-change-requests', slotChangeRequestRoutes); // P3 — REQ-40, REQ-41
router.use('/extra-hours-history', extraHoursHistoryRoutes); // REQ-95/96

router.use('/extra-hours-payments', paymentRoutes); // REQ-91

router.use('/deferred-charges', deferredChargeRoutes); // REQ-92

router.use('/settlement-documents', settlementDocumentRoutes); // REQ-94

router.use('/extra-hours-financial-records', financialRecordRoutes); // REQ-97, REQ-98
router.use('/home', homeRoutes);
router.use(peerBridgeRoutes); // PeerBridge Sprint 3
router.use('/advisor-workload', advisorWorkloadRoutes);

router.use('/demand-analytics', demandAnalyticsRoutes);

export default router;
