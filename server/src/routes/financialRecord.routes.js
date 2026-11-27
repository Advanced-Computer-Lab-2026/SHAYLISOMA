import { Router } from 'express';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { requireAuth, requireRole, requireStudentType } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  financialRecordsQuery,
  financialRecordParams,
  declineFinancialReversalBody,
  executeFinancialReversalBody,
  financialRecordDetailQuery,
  staffFinancialRecordsQuery,
} from '../validators/financialRecord.validators.js';
import * as controller from '../controllers/financialRecord.controller.js';
const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.use(requireAuth);
// REQ-97
router.get(
  '/mine',
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(financialRecordsQuery, 'query'),
  controller.mine,
);
// REQ-98, REQ-99, REQ-100
router.get(
  '/',
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(staffFinancialRecordsQuery, 'query'),
  controller.list,
);
// REQ-120
router.get(
  '/pending-reversals',
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  controller.pendingReversals,
);
router.post(
  '/:resource/:id/decline-reversal',
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(financialRecordParams, 'params'),
  validate(declineFinancialReversalBody),
  controller.decline,
);
// REQ-101
router.get(
  '/:resource/:id',
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(financialRecordParams, 'params'),
  validate(financialRecordDetailQuery, 'query'),
  controller.details,
);
// REQ-102
router.post(
  '/:resource/:id/reverse',
  requireRole(ROLES.COORDINATOR, ROLES.ADMIN),
  validate(financialRecordParams, 'params'),
  validate(executeFinancialReversalBody),
  controller.reverse,
);
export default router;
