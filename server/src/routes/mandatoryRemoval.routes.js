import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createMandatoryRemovalRequestSchema } from '../validators/mandatoryRemoval.validators.js';
import * as controller from '../controllers/mandatoryRemoval.controller.js';

const router = Router();

// REQ-64
router.post(
  '/',
  requireAuth,
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(createMandatoryRemovalRequestSchema),
  controller.create,
);

export default router;
