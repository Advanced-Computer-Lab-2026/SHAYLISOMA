// REQ-58
import { Router } from 'express';
import * as controller from '../controllers/advisingSchedule.controller.js';
import { ROLES } from '../constants/enums.js';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  advisingScheduleBody,
  createAdvisingDraftBody,
  advisingScheduleStudentParams,
} from '../validators/advisingSchedule.validators.js';
const router = Router();

// REQ-59: read-only advising summary. Registered BEFORE the router-wide check below, because the
// Administrator may view it too (the draft routes stay Advisor / Coordinator only).
router.get(
  '/:id/summary',
  requireAuth,
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN),
  requireAdvisingMember,
  validate(advisingScheduleStudentParams, 'params'),
  controller.summary,
);

router.use(
  requireAuth,
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR),
  requireAdvisingMember,
);

// REQ-58: available published slots for an advising student
router.get(
  '/:id/options',
  validate(advisingScheduleStudentParams, 'params'),
  controller.options,
);

// REQ-70: the other courses the student is eligible to take this term (and why others aren't)
router.get(
  '/:id/eligible-courses',
  validate(advisingScheduleStudentParams, 'params'),
  controller.eligibleCourses,
);

// REQ-58: view an advising student's draft schedule
router.get(
  '/:id',
  validate(advisingScheduleStudentParams, 'params'),
  controller.get,
);

// REQ-62: create an open (empty) draft schedule for the current term
router.post(
  '/:id',
  validate(advisingScheduleStudentParams, 'params'),
  validate(createAdvisingDraftBody),
  controller.create,
);

// REQ-58: create/update an advising student's draft schedule
router.put(
  '/:id',
  validate(advisingScheduleStudentParams, 'params'),
  validate(advisingScheduleBody),
  controller.save,
);
export default router;