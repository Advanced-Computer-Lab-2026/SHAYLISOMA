import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as advisorController from '../controllers/advisor.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import {
  addAdvisorSchema,
  listAdvisorsQuery,
  lookupAdvisorQuery,
  removeAdvisorSchema,
} from '../validators/advisor.validators.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.COORDINATOR));

// REQ-11
router.get('/', validate(listAdvisorsQuery, 'query'), advisorController.listAdvisors);
// REQ-11
router.get('/lookup', validate(lookupAdvisorQuery, 'query'), advisorController.lookupAdvisor);
// REQ-11
// REQ-13
router.post(
  '/:id/add',
  validate(idParamsSchema, 'params'),
  validate(addAdvisorSchema),
  advisorController.addAdvisor,
);

// REQ-12
// REQ-13
router.post(
  '/:id/remove',
  validate(idParamsSchema, 'params'),
  validate(removeAdvisorSchema),
  advisorController.removeAdvisor,
);

export default router;
