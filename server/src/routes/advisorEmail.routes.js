import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { listAdvisorEmailsQuery } from '../validators/advisorEmail.validators.js';
import * as advisorEmailController from '../controllers/advisorEmail.controller.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADVISOR));
// REQ-13
router.get('/', validate(listAdvisorEmailsQuery, 'query'), advisorEmailController.listEmails);
// REQ-13
router.get('/:id', validate(idParamsSchema, 'params'), advisorEmailController.getEmail);
export default router;
