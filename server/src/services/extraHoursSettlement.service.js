import { DeferredCharge } from '../models/DeferredCharge.js';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { WalletTransaction } from '../models/WalletTransaction.js';
import { Payment } from '../models/Payment.js';
import { AppError } from '../utils/AppError.js';
import { recomputeWorkflowStatus } from './workflow.service.js';
import { validateBachelorCompanions } from './advisingSchedule.service.js';
import { createCheckout, stripeRequest, assertPaidCheckout } from './paymentGateway.service.js';

function assertStudent(viewer) {
  if (viewer?.role !== 'STUDENT' || viewer.studentProfile?.studentType !== 'ADVISING')
    throw new AppError(403, 'Only Advising Students can settle their own approved requests');
}
async function ownedRequest(viewer, id, session = null) {
  assertStudent(viewer);
  const request = await ExtraHoursRequest.findOne({
    _id: id,
    student: viewer._id,
    decision: 'APPROVED',
  }).session(session);
  if (!request) throw new AppError(404, 'Approved extra-hours request not found');
  return request;
}
function assertUnsettled(request) {
  if (request.settlementStatus !== 'AWAITING_PAYMENT_CHOICE')
    throw new AppError(409, 'This request has already been settled');
}
async function assertPayable(request, session) {
  assertUnsettled(request);
  if (
    await Payment.exists({
      student: request.student,
      request: { $ne: request._id },
      status: 'PENDING',
    }).session(session)
  )
    throw new AppError(
      409,
      'Complete the existing gateway payment before settling another request',
    );
  const term = await AcademicTerm.findOne({ _id: request.term, isCurrent: true }).session(session);
  if (!term) throw new AppError(409, 'This request is not for the current term');
  if (term.advisingDeadline && new Date() > term.advisingDeadline)
    throw new AppError(409, 'The advising deadline has passed');
  const schedule = await StudentSchedule.findOne({
    _id: request.schedule,
    student: request.student,
    term: request.term,
    processedAt: null,
  }).session(session);
  if (!schedule || schedule.version !== request.scheduleVersion)
    throw new AppError(
      409,
      'The approved schedule changed. Ask the Coordinator to review a new request',
    );
  if (!Number.isFinite(request.totalCost) || request.totalCost <= 0)
    throw new AppError(409, 'The approved cost is invalid');
}

// REQ-91/92: called only inside the same transaction as the debit or deferred charge.
export async function activateRequest(request, status, session) {
  const schedule = await StudentSchedule.findOne({
    _id: request.schedule,
    student: request.student,
    term: request.term,
    processedAt: null,
  }).session(session);
  if (!schedule) throw new AppError(409, 'The advising draft is no longer available');
  const ids = new Set(schedule.items.map((item) => String(item.course)));
  const items = schedule.items.map((item) => ({ course: item.course, slots: item.slots }));
  for (const line of request.courses) {
    if (!ids.has(String(line.course))) {
      items.push({ course: line.course, slots: [] });
      ids.add(String(line.course));
    }
  }
  const courses = await Course.find({ _id: { $in: [...ids] } }).session(session);
  if (courses.length !== ids.size) throw new AppError(409, 'An approved course no longer exists');
  if (schedule.bachelorProject) validateBachelorCompanions(courses);
  const previous = await ExtraHoursRequest.find({
    student: request.student,
    term: request.term,
    _id: { $ne: request._id },
    decision: 'APPROVED',
    settlementStatus: { $in: ['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'] },
  }).session(session);
  if (
    previous.some((other) =>
      other.courses.some((line) =>
        request.courses.some((candidate) => String(candidate.course) === String(line.course)),
      ),
    )
  )
    throw new AppError(409, 'These courses already have an active extra-hours approval');
  const extra =
    request.requestedHours + previous.reduce((sum, other) => sum + other.requestedHours, 0);
  const hours = courses.reduce((sum, course) => sum + course.creditHours, 0);
  if (
    hours >
    Math.min(request.eligibility.maximumTotalHours, request.eligibility.standardAllowance + extra)
  )
    throw new AppError(409, 'The current draft exceeds the approved credit-hour limit');
  const changed = await StudentSchedule.updateOne(
    { _id: schedule._id, version: schedule.version, processedAt: null },
    { $set: { items }, $inc: { version: 1 } },
    { session },
  );
  if (changed.modifiedCount !== 1)
    throw new AppError(409, 'The draft changed. Reload and try again');
  const settled = await ExtraHoursRequest.updateOne(
    { _id: request._id, settlementStatus: 'AWAITING_PAYMENT_CHOICE' },
    {
      $set: {
        settlementStatus: status,
        settlementOption: status === 'PAID' ? 'PAY_NOW' : 'NEXT_INSTALLMENT',
      },
    },
    { session },
  );
  if (settled.modifiedCount !== 1) throw new AppError(409, 'This request was already settled');
  await recomputeWorkflowStatus(request.student, session);
}

