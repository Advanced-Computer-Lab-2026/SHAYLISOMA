import { Router } from 'express';
import advisingScheduleRoutes from './advisingSchedule.routes.js';
import { getScheduleCoverage } from '../services/schedulePreparationCoverage.service.js';
import { AppError } from '../utils/AppError.js';
import { z } from 'zod';
import { ROLES } from '../constants/enums.js';
import {
  getOverview,
  getPreview,
  getOptimizationPreview,
  getDirectDelegationPreview,
  listDirectDelegationCases,
  approveOptimization,
  getDelegations,
  cancelDelegation,
  getConfiguration,
  saveConfiguration,
} from '../controllers/advisorWorkload.controller.js';
import { requireAuth, requireRole, requireAdvisingMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  personalWorkforceUpdate,
  workforceParams,
  workforceUpdate,
} from '../validators/advisorWorkforce.validators.js';

import {
  allocationApproval,
  delegationParams,
} from '../validators/advisorDelegation.validators.js';

import * as relief from '../controllers/workloadRelief.controller.js';
import {
  reliefCreate,
  reliefDecision,
  historyQuery,
} from '../validators/workloadRelief.validators.js';

import { analytics } from '../controllers/delegatorAnalytics.controller.js';
import { objectId } from '../validators/common.validators.js';

const router = Router();
const coordinator = requireRole(ROLES.COORDINATOR);
const advisor = requireRole(ROLES.ADVISOR);
const previewQuery = z.strictObject({ caseId: z.string().regex(/^[a-f0-9]{64}$/) });

router.use(requireAuth);

const coveragePaths = {
  GET: /^\/(?:access|summary|options|eligible-courses|validation|survivability|courses\/[a-f\d]{24}\/slots)?$/i,
  POST: /^\/(?:courses|ready)?$/,
  PUT: /^\/(?:courses\/[a-f\d]{24}\/slots\/(?:LECTURE|TUTORIAL|LAB))?$/i,
  DELETE: /^\/courses\/[a-f\d]{24}(?:\/slots\/(?:LECTURE|TUTORIAL|LAB))?$/i,
};

// The public URL addresses one grant. Only the server can resolve the student route.
router.use(
  '/schedule-coverage/:id',
  requireRole(ROLES.ADVISOR),
  requireAdvisingMember,
  validate(delegationParams, 'params'),
  async (req, res, next) => {
    if (!coveragePaths[req.method]?.test(req.path))
      throw new AppError(404, 'Schedule coverage action not found.');
    const action =
      req.method === 'GET'
        ? 'VIEW_PREPARATION'
        : req.path === '/ready'
          ? 'SEND_FOR_STUDENT_REVIEW'
          : 'EDIT_PREPARATION';
    const grant = await getScheduleCoverage(req.valid.params.id, req.user, action);
    res.set('Cache-Control', 'no-store');
    if (req.method === 'GET' && req.path === '/access') return res.status(204).end();
    req.user = {
      ...(req.user.toObject?.() ?? req.user),
      _id: req.user._id,
      role: req.user.role,
      scheduleGrantId: grant._id,
      scheduleTerm: grant.scheduleBinding.term,
    };
    req.scheduleCoverageChecked = true;
    const originalUrl = req.url;
    req.url = '/' + String(grant.student) + originalUrl;
    return advisingScheduleRoutes(req, res, (error) => {
      req.url = originalUrl;
      next(error);
    });
  },
);

// EF-50
router.get(
  '/analytics',
  coordinator,
  validate(
    z.strictObject({
      from: z.iso.date().optional(),
      to: z.iso.date().optional(),
      advisorId: objectId.optional(),
      kind: z.enum(['GRADUATION_DRAFT', 'SLOT_CHANGE', 'SCHEDULE_PREPARATION']).optional(),
      status: z.enum(['ACTIVE', 'COMPLETED', 'REVOKED', 'EXPIRED', 'WITHDRAWN']).optional(),
    }),
    'query',
  ),
  analytics,
);
const workforceStaff = requireRole(ROLES.COORDINATOR, ROLES.ADVISOR);

// EF-48, EF-49
router.get(
  '/relief-preview/:id',
  coordinator,
  validate(delegationParams, 'params'),
  relief.reliefPreview,
);
router.get('/relief-requests', workforceStaff, requireAdvisingMember, relief.listRelief);
router.post('/relief-requests', coordinator, validate(reliefCreate), relief.createRelief);
router.get(
  '/relief-requests/:id',
  workforceStaff,
  requireAdvisingMember,
  validate(delegationParams, 'params'),
  relief.getRelief,
);
router.post(
  '/relief-requests/:id/respond',
  workforceStaff,
  requireAdvisingMember,
  validate(delegationParams, 'params'),
  validate(reliefDecision),
  relief.decideRelief,
);
router.get(
  '/delegation-history',
  workforceStaff,
  requireAdvisingMember,
  validate(historyQuery, 'query'),
  relief.history,
);

// EF-39
router.get('/', coordinator, getOverview);
// EF-42, EF-44
router.get('/allocation-preview', coordinator, validate(previewQuery, 'query'), getPreview);
// EF-42, EF-43, EF-44
router.get('/optimization-preview', coordinator, getOptimizationPreview);
router.get('/delegatable-cases', coordinator, listDirectDelegationCases);
router.get(
  '/direct-delegation-preview',
  coordinator,
  validate(previewQuery, 'query'),
  getDirectDelegationPreview,
);
// EF-44, EF-45, EF-46
router.post(
  '/optimization-preview/approve',
  coordinator,
  validate(allocationApproval),
  approveOptimization,
);
router.get('/delegations', coordinator, getDelegations);
router.post(
  '/delegations/:id/revoke',
  coordinator,
  validate(delegationParams, 'params'),
  validate(
    z
      .strictObject({ reason: z.string().trim().min(3).max(300).optional() })
      .optional()
      .default({}),
  ),
  cancelDelegation,
);
router.get('/me/delegations', advisor, requireAdvisingMember, getDelegations);
// EF-40, EF-41
router.get(
  '/configurations/:id',
  coordinator,
  validate(workforceParams, 'params'),
  getConfiguration,
);
router.patch(
  '/configurations/:id',
  coordinator,
  validate(workforceParams, 'params'),
  validate(workforceUpdate),
  saveConfiguration,
);
// EF-41
router.get('/me/configuration', advisor, getConfiguration);
router.patch('/me/configuration', advisor, validate(personalWorkforceUpdate), saveConfiguration);

export default router;
