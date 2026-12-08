import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { showComponent, showDashboard } from '../controllers/demandAnalytics.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  componentParams,
  componentQuery,
  dashboardQuery,
} from '../validators/demandAnalytics.validators.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADMIN, ROLES.COORDINATOR));
router.get('/', validate(dashboardQuery, 'query'), showDashboard);
router.get(
  '/offerings/:offering/components/:component',
  validate(componentParams, 'params'),
  validate(componentQuery, 'query'),
  showComponent,
);
export default router;
