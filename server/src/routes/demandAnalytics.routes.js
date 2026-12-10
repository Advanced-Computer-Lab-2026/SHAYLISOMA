import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import {
  downloadReport,
  showCapacityPreview,
  showComponent,
  showDashboard,
  showForecast,
  showRecommendations,
  showReport,
  showTeachingTimes,
} from '../controllers/demandAnalytics.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  componentParams,
  componentQuery,
  dashboardQuery,
  termAnalyticsQuery,
  reportQuery,
  exportQuery,
  previewBody,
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
router.get('/teaching-times', validate(termAnalyticsQuery, 'query'), showTeachingTimes);
router.get('/forecast', validate(dashboardQuery, 'query'), showForecast);
router.get('/recommendations', validate(termAnalyticsQuery, 'query'), showRecommendations);
router.get('/report', validate(reportQuery, 'query'), showReport);
router.get('/report/export', validate(exportQuery, 'query'), downloadReport);
router.post(
  '/offerings/:offering/components/:component/preview',
  validate(componentParams, 'params'),
  validate(componentQuery, 'query'),
  validate(previewBody),
  showCapacityPreview,
);
export default router;
