import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import {
  completeSwapParamsSchema,
  createSwapRequestSchema,
  withdrawSwapParamsSchema,
} from '../validators/swap.validators.js';
import * as swapController from '../controllers/swap.controller.js';

const router = Router();

// REQ-35
router.post(
  '/',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(createSwapRequestSchema),
  swapController.create,
);
// REQ-38
router.get('/mine', requireAuth, requireStudentType(STUDENT_TYPES.NORMAL), swapController.mine);
// REQ-36
router.get(
  '/eligible',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  swapController.eligible,
);
// REQ-37
router.post(
  '/:id/complete',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(completeSwapParamsSchema, 'params'),
  swapController.complete,
);
// REQ-39
router.post(
  '/:id/withdraw',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL),
  validate(withdrawSwapParamsSchema, 'params'),
  swapController.withdraw,
);

export default router;
