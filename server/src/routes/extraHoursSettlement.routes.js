import { Router } from 'express';
import { requireAuth, requireRole, requireStudentType } from '../middleware/auth.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import {
  settlementBody,
  emptySettlementBody,
} from '../validators/extraHoursSettlement.validators.js';
import * as controller from '../controllers/extraHoursSettlement.controller.js';
const router = Router();
router.use(requireAuth, requireRole(ROLES.STUDENT), requireStudentType(STUDENT_TYPES.ADVISING));
router.use('/:id', validate(idParamsSchema, 'params'));
// REQ-90/91
router.get('/:id', controller.get);
// REQ-90/91
router.post('/:id/pay', validate(settlementBody), controller.pay);
// REQ-91
router.post('/:id/confirm-payment', validate(emptySettlementBody), controller.confirm);
// REQ-90/92
router.post('/:id/defer', validate(emptySettlementBody), controller.defer);
export default router;
