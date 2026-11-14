// REQ-93: presentation guard only; the server independently checks ownership and Stripe.
export function canRetryGatewayAttempt(payment) {
  return Boolean(
    payment &&
    payment.method === 'STRIPE' &&
    ['FAILED', 'CANCELLED'].includes(payment.status) &&
    payment.active === false &&
    payment.inFlight === false &&
    payment.stripeSessionId &&
    !payment.paidAt &&
    !payment.activatedAt &&
    !payment.events?.some((entry) => entry.type === 'RETRIED'),
  );
}
