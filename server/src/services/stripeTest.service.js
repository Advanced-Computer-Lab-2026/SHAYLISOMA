import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// REQ-91: Stripe-hosted Checkout collects test card details; Advisa never receives them.
export function createStripeTestClient({ key = env.STRIPE_SECRET_KEY, fetcher = fetch } = {}) {
  async function call(path, body, idempotencyKey) {
    if (!key?.startsWith('sk_test_')) throw new AppError(503, 'Stripe Test Mode is not configured');
    let response;
    try {
      response = await fetcher('https://api.stripe.com/v1/' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + key,
          'Stripe-Version': '2024-06-20',
          ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
          ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        },
        ...(body ? { body: new URLSearchParams(body) } : {}),
        signal: AbortSignal.timeout(12000),
      });
    } catch {
      throw new AppError(503, 'Stripe is temporarily unavailable. Check this same payment again');
    }
    if (!response.ok)
      throw new AppError(
        503,
        'Stripe could not complete this operation. Check this same payment again',
      );
    const data = await response.json();
    if (data.livemode !== false) throw new AppError(409, 'Only Stripe test payments are accepted');
    return data;
  }
  return {
    async create(payment) {
      return call(
        'checkout/sessions',
        {
          mode: 'payment',
          'payment_method_types[0]': 'card',
          client_reference_id: String(payment._id),
          'metadata[paymentId]': String(payment._id),
          'payment_intent_data[metadata][paymentId]': String(payment._id),
          'line_items[0][price_data][currency]': 'egp',
          'line_items[0][price_data][unit_amount]': String(Math.round(payment.amount * 100)),
          'line_items[0][price_data][product_data][name]': 'Approved extra credit hours',
          'line_items[0][quantity]': '1',
          success_url: payment.returnUrl + '?payment=' + payment._id,
          cancel_url: payment.returnUrl + '?payment=' + payment._id + '&paymentCancelled=1',
        },
        'req91-checkout-' + payment._id,
      );
    },
    retrieve: (id) =>
      call('checkout/sessions/' + encodeURIComponent(id) + '?expand[]=payment_intent'),
    expire: (id) =>
      call('checkout/sessions/' + encodeURIComponent(id) + '/expire', {}, 'req91-expire-' + id),
  };
}
export function verifyStripeEvent(
  raw,
  signature,
  secret = env.STRIPE_WEBHOOK_SECRET,
  now = Date.now(),
) {
  if (!secret) throw new AppError(503, 'Stripe webhook is not configured');
  const parts = String(signature ?? '')
    .split(',')
    .map((part) => part.split('='));
  const timestamp = parts.find(([name]) => name === 't')?.[1];
  if (
    !timestamp ||
    !Number.isFinite(Number(timestamp)) ||
    Math.abs(now / 1000 - Number(timestamp)) > 300
  )
    throw new AppError(400, 'Invalid Stripe signature');
  const expected = createHmac('sha256', secret)
    .update(timestamp + '.')
    .update(raw)
    .digest();
  const valid = parts.some(([name, value]) => {
    if (name !== 'v1' || !/^[a-f0-9]{64}$/i.test(value ?? '')) return false;
    return timingSafeEqual(expected, Buffer.from(value, 'hex'));
  });
  if (!valid) throw new AppError(400, 'Invalid Stripe signature');
  return JSON.parse(raw.toString('utf8'));
}
