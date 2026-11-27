import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/scheduleActivity.controller.js';
import { scheduleActivityQuery } from '../validators/scheduleActivity.validators.js';

const router = Router();

// REQ-123–125
router.get(
  '/',
  requireAuth,
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(scheduleActivityQuery, 'query'),
  controller.list,
);

export default router;
