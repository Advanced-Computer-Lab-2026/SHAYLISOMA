import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import {
  deferredChargeParams,
  deferralPreviewQuery,
  confirmDeferralBody,
} from '../validators/deferredCharge.validators.js';
import * as controller from '../controllers/deferredCharge.controller.js';
const router = Router();
router.use(requireAuth, requireStudentType(STUDENT_TYPES.ADVISING));
// REQ-92
router.get(
  '/requests/:requestId/preview',
  validate(deferredChargeParams, 'params'),
  validate(deferralPreviewQuery, 'query'),
  controller.preview,
);
// REQ-92
router.post(
  '/requests/:requestId/confirm',
  validate(deferredChargeParams, 'params'),
  validate(confirmDeferralBody),
  controller.confirm,
);
export default router;
