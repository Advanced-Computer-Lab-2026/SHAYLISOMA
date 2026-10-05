import { Router } from 'express';
import * as advisorStudentsController from '../controllers/advisorStudents.controller.js';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listAdvisingStudentsQuery } from '../validators/advisorStudents.validators.js';

const router = Router();

// Advisors only (Reqs 50-53)
router.use(requireAuth, requireRole(ROLES.ADVISOR));

// REQ-50 (search and filters are added to this same route in commit 2)
router.get(
  '/',
  validate(listAdvisingStudentsQuery, 'query'),
  advisorStudentsController.listAdvisingStudents,
);

export default router;