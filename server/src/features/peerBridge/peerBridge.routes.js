import { Router } from 'express';
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import {
  requireAdvisingMember,
  requireAuth,
  requireRole,
  requireStudentType,
} from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as peerBridgeController from './peerBridge.controller.js';
import { updateSettingsSchema } from './peerBridge.validators.js';
import { tutorProfileSchema } from './peerBridge.profile.validators.js';
import { matchQuerySchema } from './peerBridge.recommendation.validators.js';
import { tutoringReportQuerySchema } from './peerBridge.report.validators.js';
import {
  createSessionSchema,
  advisorRecommendationSchema,
  acceptRescheduleSchema,
  feedbackSchema,
  reasonSchema,
  rescheduleSessionSchema,
  sessionIdParamsSchema,
  studentIdParamsSchema,
} from './peerBridge.session.validators.js';

const router = Router();

// REQ-26: global reports are restricted to Coordinator/Admin; tutors receive their own summary only.
router.get(
  '/tutoring-reports',
  requireAuth,
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(tutoringReportQuerySchema, 'query'),
  peerBridgeController.getTutoringReport,
);
router.get(
  '/tutoring-reports/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  peerBridgeController.getMyTutoringContributions,
);

router.get(
  '/tutoring-sessions/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  peerBridgeController.listMyTutoringSessions,
);
router.post(
  '/tutoring-sessions',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(createSessionSchema),
  peerBridgeController.createTutoringSession,
);
router.get(
  '/tutoring-sessions/:sessionId/reschedule-options',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(sessionIdParamsSchema, 'params'),
  peerBridgeController.getTutoringRescheduleOptions,
);
router.patch(
  '/tutoring-sessions/:sessionId/reschedule',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(sessionIdParamsSchema, 'params'),
  validate(rescheduleSessionSchema),
  peerBridgeController.rescheduleTutoringSession,
);
router.patch(
  '/tutoring-sessions/:sessionId/reschedule/accept',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  validate(acceptRescheduleSchema),
  peerBridgeController.acceptRescheduleTutoringSession,
);
router.patch(
  '/tutoring-sessions/:sessionId/reschedule/reject',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  validate(reasonSchema),
  peerBridgeController.rejectRescheduleTutoringSession,
);
router.patch(
  '/tutoring-sessions/:sessionId/reschedule/keep',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(sessionIdParamsSchema, 'params'),
  peerBridgeController.keepOriginalTutoringSession,
);
router.patch(
  '/tutoring-sessions/:sessionId/cancel',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(sessionIdParamsSchema, 'params'),
  validate(reasonSchema),
  peerBridgeController.cancelMyTutoringSession,
);
router.get(
  '/tutoring-sessions/tutor/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  peerBridgeController.listTutorSessions,
);
router.patch(
  '/tutoring-sessions/:sessionId/accept',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  peerBridgeController.acceptTutoringRequest,
);
router.patch(
  '/tutoring-sessions/:sessionId/decline',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  validate(reasonSchema),
  peerBridgeController.declineTutoringRequest,
);
router.patch(
  '/tutoring-sessions/:sessionId/tutor-cancel',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  validate(reasonSchema),
  peerBridgeController.cancelTutorTutoringSession,
);
router.patch(
  '/tutoring-sessions/:sessionId/complete',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  peerBridgeController.completeTutoringSession,
);
router.post(
  '/tutoring-sessions/:sessionId/feedback',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING, STUDENT_TYPES.NORMAL),
  validate(sessionIdParamsSchema, 'params'),
  validate(feedbackSchema),
  peerBridgeController.submitTutoringFeedback,
);
router.get(
  '/tutoring-advising',
  requireAuth,
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  peerBridgeController.listAdvisorTutoringMonitoring,
);
router.post(
  '/tutoring-advising/students/:studentId/recommendations',
  requireAuth,
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(studentIdParamsSchema, 'params'),
  validate(advisorRecommendationSchema),
  peerBridgeController.recommendCourseToStudent,
);

// REQ-19: recommend struggling/repeated courses that a currently eligible volunteer can teach.
router.get(
  '/tutoring-recommendations',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  peerBridgeController.getTutoringRecommendations,
);
// REQ-20/21: ranked tutors and conflict-free mutual slots for one recommended course.
router.get(
  '/tutor-matches',
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(matchQuerySchema, 'query'),
  peerBridgeController.findTutorMatches,
);

// REQ-18: eligible Normal Students manage only their own volunteer profile.
router.get(
  '/tutor-profiles/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  peerBridgeController.getMyTutorProfile,
);
router.put(
  '/tutor-profiles/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(tutorProfileSchema),
  peerBridgeController.volunteerAsTutor,
);
router.delete(
  '/tutor-profiles/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  peerBridgeController.stopVolunteering,
);

// REQ-17: only Coordinators can inspect all course-eligible Normal Students.
router.get(
  '/tutor-eligibility',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  peerBridgeController.listEligibleStudents,
);

// REQ-17: a Normal Student can inspect only their own course eligibility.
router.get(
  '/tutor-eligibility/me',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  peerBridgeController.getMyEligibility,
);

// REQ-17: Coordinators own the academic criteria used by the eligibility engine.
router.get(
  '/tutoring-settings',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  peerBridgeController.getSettings,
);
router.patch(
  '/tutoring-settings',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  validate(updateSettingsSchema),
  peerBridgeController.updateSettings,
);

export default router;