// REQ-90/91: selecting wallet confirms Pay Now only when the complete debit succeeds.
export async function payWithWallet(viewer, id) {
  await mongoose.connection.transaction(async (session) => {
    const request = await ownedRequest(viewer, id, session);
    if (request.settlementStatus === 'PAID') {
      const existing = await Payment.findOne({
        request: id,
        method: 'WALLET',
        status: 'SUCCEEDED',
      }).session(session);
      if (existing) return;
    }
    await assertPayable(request, session);
    if (await Payment.exists({ request: id }).session(session))
      throw new AppError(409, 'A gateway payment is already reserved for this request');
    const student = await User.findOneAndUpdate(
      {
        _id: viewer._id,
        isActive: true,
        'studentProfile.walletBalance': { $gte: request.totalCost },
      },
      { $inc: { 'studentProfile.walletBalance': -request.totalCost } },
      { session, returnDocument: 'after' },
    );
    if (!student)
      throw new AppError(
        409,
        'Insufficient wallet balance. The full amount must be paid using one method',
      );
    const [payment] = await Payment.create(
      [
        {
          student: viewer._id,
          request: id,
          amount: request.totalCost,
          method: 'WALLET',
          status: 'SUCCEEDED',
          paidAt: new Date(),
        },
      ],
      { session },
    );
    await WalletTransaction.create(
      [
        {
          student: viewer._id,
          type: 'DEBIT',
          amount: request.totalCost,
          reason: 'Approved extra-hours payment',
          relatedModel: 'Payment',
          relatedId: payment._id,
          balanceAfter: student.studentProfile.walletBalance,
        },
      ],
      { session },
    );
    await activateRequest(request, 'PAID', session);
  });
  return settlementDetails(viewer, id);
}

// REQ-90/91: reserve one payment method before creating an external Checkout Session.
export async function startGateway(viewer, id) {
  if (!process.env.STRIPE_SECRET_KEY?.startsWith('sk_test_'))
    throw new AppError(503, 'Stripe test checkout is not configured. Contact the administrator');
  let payment;
  await mongoose.connection.transaction(async (session) => {
    const request = await ownedRequest(viewer, id, session);
    await assertPayable(request, session);
    payment = await Payment.findOne({ request: id }).session(session);
    if (payment && (payment.method !== 'STRIPE' || payment.status !== 'PENDING'))
      throw new AppError(409, 'This request already has a payment');
    if (!payment)
      [payment] = await Payment.create(
        [{ student: viewer._id, request: id, amount: request.totalCost, method: 'STRIPE' }],
        { session },
      );
    await ExtraHoursRequest.updateOne(
      { _id: id, settlementStatus: 'AWAITING_PAYMENT_CHOICE' },
      { $set: { settlementOption: 'PAY_NOW' } },
      { session },
    );
    await recomputeWorkflowStatus(viewer._id, session);
  });
  const checkout = payment.gatewaySessionId
    ? await stripeRequest('/' + encodeURIComponent(payment.gatewaySessionId))
    : await createCheckout(payment);
  if (checkout.livemode !== false) throw new AppError(409, 'Only test checkout is supported');
  await Payment.updateOne(
    { _id: payment._id, status: 'PENDING' },
    { $set: { gatewaySessionId: checkout.id } },
  );
  if (checkout.payment_status === 'paid')
    return { ...(await confirmGateway(viewer, id)), url: null };
  if (checkout.status !== 'open' || !checkout.url)
    throw new AppError(409, 'This checkout has expired. Contact the Coordinator');
  return { url: checkout.url };
}

// REQ-91: neither redirects nor client-supplied success flags can activate courses.
export async function confirmGateway(viewer, id) {
  await ownedRequest(viewer, id);
  const payment = await Payment.findOne({ request: id, student: viewer._id, method: 'STRIPE' });
  if (!payment?.gatewaySessionId) throw new AppError(409, 'No gateway checkout has been created');
  if (payment.status === 'SUCCEEDED') return settlementDetails(viewer, id);
  const checkout = await stripeRequest('/' + encodeURIComponent(payment.gatewaySessionId));
  if (!assertPaidCheckout(checkout, payment))
    throw new AppError(409, 'Payment has not succeeded. No extra hours have been activated');
  await mongoose.connection.transaction(async (session) => {
    const request = await ownedRequest(viewer, id, session);
    const changed = await Payment.updateOne(
      { _id: payment._id, status: 'PENDING' },
      { $set: { status: 'SUCCEEDED', paidAt: new Date() } },
      { session },
    );
    if (!changed.modifiedCount) return;
    await activateRequest(request, 'PAID', session);
  });
  return settlementDetails(viewer, id);
}

// REQ-90/92: confirmation creates the obligation and activates courses in one transaction.
export async function deferToInstallment(viewer, id) {
  await mongoose.connection.transaction(async (session) => {
    const request = await ownedRequest(viewer, id, session);
    if (request.settlementStatus === 'DEFERRED_TO_NEXT_INSTALLMENT') {
      const existing = await DeferredCharge.exists({ request: id, student: viewer._id }).session(
        session,
      );
      if (existing) return;
    }
    await assertPayable(request, session);
    if (await Payment.exists({ request: id }).session(session))
      throw new AppError(
        409,
        'A payment is already reserved for this request. It cannot also be deferred',
      );
    // Lock the shared request before inserting, so simultaneous confirmations retry cleanly.
    const claimed = await ExtraHoursRequest.updateOne(
      { _id: id, settlementStatus: 'AWAITING_PAYMENT_CHOICE' },
      { $set: { settlementOption: 'NEXT_INSTALLMENT' } },
      { session },
    );
    if (claimed.matchedCount !== 1) throw new AppError(409, 'This request was already settled');
    await DeferredCharge.create(
      [
        {
          student: viewer._id,
          request: id,
          amount: request.totalCost,
          status: 'OUTSTANDING',
          installment: 'NEXT_UNIVERSITY_INSTALLMENT',
        },
      ],
      { session },
    );
    await activateRequest(request, 'DEFERRED_TO_NEXT_INSTALLMENT', session);
  });
  return settlementDetails(viewer, id);
}

export async function settlementDetails(viewer, id) {
  const request = await ownedRequest(viewer, id);
  const payment = await Payment.findOne({ request: id, student: viewer._id });
  const student = await User.findById(viewer._id).select('studentProfile.walletBalance');
  const deferredCharge = await DeferredCharge.findOne({ request: id, student: viewer._id });
  return { request, payment, deferredCharge, balance: student?.studentProfile.walletBalance ?? 0 };
}
