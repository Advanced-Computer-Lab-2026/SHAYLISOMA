import { Router } from 'express';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import { idParamsSchema } from '../validators/common.validators.js';
import { transcriptQuerySchema } from '../validators/transcript.validators.js';
import * as transcriptController from '../controllers/transcript.controller.js';

const router = Router();

router.use(requireAuth);

// REQ-54 + REQ-55
// A student gets their identity exclusively from the authenticated session.
router.get(
  '/mine',
  requireRole(ROLES.STUDENT),
  validate(transcriptQuerySchema, 'query'),
  transcriptController.mine,
);

// REQ-56
// Download the logged-in student's transcript as a PDF.
router.get(
  '/mine/pdf',
  requireRole(ROLES.STUDENT),
  validate(transcriptQuerySchema, 'query'),
  transcriptController.minePdf,
);

// REQ-54 + REQ-55
// Advisors can open Advising Students; Coordinators/Admins can open students
// through the student ID selected in the UI.
router.get(
  '/:id',
  requireRole(
    ROLES.ADVISOR,
    ROLES.COORDINATOR,
    ROLES.ADMIN,
  ),
  requireAdvisingMember,
  validate(idParamsSchema, 'params'),
  validate(transcriptQuerySchema, 'query'),
  transcriptController.get,
);

// REQ-56
// Download a selected student's transcript as a PDF.
router.get(
  '/:id/pdf',
  requireRole(
    ROLES.ADVISOR,
    ROLES.COORDINATOR,
    ROLES.ADMIN,
  ),
  requireAdvisingMember,
  validate(idParamsSchema, 'params'),
  validate(transcriptQuerySchema, 'query'),
  transcriptController.getPdf,
);

export default router;