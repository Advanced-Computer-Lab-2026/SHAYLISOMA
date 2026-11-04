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
  approveSlotChangeRequestBody,
  rejectSlotChangeRequestBody,
} from '../validators/slotChangeRequest.validators.js';
import * as controller from '../controllers/slotChangeRequest.controller.js';
import { registerSlotChangeProcessingBlocker } from '../services/slotChangeProcessing.service.js';

// REQ-40, REQ-48: use Sprint 2's extension point without changing its processing implementation.
registerSlotChangeProcessingBlocker();
const router = Router();
router.use(requireAuth);

const staffRouter = Router();
staffRouter.use(requireRole(ROLES.ADVISOR, ROLES.COORDINATOR), requireAdvisingMember);
// REQ-48
staffRouter.post(
  '/:id/approve',
  validate(slotChangeRequestParams, 'params'),
  validate(approveSlotChangeRequestBody),
  controller.approve,
);
// REQ-48
staffRouter.post(
  '/:id/reject',
  validate(slotChangeRequestParams, 'params'),
  validate(rejectSlotChangeRequestBody),
  controller.reject,
);
// REQ-45
staffRouter.get('/options', validate(slotChangeOptionsQuery, 'query'), controller.staffOptions);
// REQ-47
staffRouter.get(
  '/:id/comparison',
  validate(slotChangeRequestParams, 'params'),
  controller.comparison,
);
// REQ-46
staffRouter.get('/:id', validate(slotChangeRequestParams, 'params'), controller.staffDetails);
// REQ-43, REQ-44, REQ-45
staffRouter.get('/', validate(staffSlotChangeRequestsQuery, 'query'), controller.listStaff);
router.use('/staff', staffRouter);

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
