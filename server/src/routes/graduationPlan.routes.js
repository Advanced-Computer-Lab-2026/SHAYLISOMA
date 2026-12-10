import { z } from 'zod';
import { Router } from 'express';
import { requireAuth, requireRole, requireAdvisingMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema, objectId } from '../validators/common.validators.js';
import * as schema from '../validators/graduationPlan.validators.js';
import * as controller from '../controllers/graduationPlan.controller.js';

const router = Router();
router.use(requireAuth, requireAdvisingMember);
// REQ-108/109/115
router.get(
  '/exit-exams',
  requireRole('ADVISOR', 'COORDINATOR', 'STUDENT'),
  validate(schema.listQuery, 'query'),
  controller.exits,
);
// REQ-115: service enforces student type and ownership before returning any details.
router.get(
  '/exit-exams/:id',
  requireRole('ADVISOR', 'COORDINATOR', 'STUDENT'),
  validate(idParamsSchema, 'params'),
  controller.exit,
);
// REQ-108
router.post(
  '/exit-exams',
  requireRole('ADVISOR'),
  validate(schema.exitRequestBody),
  controller.requestExit,
);
// REQ-109
router.post(
  '/exit-exams/:id/decide',
  requireRole('COORDINATOR'),
  validate(idParamsSchema, 'params'),
  validate(schema.decisionBody),
  controller.decideExit,
);
// REQ-110/111/112/114
router.get(
  '/',
  requireRole('ADVISOR', 'COORDINATOR', 'STUDENT'),
  validate(schema.planListQuery, 'query'),
  controller.list,
);
// REQ-111: only Advisors with visible submitted plans appear in filter options.
router.get('/advisors', requireRole('COORDINATOR'), controller.advisors);
// REQ-110/114: read access does not grant any draft mutation permissions.
router.get(
  '/:id',
  requireRole('ADVISOR', 'COORDINATOR', 'STUDENT'),
  validate(idParamsSchema, 'params'),
  controller.get,
);
// REQ-113
router.post(
  '/:id/decide',
  requireRole('COORDINATOR'),
  validate(idParamsSchema, 'params'),
  validate(schema.planDecisionBody),
  controller.decidePlan,
);
router.use(requireRole('ADVISOR'));
router.get('/:id/coverage', validate(idParamsSchema, 'params'), controller.coverageOptions);
router.post(
  '/:id/coverage',
  validate(idParamsSchema, 'params'),
  validate(z.strictObject({ recipientId: objectId, version: z.number().int().positive() })),
  controller.giveCoverage,
);
router.delete('/:id/coverage', validate(idParamsSchema, 'params'), controller.withdrawCoverage);
router.get(
  '/:id/delegated-options',
  validate(idParamsSchema, 'params'),
  controller.delegatedOptions,
);
// REQ-103
router.get('/options/:id', validate(idParamsSchema, 'params'), controller.options);
// REQ-103/106
router.post('/', validate(schema.createPlanBody), controller.create);
// REQ-104/106
router.patch(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(schema.savePlanBody),
  controller.save,
);
// REQ-105
router.delete(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(schema.versionBody),
  controller.remove,
);
// REQ-107
router.post(
  '/:id/submit',
  validate(idParamsSchema, 'params'),
  validate(schema.versionBody),
  controller.submit,
);
export default router;
