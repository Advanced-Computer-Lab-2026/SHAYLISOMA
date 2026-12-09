import { Router } from 'express';
import { z } from 'zod';
import { STUDENT_TYPES } from '../constants/enums.js';
import * as controller from '../controllers/doubleSwitch.controller.js';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamsSchema } from '../validators/common.validators.js';

const router = Router();
const id = validate(idParamsSchema, 'params');
const emptyBody = validate(z.strictObject({}).default({}));

// DS-02–DS-06: membership and live eligibility are enforced by the service.
router.use(requireAuth, requireStudentType(STUDENT_TYPES.NORMAL));
router.get('/', controller.list);
router.get('/:id', id, controller.get);
router.get('/:id/comparison', id, controller.comparison);
router.post('/:id/accept', id, emptyBody, controller.accept);
router.post('/:id/decline', id, emptyBody, controller.decline);

export default router;
