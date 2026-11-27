import { publishNotificationEvent } from './notificationPublisher.service.js';
import { activateSettlement } from './settlementActivation.service.js';
import { randomUUID } from 'node:crypto';
import { Payment } from '../models/Payment.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { User } from '../models/User.js';
import { WalletTransaction } from '../models/WalletTransaction.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { moveAdvisingWorkflow } from './workflow.service.js';
import { paymentContext } from './paymentEligibility.service.js';
import { createStripeTestClient } from './stripeTest.service.js';

function assertStudent(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (viewer.role !== 'STUDENT' || viewer.studentProfile?.studentType !== 'ADVISING')
    throw new AppError(403, 'Only Advising Students can pay');
}
const event = (type) => ({ type, at: new Date() });

// REQ-91: injected dependencies let isolated tests exercise the actual payment orchestration.
export function createPaymentService({
  stripe = createStripeTestClient(),
  context = paymentContext,
  transaction = (work) => Payment.db.transaction(work),
  publish = publishNotificationEvent,
} = {}) {
  // REQ-117
  function notify(payment, type, session) {
    return publish(
      {
        type,
        studentId: String(payment.student),
        resourceId: String(payment._id),
        transitionId: payment.status,
      },
      { session },
    );
  }
  async function owned(viewer, id) {
    assertStudent(viewer);
    const payment = await Payment.findOne({ _id: id, student: viewer._id });
    if (!payment) throw new AppError(404, 'Payment not found');
    return payment;
  }
  async function activate(payment, session) {
    const current = await Payment.findById(payment._id).session(session);
    if (['PAID', 'REFUNDED'].includes(current.status)) return current;
    if (current.status !== 'PAID_ACTIVATION_PENDING' && current.method !== 'WALLET')
      throw new AppError(409, 'A verified successful payment is required');
    const c = await context(current.student, current.request, session);
    return settle(current, c, session);
  }
  async function settle(current, c, session) {
    if (c.schedule.version !== current.scheduleVersion || c.request.totalCost !== current.amount)
      throw new AppError(409, 'The paid request changed. Activation requires reconciliation');
    await activateSettlement(
      c,
      {
        option: 'PAY_NOW',
        status: 'PAID',
        completeWorkflow: 'READY_TO_PROCESS',
      },
      session,
    );
    const result = await Payment.findOneAndUpdate(
      { _id: current._id, status: current.status },
      {
        $set: {
          status: 'PAID',
          inFlight: false,
          paidAt: current.paidAt,
          activatedAt: new Date(),
          activatedHours: c.request.requestedHours,
          addedCourses: c.missingIds,
        },
        $push: { events: event('ACTIVATED') },
      },
      { session, returnDocument: 'after' },
    );
    if (!result) throw new AppError(409, 'This payment changed');
    await notify(result, 'PAYMENT_COMPLETED', session);
    return result;
  }
  async function ensureCheckout(payment) {
    if (payment.stripeSessionId || payment.status !== 'PENDING') return payment;
    // Stripe may prune idempotency keys after 24 hours; never recreate an uncertain old session.
    if (Date.now() - new Date(payment.createdAt).getTime() > 23 * 60 * 60 * 1000)
      throw new AppError(
        409,
        'This interrupted payment needs administrator reconciliation; no new charge was started',
      );
    const session = await stripe.create(payment);
    if (
      !session.id?.startsWith('cs_test_') ||
      !session.url?.startsWith('https://checkout.stripe.com/')
    )
      throw new AppError(409, 'Invalid Stripe test checkout');
    await Payment.updateOne(
      { _id: payment._id, status: 'PENDING', stripeSessionId: null },
      { $set: { stripeSessionId: session.id, checkoutUrl: session.url } },
    );
    return Payment.findById(payment._id);
  }
  async function start(viewer, requestId, { method }, retryPaymentId = null) {
    assertStudent(viewer);
    if (method === 'STRIPE' && !env.STRIPE_SECRET_KEY)
      throw new AppError(503, 'Stripe Test Mode is not configured');
    let payment;
    try {
      payment = await transaction(async (session) => {
        const c = await context(viewer._id, requestId, session);
        if (await Payment.exists({ request: requestId, active: true }).session(session))
          throw new AppError(
            409,
            'A payment already exists. Check its status instead of paying again',
          );
        if (
          retryPaymentId &&
          (await Payment.exists({
            request: requestId,
            status: { $in: ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID'] },
          }).session(session))
        )
          throw new AppError(
            409,
            'An existing payment must be reconciled instead of charged again',
          );
        // REQ-93: consume each terminal gateway attempt once, in the new reservation transaction.
        // Appending an event preserves the original amount, outcome and entire audit history.
        if (retryPaymentId) {
          const previous = await Payment.findOneAndUpdate(
            {
              _id: retryPaymentId,
              student: viewer._id,
              request: requestId,
              method: 'STRIPE',
              status: { $in: ['FAILED', 'CANCELLED'] },
              active: false,
              inFlight: false,
              'events.type': { $ne: 'RETRIED' },
            },
            { $push: { events: event('RETRIED') } },
            { session, returnDocument: 'after' },
          );
          if (!previous)
            throw new AppError(409, 'This attempt was already retried or is no longer retryable');
        }
        const returnUrl = new URL('/approved-extra-hours/' + requestId, env.CLIENT_URL).href;
        const [created] = await Payment.create(
          [
            {
              student: viewer._id,
              request: requestId,
              term: c.term._id,
              schedule: c.schedule._id,
              scheduleVersion: c.schedule.version,
              originalWorkflow: c.student.studentProfile.workflowStatus,
              amount: c.request.totalCost,
              method,
              reference: 'PAY-' + randomUUID(),
              returnUrl,
              events: [event('STARTED'), ...(retryPaymentId ? [event('RETRY_STARTED')] : [])],
            },
          ],
          { session },
        );
        if (method === 'WALLET') {
          const student = await User.findOneAndUpdate(
            { _id: viewer._id, 'studentProfile.walletBalance': { $gte: created.amount } },
            { $inc: { 'studentProfile.walletBalance': -created.amount } },
            { session, returnDocument: 'after' },
          );
          if (!student) {
            const failed = await Payment.findOneAndUpdate(
              { _id: created._id },
              {
                $set: {
                  status: 'FAILED',
                  active: false,
                  inFlight: false,
                },
                $push: { events: event('INSUFFICIENT_WALLET_BALANCE') },
              },
              { session, returnDocument: 'after' },
            );
            if (!failed) throw new AppError(409, 'This payment changed');
            await notify(failed, 'PAYMENT_FAILED', session);
            return failed;
          }
          await WalletTransaction.create(
            [
              {
                student: viewer._id,
                type: 'DEBIT',
                amount: created.amount,
                reason: 'Approved extra-hours payment',
                relatedModel: 'Payment',
                relatedId: created._id,
                balanceAfter: student.studentProfile.walletBalance,
              },
            ],
            { session },
          );
          created.paidAt = new Date();
          // The wallet reservation and activation use the same validated transaction snapshot.
          return settle(created, c, session);
        }
        // Serialize against REQ-90 selection and against staff workflow changes before redirect.
        const reserved = await ExtraHoursRequest.findOneAndUpdate(
          {
            _id: c.request._id,
            __v: c.request.__v,
            settlementOption: 'PAY_NOW',
            settlementStatus: 'AWAITING_PAYMENT_CHOICE',
          },
          { $inc: { __v: 1 } },
          { session, returnDocument: 'after' },
        );
        if (!reserved) throw new AppError(409, 'The settlement choice changed');
        if (
          !(await moveAdvisingWorkflow(
            viewer._id,
            {
              from: [c.student.studentProfile.workflowStatus],
              to: 'AWAITING_PAYMENT_CHOICE',
              blockingStep: 'Complete extra-hours payment',
            },
            session,
          ))
        )
          throw new AppError(409, 'The advising workflow changed');
        return created;
      });
    } catch (error) {
      if (error.code === 11000)
        throw new AppError(409, 'A payment is already reserved. Check the existing payment');
      throw error;
    }
    return method === 'STRIPE' ? ensureCheckout(payment) : payment;
  }
  function verifySession(payment, session) {
    if (
      session.livemode !== false ||
      session.id !== payment.stripeSessionId ||
      session.client_reference_id !== String(payment._id) ||
      session.amount_total !== Math.round(payment.amount * 100) ||
      session.currency !== 'egp'
    )
      throw new AppError(409, 'Stripe payment identity or amount does not match');
  }
  async function closeUnpaid(payment, status) {
    return transaction(async (session) => {
      const closed = await Payment.findOneAndUpdate(
        { _id: payment._id, status: 'PENDING' },
        {
          $set: { status, active: false, inFlight: false },
          $push: { events: event(status) },
        },
        { session, returnDocument: 'after' },
      );
      if (closed) {
        // Restore only our payment lock; never replace another review/approval state.
        await moveAdvisingWorkflow(
          payment.student,
          {
            from: ['AWAITING_PAYMENT_CHOICE'],
            to: payment.originalWorkflow,
            blockingStep:
              payment.originalWorkflow === 'AWAITING_PAYMENT_CHOICE'
                ? 'Payment choice'
                : 'Advisor draft',
          },
          session,
        );
      }
      if (closed && status === 'FAILED') await notify(closed, 'PAYMENT_FAILED', session);
      return closed ?? Payment.findById(payment._id).session(session);
    });
  }
  async function reconcileRecord(payment, cancel = false, failed = false) {
    if (
      payment.method !== 'STRIPE' ||
      ['PAID', 'FAILED', 'CANCELLED', 'REFUNDED'].includes(payment.status)
    )
      return payment;
    if (payment.status === 'PAID_ACTIVATION_PENDING')
      return transaction((session) => activate(payment, session));
    payment = await ensureCheckout(payment);
    let session = await stripe.retrieve(payment.stripeSessionId);
    verifySession(payment, session);
    if ((cancel || failed) && session.status === 'open' && session.payment_status !== 'paid') {
      try {
        await stripe.expire(payment.stripeSessionId);
      } catch {
        // Expiry can race a successful payment. Re-fetch authoritative status before any release.
      }
      session = await stripe.retrieve(payment.stripeSessionId);
      verifySession(payment, session);
    }
    if (session.payment_status === 'paid') {
      const intent = session.payment_intent;
      if (
        !intent ||
        typeof intent !== 'object' ||
        intent.status !== 'succeeded' ||
        intent.livemode !== false ||
        intent.amount_received !== Math.round(payment.amount * 100) ||
        intent.currency !== 'egp'
      )
        throw new AppError(409, 'Stripe has not verified a matching successful payment');
      const captured = await Payment.findOneAndUpdate(
        { _id: payment._id, status: 'PENDING' },
        {
          $set: {
            status: 'PAID_ACTIVATION_PENDING',
            stripePaymentIntentId: intent.id,
            paidAt: new Date(),
          },
          $push: { events: event('PAYMENT_VERIFIED') },
        },
        { returnDocument: 'after' },
      );
      // Durable success is committed BEFORE activation. A failure retains the reservation.
      return transaction((dbSession) => activate(captured ?? payment, dbSession));
    }
    if (session.status === 'expired') {
      const gatewayFailed =
        failed || (!cancel && payment.events?.some((e) => e.type === 'GATEWAY_FAILED'));
      return closeUnpaid(payment, gatewayFailed ? 'FAILED' : 'CANCELLED');
    }
    return payment;
  }
  async function reconcile(viewer, id, cancel = false) {
    return reconcileRecord(await owned(viewer, id), cancel);
  }
  async function latest(viewer, requestId) {
    assertStudent(viewer);
    const request = await ExtraHoursRequest.exists({
      _id: requestId,
      student: viewer._id,
      decision: 'APPROVED',
    });
    if (!request) throw new AppError(404, 'Approved extra-hours request not found');
    return Payment.findOne({ request: requestId, student: viewer._id }).sort({
      createdAt: -1,
      _id: -1,
    });
  }
  async function webhook(event) {
    if (event.livemode !== false) throw new AppError(400, 'Only Stripe test events are accepted');
    if (
      ![
        'checkout.session.completed',
        'checkout.session.expired',
        'payment_intent.payment_failed',
      ].includes(event.type)
    )
      return;
    const id = event.data?.object?.metadata?.paymentId;
    if (!/^[a-f0-9]{24}$/i.test(id ?? '')) return;
    const payment = await Payment.findById(id);
    if (payment?.method !== 'STRIPE') return;
    if (event.type === 'payment_intent.payment_failed' && event.id) {
      await Payment.updateOne(
        { _id: payment._id, 'events.providerEventId': { $ne: event.id } },
        {
          $push: {
            events: {
              type: 'GATEWAY_FAILED',
              at: new Date(event.created * 1000),
              providerEventId: event.id,
            },
          },
        },
      );
    }
    return reconcileRecord(payment, false, event.type === 'payment_intent.payment_failed');
  }
  // REQ-93: an uncertain/open checkout must be reconciled, never charged again.
  async function retry(viewer, id) {
    const previous = await owned(viewer, id);
    if (
      previous.method !== 'STRIPE' ||
      !['FAILED', 'CANCELLED'].includes(previous.status) ||
      previous.active !== false ||
      previous.inFlight !== false ||
      previous.paidAt ||
      previous.activatedAt ||
      !previous.stripeSessionId ||
      previous.events.some((entry) => entry.type === 'RETRIED')
    )
      throw new AppError(
        409,
        'Only an unconsumed failed or cancelled gateway attempt can be retried',
      );
    const closed = await stripe.retrieve(previous.stripeSessionId);
    verifySession(previous, closed);
    if (closed.status !== 'expired' || closed.payment_status !== 'unpaid')
      throw new AppError(
        409,
        'The gateway attempt is not definitively closed. Check the existing payment',
      );
    return start(viewer, previous.request, { method: 'STRIPE' }, previous._id);
  }
  return { start, latest, reconcile, webhook, retry };
}
export const paymentService = createPaymentService();
