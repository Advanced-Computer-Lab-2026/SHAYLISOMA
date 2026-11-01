import { Router } from 'express';
import { requireAuth, requireRole, requireStudentType } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import {
  createSlotChangeRequestBody,
  listSlotChangeRequestsQuery,
  slotChangeRequestParams,
  slotChangeOptionsQuery,
} from '../validators/slotChangeRequest.validators.js';
import * as controller from '../controllers/slotChangeRequest.controller.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.STUDENT), requireStudentType(STUDENT_TYPES.ADVISING));

// REQ-40
router.get('/options', validate(slotChangeOptionsQuery, 'query'), controller.options);
// REQ-40
router.post('/', validate(createSlotChangeRequestBody), controller.create);
// REQ-41
router.get('/', validate(listSlotChangeRequestsQuery, 'query'), controller.list);
// REQ-41
router.get('/:id', validate(slotChangeRequestParams, 'params'), controller.details);

export default router;
