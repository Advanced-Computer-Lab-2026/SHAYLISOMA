import { Router } from 'express';
import * as studentController from '../controllers/student.controller.js';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { listStudentsQuery } from '../validators/student.validators.js';

const router = Router();

router.use(requireAuth, requireRole(ROLES.COORDINATOR, ROLES.ADMIN));

router.get('/advisors', studentController.listAdvisors);
router.get('/:id', validate(idParamsSchema, 'params'), studentController.getStudent);
router.get('/', validate(listStudentsQuery, 'query'), studentController.listStudents);

export default router;
