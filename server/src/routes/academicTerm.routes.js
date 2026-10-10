import { Router } from 'express';
import { ROLES } from '../constants/enums.js';
import * as controller from '../controllers/academicTerm.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createAcademicTermSchema,
  listAcademicTermsQuery,
  updateAcademicTermSchema,
} from '../validators/academicTerm.validators.js';
import { idParamsSchema } from '../validators/common.validators.js';

const router = Router();
router.use(requireAuth, requireRole(ROLES.ADMIN));

// REQ-16
router.get('/', validate(listAcademicTermsQuery, 'query'), controller.listAcademicTerms);
// REQ-16
router.post('/', validate(createAcademicTermSchema), controller.createAcademicTerm);

// REQ-17
router.patch(
  '/:id',
  validate(idParamsSchema, 'params'),
  validate(updateAcademicTermSchema),
  controller.updateAcademicTerm,
);

// REQ-16/17: make this the current term (its deadlines then apply)
router.patch('/:id/current', validate(idParamsSchema, 'params'), controller.setCurrentAcademicTerm);

export default router;
