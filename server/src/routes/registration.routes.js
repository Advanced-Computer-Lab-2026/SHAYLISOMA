import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { mine } from '../controllers/registration.controller.js';
import { details } from '../controllers/registrationDetails.controller.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';

const router = Router();
// REQ-32: no caller-supplied student ID is accepted.
router.get(
  '/mine',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING),
  mine,
);
// REQ-33: the only URL identifier is the selected course, never a student.
router.get(
  '/mine/courses/:id',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING),
  validate(idParamsSchema, 'params'),
  details,
);
export default router;
