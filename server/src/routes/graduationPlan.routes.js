import { Router } from 'express';
import { requireAuth, requireRole, requireAdvisingMember } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';
import * as schema from '../validators/graduationPlan.validators.js';
import * as controller from '../controllers/graduationPlan.controller.js';

const router = Router();
router.use(requireAuth, requireAdvisingMember);
// REQ-108/109
router.get(
  '/exit-exams',
  requireRole('ADVISOR', 'COORDINATOR'),
  validate(schema.listQuery, 'query'),
  controller.exits,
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
router.use(requireRole('ADVISOR'));
// REQ-103
router.get('/options/:id', validate(idParamsSchema, 'params'), controller.options);
// REQ-106
router.get('/', validate(schema.listQuery, 'query'), controller.list);
// REQ-103/106
router.post('/', validate(schema.createPlanBody), controller.create);
// REQ-106
router.get('/:id', validate(idParamsSchema, 'params'), controller.get);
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
