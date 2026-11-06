import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { historyQuery, withdrawalBody } from '../validators/extraHoursHistory.validators.js';
import * as controller from '../controllers/extraHoursHistory.controller.js';

const router = Router();
router.use(requireAuth, requireRole('STUDENT', 'ADVISOR', 'COORDINATOR'));
// REQ-95
router.get('/', validate(historyQuery, 'query'), controller.list);
// REQ-95
router.get('/:id', validate(idParamsSchema, 'params'), controller.get);
// REQ-96
router.post(
  '/:id/withdraw',
  requireRole('ADVISOR'),
  validate(idParamsSchema, 'params'),
  validate(withdrawalBody),
  controller.withdraw,
);
export default router;
