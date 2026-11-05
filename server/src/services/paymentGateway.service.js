import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

// REQ-91: hosted Stripe Checkout keeps card details entirely outside this application.
export async function stripeRequest(path, body, idempotencyKey) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith('sk_test_'))
    throw new AppError(503, 'Stripe test checkout is not configured. Contact the administrator');
  let response;
  try {
    response = await fetch('https://api.stripe.com/v1/checkout/sessions' + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: 'Bearer ' + key,
        ...(body && { 'Content-Type': 'application/x-www-form-urlencoded' }),
        ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
      },
      ...(body && { body: new URLSearchParams(body) }),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    throw new AppError(503, 'The payment gateway is unavailable. Please try again');
  }
  const result = await response.json();
  if (!response.ok) throw new AppError(502, 'The payment gateway could not process this request');
  return result;
}

export async function createCheckout(payment) {
  const returnUrl = env.CLIENT_URL.replace(/\/$/, '') + '/approved-extra-hours/' + payment.request;
  return stripeRequest(
    '',
    {
      mode: 'payment',
      'payment_method_types[0]': 'card',
      'line_items[0][price_data][currency]': 'egp',
      'line_items[0][price_data][unit_amount]': String(Math.round(payment.amount * 100)),
      'line_items[0][price_data][product_data][name]': 'Approved extra credit hours',
      'line_items[0][quantity]': '1',
      client_reference_id: String(payment._id),
      success_url: returnUrl + '?checkout=success',
      cancel_url: returnUrl + '?checkout=cancelled',
    },
    'extra-hours-' + payment._id,
  );
}

export function assertPaidCheckout(checkout, payment) {
  if (
    checkout.livemode !== false ||
    checkout.id !== payment.gatewaySessionId ||
    checkout.client_reference_id !== String(payment._id) ||
    checkout.mode !== 'payment' ||
    checkout.currency !== 'egp' ||
    checkout.amount_total !== Math.round(payment.amount * 100)
  )
    throw new AppError(409, 'The gateway payment does not match this approved request');
  return checkout.payment_status === 'paid';
}
