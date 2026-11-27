import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import {
  documentIdParams,
  documentRequestParams,
  documentQuery,
} from '../validators/settlementDocument.validators.js';
import * as controller from '../controllers/settlementDocument.controller.js';
const router = Router();
router.use((_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.use(
  requireAuth,
  requireStudentType(STUDENT_TYPES.ADVISING),
  validate(documentQuery, 'query'),
);
// REQ-94
router.get(
  '/requests/:requestId',
  validate(documentRequestParams, 'params'),
  controller.forRequest,
);
// REQ-94
router.get('/payments/:id', validate(documentIdParams, 'params'), controller.payment);
// REQ-94
router.get('/payments/:id/pdf', validate(documentIdParams, 'params'), controller.paymentPdf);
// REQ-94
router.get('/deferred-charges/:id', validate(documentIdParams, 'params'), controller.deferred);
// REQ-94
router.get(
  '/deferred-charges/:id/pdf',
  validate(documentIdParams, 'params'),
  controller.deferredPdf,
);
export default router;
