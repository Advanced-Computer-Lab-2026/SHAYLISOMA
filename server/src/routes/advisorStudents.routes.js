import { Router } from 'express';
import * as advisorStudentsController from '../controllers/advisorStudents.controller.js';
import { ROLES } from '../constants/enums.js';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { listAdvisingStudentsQuery } from '../validators/advisorStudents.validators.js';

const router = Router();

// Advisors only (Reqs 50-53)
router.use(requireAuth, requireRole(ROLES.ADVISOR), requireAdvisingMember);

// REQ-52: Advisor filter options (keep this above the '/:id' route below)
router.get('/advisors', advisorStudentsController.listAdvisorOptions);

// REQ-50, REQ-51, REQ-52
router.get(
  '/',
  validate(listAdvisingStudentsQuery, 'query'),
  advisorStudentsController.listAdvisingStudents,
);

// REQ-53: open one advising student from the results
router.get(
  '/:id',
  validate(idParamsSchema, 'params'),
  advisorStudentsController.getAdvisingStudent,
);

export default router;
