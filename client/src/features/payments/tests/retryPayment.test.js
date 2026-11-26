import assert from 'node:assert/strict';
import test from 'node:test';
import { canRetryGatewayAttempt } from '../retryPayment.js';
const attempt = {
  method: 'STRIPE',
  status: 'FAILED',
  active: false,
  inFlight: false,
  stripeSessionId: 'cs_test_fixture',
  paidAt: null,
  activatedAt: null,
  events: [],
};
// REQ-93: UI guard stays restrictive; backend performs authoritative revalidation.
test('REQ-93 retry control is limited to terminal unconsumed gateway attempts', () => {
  assert.equal(canRetryGatewayAttempt(attempt), true);
  assert.equal(canRetryGatewayAttempt({ ...attempt, status: 'CANCELLED' }), true);
  for (const status of ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID'])
    assert.equal(canRetryGatewayAttempt({ ...attempt, status }), false);
  for (const extra of [
    { method: 'WALLET' },
    { active: true },
    { inFlight: true },
    { stripeSessionId: null },
    { paidAt: new Date() },
    { activatedAt: new Date() },
    { events: [{ type: 'RETRIED', at: new Date() }] },
  ])
    assert.equal(canRetryGatewayAttempt({ ...attempt, ...extra }), false);
  assert.equal(canRetryGatewayAttempt(null), false);
});
