import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import { requireAdvisingMember, requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createMandatoryRemovalRequestSchema,
  mandatoryRemovalDecisionBody,
  mandatoryRemovalRequestParams,
  listMandatoryRemovalRequestsQuery,
} from '../validators/mandatoryRemoval.validators.js';
import * as controller from '../controllers/mandatoryRemoval.controller.js';

const router = Router();

// REQ-67: current and historical request submitters for the Advisor filter.
router.get(
  '/advisors',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  controller.listRequestAdvisors,
);

// REQ-68
router.get(
  '/:id',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  validate(mandatoryRemovalRequestParams, 'params'),
  controller.getById,
);

// REQ-69 Commit 1: approval remains unavailable until its effects can be applied atomically.
router.patch(
  '/:id/decision',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  validate(mandatoryRemovalRequestParams, 'params'),
  validate(mandatoryRemovalDecisionBody),
  controller.decide,
);

// REQ-65–68
router.get(
  '/',
  requireAuth,
  requireRole(ROLES.COORDINATOR),
  validate(listMandatoryRemovalRequestsQuery, 'query'),
  controller.list,
);

// REQ-64
router.post(
  '/',
  requireAuth,
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(createMandatoryRemovalRequestSchema),
  controller.create,
);

export default router;
