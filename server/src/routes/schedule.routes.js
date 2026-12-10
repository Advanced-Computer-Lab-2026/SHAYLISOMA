import { Router } from 'express';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import { assignTemplateSchema, scheduleStudentsQuery } from '../validators/schedule.validators.js';
import { idParamsSchema } from '../validators/common.validators.js';
import * as controller from '../controllers/schedule.controller.js';

const router = Router();
router.use(requireAuth);
// REQ-31
router.get('/mine', requireRole(ROLES.STUDENT), controller.mine);
// REQ-31 · Sprint 3: survivability score of the student's own schedule
router.get('/mine/survivability', requireRole(ROLES.STUDENT), controller.mySurvivability);
router.get(
  '/students',
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN),
  requireAdvisingMember,
  validate(scheduleStudentsQuery, 'query'),
  controller.students,
);
router.get(
  '/students/:id',
  requireAdvisingMember,
  validate(idParamsSchema, 'params'),
  controller.get,
);
// REQ-31 · Sprint 3: read-only score for the staff schedule view.
router.get(
  '/students/:id/survivability',
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN),
  requireAdvisingMember,
  validate(idParamsSchema, 'params'),
  controller.studentSurvivability,
);
// REQ-30
router.post(
  '/assign',
  requireRole(ROLES.COORDINATOR),
  validate(assignTemplateSchema),
  controller.assign,
);
export default router;
