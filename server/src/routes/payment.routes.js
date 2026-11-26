import { Router } from 'express';
import { requireAuth, requireStudentType } from '../middleware/auth.js';
import { STUDENT_TYPES } from '../constants/enums.js';
import { validate } from '../middleware/validate.js';
import {
  startPaymentBody,
  emptyPaymentBody,
  paymentParams,
  requestPaymentParams,
} from '../validators/payment.validators.js';
import * as controller from '../controllers/payment.controller.js';
const router = Router();
// REQ-91: Stripe authenticates with a signed raw body, not a user session.
router.post('/stripe-webhook', controller.stripeWebhook);
router.use(requireAuth, requireStudentType(STUDENT_TYPES.ADVISING));
// REQ-91
router.post(
  '/requests/:requestId',
  validate(requestPaymentParams, 'params'),
  validate(startPaymentBody),
  controller.start,
);
// REQ-91: latest attempt supports checkout recovery, not a financial-history listing.
router.get(
  '/requests/:requestId/latest',
  validate(requestPaymentParams, 'params'),
  controller.latest,
);
// REQ-91: reconcile an existing attempt only; never starts a second charge.
router.post(
  '/:id/reconcile',
  validate(paymentParams, 'params'),
  validate(emptyPaymentBody),
  controller.reconcile,
);
// REQ-91
router.post(
  '/:id/cancel',
  validate(paymentParams, 'params'),
  validate(emptyPaymentBody),
  controller.cancel,
);
// REQ-93
router.post(
  '/:id/retry',
  validate(paymentParams, 'params'),
  validate(emptyPaymentBody),
  controller.retry,
);
export default router;
