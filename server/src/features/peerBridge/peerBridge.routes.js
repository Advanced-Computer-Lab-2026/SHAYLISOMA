import { Router } from 'express';
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { requireAuth, requireRole, requireStudentType } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as peerBridgeController from './peerBridge.controller.js';
import { updateSettingsSchema } from './peerBridge.validators.js';

const router = Router();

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
