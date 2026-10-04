import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { mine } from '../controllers/registration.controller.js';

const router = Router();
// REQ-32: no caller-supplied student ID is accepted.
router.get(
  '/mine',
  requireAuth,
  requireStudentType(STUDENT_TYPES.NORMAL, STUDENT_TYPES.ADVISING),
  mine,
);
export default router;
