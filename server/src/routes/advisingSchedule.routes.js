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
import {
  addCourseBody,
  assignSlotBody,
  draftCourseParams,
  draftSlotParams,
  reopenBody,
  versionBody,
  survivabilityQuery,
  versionQuery,
} from '../validators/advisingScheduleActions.validators.js';
const router = Router();
const scheduleAuth = (req, res, next) =>
  req.scheduleCoverageChecked ? next() : requireAuth(req, res, next);

// REQ-59: read-only advising summary. Registered BEFORE the router-wide check below, because the
// Administrator may view it too (the draft routes stay Advisor / Coordinator only).
router.get(
  '/:id/summary',
  scheduleAuth,
  requireRole(ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN),
  requireAdvisingMember,
  validate(advisingScheduleStudentParams, 'params'),
  controller.summary,
);

router.use(scheduleAuth, requireRole(ROLES.ADVISOR, ROLES.COORDINATOR), requireAdvisingMember);

// REQ-58: available published slots for an advising student
router.get('/:id/options', validate(advisingScheduleStudentParams, 'params'), controller.options);

// REQ-70: the other courses the student is eligible to take this term (and why others aren't)
router.get(
  '/:id/eligible-courses',
  validate(advisingScheduleStudentParams, 'params'),
  controller.eligibleCourses,
);

// REQ-58: view an advising student's draft schedule
router.get('/:id', validate(advisingScheduleStudentParams, 'params'), controller.get);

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

// --- Person 8: one action per request (REQ-71, 72, 75–82) ---
// REQ-71: add an eligible non-mandatory course
router.post(
  '/:id/courses',
  validate(advisingScheduleStudentParams, 'params'),
  validate(addCourseBody),
  controller.addCourse,
);
// REQ-72: remove a non-mandatory course (its seats are released)
router.delete(
  '/:id/courses/:courseId',
  validate(draftCourseParams, 'params'),
  validate(versionQuery, 'query'),
  controller.removeCourse,
);
// REQ-75: a chosen course's lecture, tutorial and lab groups with remaining seats
router.get(
  '/:id/courses/:courseId/slots',
  validate(draftCourseParams, 'params'),
  controller.courseSlots,
);
// REQ-76/77: assign or change one component's group (atomic seats, no overlaps)
router.put(
  '/:id/courses/:courseId/slots/:type',
  validate(draftSlotParams, 'params'),
  validate(assignSlotBody),
  controller.assignSlot,
);
// REQ-78: remove one component's group
router.delete(
  '/:id/courses/:courseId/slots/:type',
  validate(draftSlotParams, 'params'),
  validate(versionQuery, 'query'),
  controller.removeSlot,
);
// REQ-79: every validation issue in the draft
router.get(
  '/:id/validation',
  validate(advisingScheduleStudentParams, 'params'),
  controller.validation,
);
// REQ-58 / REQ-70 · Sprint 3: score the draft and each eligible course under consideration.
router.get(
  '/:id/survivability',
  validate(advisingScheduleStudentParams, 'params'),
  validate(survivabilityQuery, 'query'),
  controller.survivability,
);
// REQ-80: Ready for Student Review
router.post(
  '/:id/ready',
  validate(advisingScheduleStudentParams, 'params'),
  validate(versionBody),
  controller.markReady,
);
// REQ-81: process the schedule
router.post(
  '/:id/process',
  validate(advisingScheduleStudentParams, 'params'),
  validate(versionBody),
  controller.processSchedule,
);
// REQ-82: reopen a processed schedule with a reason
router.post(
  '/:id/reopen',
  validate(advisingScheduleStudentParams, 'params'),
  validate(reopenBody),
  controller.reopen,
);
export default router;
