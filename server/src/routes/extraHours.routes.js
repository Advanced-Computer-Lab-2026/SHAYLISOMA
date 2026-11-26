import { financialReversalBody } from '../validators/financialRecord.validators.js';
import { Router } from 'express';
import { requireAuth, requireRole, requireAdvisingMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import { idParamsSchema } from '../validators/common.validators.js';
import {
  createExtraHoursBody,
  extraHoursOptionsQuery,
  extraHoursListQuery,
} from '../validators/extraHours.validators.js';
import * as controller from '../controllers/extraHours.controller.js';

const router = Router();
router.use(requireAuth);
// REQ-83
router.post(
  '/',
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(createExtraHoursBody),
  controller.create,
);
// REQ-83
router.get(
  '/options',
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(extraHoursOptionsQuery, 'query'),
  controller.options,
);
// REQ-84, REQ-85
router.get(
  '/',
  requireRole(ROLES.COORDINATOR),
  validate(extraHoursListQuery, 'query'),
  controller.list,
);
// REQ-120
router.get(
  '/reversal-options',
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  controller.reversalOptions,
);
// REQ-84
router.get(
  '/:id',
  requireRole(ROLES.COORDINATOR),
  validate(idParamsSchema, 'params'),
  controller.get,
);
// REQ-120
router.post(
  '/:id/request-reversal',
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(idParamsSchema, 'params'),
  validate(financialReversalBody),
  controller.requestReversal,
);
export default router;
