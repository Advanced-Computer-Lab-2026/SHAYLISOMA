import { Router } from 'express';
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { requireAuth, requireRole, requireStudentType } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as peerBridgeController from './peerBridge.controller.js';
import { updateSettingsSchema } from './peerBridge.validators.js';
import { tutorProfileSchema } from './peerBridge.profile.validators.js';
import { matchQuerySchema } from './peerBridge.recommendation.validators.js';

const router = Router();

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
