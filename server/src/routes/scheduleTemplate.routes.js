import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import { idParamsSchema } from '../validators/common.validators.js';
import {
  createTemplateSchema,
  updateTemplateSchema,
  templateQuery,
  templateOptionsQuery,
  emptyActionSchema,
} from '../validators/scheduleTemplate.validators.js';
import * as controller from '../controllers/scheduleTemplate.controller.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.COORDINATOR));
// REQ-28, REQ-29
router.get('/options', validate(templateOptionsQuery, 'query'), controller.options);
router.get('/', validate(templateQuery, 'query'), controller.list);
router.get('/:id', validate(idParamsSchema, 'params'), controller.get);
// REQ-28
router.post('/', validate(createTemplateSchema), controller.create);
// REQ-29
router.patch(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(updateTemplateSchema),
  controller.update,
);
// REQ-30: only published templates may be assigned.
router.post(
  '/:id/publish',
  validate(idParamsSchema, 'params'),
  validate(emptyActionSchema),
  controller.publish,
);
router.post(
  '/:id/unpublish',
  validate(idParamsSchema, 'params'),
  validate(emptyActionSchema),
  controller.unpublish,
);
export default router;
