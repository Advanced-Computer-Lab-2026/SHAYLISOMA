import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/workflowDashboard.controller.js';
import { workflowDashboardQuery } from '../validators/workflowDashboard.validators.js';

const router = Router();

// REQ-122
router.get(
  '/',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  validate(workflowDashboardQuery, 'query'),
  controller.list,
);

export default router;
