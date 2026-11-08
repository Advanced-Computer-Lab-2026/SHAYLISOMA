import { paymentService } from '../services/payment.service.js';
import { verifyStripeEvent } from '../services/stripeTest.service.js';
import { AppError } from '../utils/AppError.js';
// REQ-91
export async function start(req, res) {
  res
    .status(201)
    .json({ data: await paymentService.start(req.user, req.valid.params.requestId, req.body) });
}
export async function latest(req, res) {
  res.json({ data: await paymentService.latest(req.user, req.valid.params.requestId) });
}
export async function reconcile(req, res) {
  res.json({ data: await paymentService.reconcile(req.user, req.valid.params.id) });
}
export async function cancel(req, res) {
  res.json({ data: await paymentService.reconcile(req.user, req.valid.params.id, true) });
}
export async function stripeWebhook(req, res) {
  if (!req.stripeRawBody) throw new AppError(400, 'Stripe requires the original signed request');
  const event = verifyStripeEvent(req.stripeRawBody, req.get('stripe-signature'));
  await paymentService.webhook(event);
  res.json({ data: { received: true } });
}

// REQ-93
export async function retry(req, res) {
  res.status(201).json({ data: await paymentService.retry(req.user, req.valid.params.id) });
}
