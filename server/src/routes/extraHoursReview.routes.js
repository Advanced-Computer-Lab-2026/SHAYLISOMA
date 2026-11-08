import { Router } from 'express';
import { requireAuth, requireRole, requireStudentType } from '../middleware/auth.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import {
  extraHoursReviewQuery,
  extraHoursDecisionBody,
  approvedExtraHoursQuery,
  settlementOptionBody,
} from '../validators/extraHoursReview.validators.js';
import * as controller from '../controllers/extraHoursReview.controller.js';

const router = Router();
router.use(requireAuth);
// REQ-88
router.get(
  '/mine',
  requireRole(ROLES.STUDENT),
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(approvedExtraHoursQuery, 'query'),
  controller.mine,
);
// REQ-88
router.get(
  '/mine/:id',
  requireRole(ROLES.STUDENT),
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(idParamsSchema, 'params'),
  controller.mineById,
);
// REQ-90
router.post(
  '/mine/:id/select-settlement-option',
  requireRole(ROLES.STUDENT),
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(idParamsSchema, 'params'),
  validate(settlementOptionBody),
  controller.selectSettlementOption,
);
// REQ-86
router.get('/advisors', requireRole(ROLES.COORDINATOR), controller.advisors);
// REQ-86
router.get(
  '/',
  requireRole(ROLES.COORDINATOR),
  validate(extraHoursReviewQuery, 'query'),
  controller.list,
);
// REQ-87
router.get(
  '/:id',
  requireRole(ROLES.COORDINATOR),
  validate(idParamsSchema, 'params'),
  controller.get,
);
// REQ-87
router.post(
  '/:id/decide',
  requireRole(ROLES.COORDINATOR),
  validate(idParamsSchema, 'params'),
  validate(extraHoursDecisionBody),
  controller.decide,
);
export default router;
