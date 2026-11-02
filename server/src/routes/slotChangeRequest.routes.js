import { Router } from 'express';
import {
  requireAdvisingMember,
  requireAuth,
  requireRole,
  requireStudentType,
} from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import {
  createSlotChangeRequestBody,
  listSlotChangeRequestsQuery,
  slotChangeRequestParams,
  slotChangeOptionsQuery,
  withdrawSlotChangeRequestBody,
  staffSlotChangeRequestsQuery,
} from '../validators/slotChangeRequest.validators.js';
import * as controller from '../controllers/slotChangeRequest.controller.js';

const router = Router();
router.use(requireAuth);

// REQ-43: keep this literal path above the student /:id route.
router.get(
  '/staff',
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR),
  requireAdvisingMember,
  validate(staffSlotChangeRequestsQuery, 'query'),
  controller.listStaff,
);

router.use(requireRole(ROLES.STUDENT), requireStudentType(STUDENT_TYPES.ADVISING));

// REQ-40
router.get('/options', validate(slotChangeOptionsQuery, 'query'), controller.options);
// REQ-40
router.post('/', validate(createSlotChangeRequestBody), controller.create);
// REQ-41
router.get('/', validate(listSlotChangeRequestsQuery, 'query'), controller.list);
// REQ-42
router.post(
  '/:id/withdraw',
  validate(slotChangeRequestParams, 'params'),
  validate(withdrawSlotChangeRequestBody),
  controller.withdraw,
);
// REQ-41
router.get('/:id', validate(slotChangeRequestParams, 'params'), controller.details);

export default router;
