import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { duplicateCourseOfferingsSchema } from '../validators/courseOfferingDuplication.validators.js';
import * as controller from '../controllers/courseOfferingDuplication.controller.js';

const router = Router();

// REQ-24
router.get(
  '/preview',
  requireAuth,
  requireRole(ROLES.ADMIN),
  validate(duplicateCourseOfferingsSchema, 'query'),
  controller.preview,
);

// REQ-24
router.post(
  '/',
  requireAuth,
  requireRole(ROLES.ADMIN),
  validate(duplicateCourseOfferingsSchema),
  controller.duplicate,
);

export default router;
