import { publishNotificationEvent } from './notificationPublisher.service.js';
import { ROLES } from '../constants/enums.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { WalletTransaction } from '../models/WalletTransaction.js';
import { AppError } from '../utils/AppError.js';
import { moveAdvisingWorkflow } from './workflow.service.js';

const settled = ['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'];
const editable = ['DRAFT', 'REOPENED', 'READY_TO_PROCESS', 'DEFERRED_TO_NEXT_INSTALLMENT'];

function manualReview() {
  return new AppError(409, 'This schedule requires manual review before reversal');
}

async function reversalContext(resource, id, session) {
  const isRefund = resource === 'payments';
  const Model = isRefund ? Payment : DeferredCharge;
  const status = isRefund ? 'PAID' : 'OUTSTANDING';
  const requestStatus = isRefund ? 'PAID' : 'DEFERRED_TO_NEXT_INSTALLMENT';
  const reversedStatus = isRefund ? 'REFUNDED' : 'CANCELLED';

  const record = await Model.findById(id).session(session);
  if (!record) throw new AppError(404, 'Financial record not found');
  if (record.status !== status || !record.activatedAt)
    throw new AppError(409, 'This charge is not eligible for reversal');

  const request = await ExtraHoursRequest.findOne({
    _id: record.request,
    student: record.student,
    term: record.term,
    schedule: record.schedule,
    decision: 'APPROVED',
    settlementStatus: requestStatus,
    settlementOption: record.settlementOption,
  })
    .select('+reversalRequest')
    .session(session);
  if (!request) throw new AppError(409, 'The approved request is not eligible for reversal');

  if (!(await AcademicTerm.exists({ _id: record.term, isCurrent: true }).session(session)))
    throw manualReview();

  const schedule = await StudentSchedule.findOne({
    _id: record.schedule,
    student: record.student,
    term: record.term,
    processedAt: null,
  }).session(session);
  const student = await User.findById(record.student).session(session);
  const workflow = student?.studentProfile?.workflowStatus;
  if (!schedule || !editable.includes(workflow)) throw manualReview();

  const courseIds = new Set(record.addedCourses.map(String));
  const additions = schedule.items.filter((item) => courseIds.has(String(item.course)));
  // Legacy settlements store the pre-activation version. Subsequent edits break provenance.
  if (
    (courseIds.size && schedule.version !== record.scheduleVersion + 1) ||
    additions.length !== courseIds.size ||
    additions.some((item) => item.slots.length)
  )
    throw manualReview();

  if (
    await ExtraHoursRequest.exists({
      _id: { $ne: request._id },
      student: record.student,
      term: record.term,
      settlementStatus: { $in: settled },
      'courses.course': { $in: record.addedCourses },
    }).session(session)
  )
    throw manualReview();

  if (
    await Payment.exists({
      student: record.student,
      term: record.term,
      inFlight: true,
    }).session(session)
  )
    throw manualReview();

  return {
    isRefund,
    Model,
    status,
    requestStatus,
    reversedStatus,
    record,
    request,
    schedule,
    student,
    workflow,
  };
}

function staffOnly(viewer) {
  if (![ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer?.role))
    throw new AppError(403, 'Only Coordinators and Administrators can review reversals');
}

// REQ-120: notify Coordinators on submission, with no balance or schedule change.
export async function requestFinancialReversal(viewer, id, { reason }) {
  if (viewer?.role !== ROLES.ADVISOR || !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(403, 'Only Advisors in the advising system can request a reversal');
  return ExtraHoursRequest.db.transaction(async (session) => {
    const request = await ExtraHoursRequest.findById(id)
      .select('+reversalRequest')
      .session(session);
    const student =
      request &&
      (await User.findOne({
        _id: request.student,
        role: ROLES.STUDENT,
        isActive: true,
        'studentProfile.studentType': 'ADVISING',
        'studentProfile.assignedAdvisor': viewer._id,
      }).session(session));
    if (!student) throw new AppError(404, 'Extra-hours request not found');
    if (request.reversalRequest?.status === 'PENDING')
      throw new AppError(409, 'A reversal request is already pending');
    const resource = request.settlementStatus === 'PAID' ? 'payments' : 'deferred-charges';
    const model = resource === 'payments' ? Payment : DeferredCharge;
    const record = await model
      .findOne({
        request: id,
        student: student._id,
        status: resource === 'payments' ? 'PAID' : 'OUTSTANDING',
      })
      .session(session);
    if (!record) throw new AppError(409, 'This request has no charge eligible for reversal');
    await reversalContext(resource, record._id, session);
    const updated = await ExtraHoursRequest.findOneAndUpdate(
      { _id: id, __v: request.__v, 'reversalRequest.status': { $ne: 'PENDING' } },
      {
        $set: {
          reversalRequest: {
            resource,
            record: record._id,
            advisor: viewer._id,
            reason,
            submittedAt: new Date(),
            status: 'PENDING',
          },
        },
        $inc: { __v: 1 },
      },
      { session, returnDocument: 'after', runValidators: true },
    ).select('+reversalRequest');
    if (!updated) throw new AppError(409, 'This request changed. Reload it and try again');
    await publishNotificationEvent(
      {
        type: 'FINANCIAL_REVERSAL_SUBMITTED',
        studentId: String(student._id),
        resourceId: String(record._id),
        financialResource: resource,
        transitionId: String(updated.reversalRequest._id),
      },
      { session },
    );
    return updated.reversalRequest;
  });
}

export async function listPendingReversals(viewer) {
  staffOnly(viewer);
  return ExtraHoursRequest.find({ 'reversalRequest.status': 'PENDING' })
    .select('student reversalRequest')
    .populate('student', 'fullName studentProfile.studentId')
    .sort({ 'reversalRequest.submittedAt': 1 })
    .lean();
}

export async function declineReversal(viewer, resource, id, { reason, reversalRequestId }) {
  staffOnly(viewer);
  const request = await ExtraHoursRequest.findOneAndUpdate(
    {
      'reversalRequest._id': reversalRequestId,
      'reversalRequest.record': id,
      'reversalRequest.resource': resource,
      'reversalRequest.status': 'PENDING',
    },
    {
      $set: {
        'reversalRequest.status': 'DECLINED',
        'reversalRequest.resolvedBy': viewer._id,
        'reversalRequest.resolvedAt': new Date(),
        'reversalRequest.resolutionReason': reason,
      },
      $inc: { __v: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  ).select('+reversalRequest');
  if (!request) throw new AppError(409, 'This reversal request is no longer pending');
  return request.reversalRequest;
}

// REQ-102: one staff action records cancellation and atomically reverses the settlement.
export async function reverseFinancialRecord(viewer, resource, id, { reason, reversalRequestId }) {
  if (![ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer?.role))
    throw new AppError(403, 'Only Coordinators and Administrators can reverse charges');

  return ExtraHoursRequest.db.transaction(async (session) => {
    const context = await reversalContext(resource, id, session);
    const {
      isRefund,
      Model,
      status,
      requestStatus,
      reversedStatus,
      record,
      request,
      schedule,
      student,
      workflow,
    } = context;
    if (
      reversalRequestId &&
      (request.reversalRequest?.status !== 'PENDING' ||
        String(request.reversalRequest._id) !== reversalRequestId)
    )
      throw new AppError(409, 'This reversal request is no longer pending');
    const at = new Date();
    const updated = await ExtraHoursRequest.updateOne(
      { _id: request._id, settlementStatus: requestStatus },
      {
        $set: {
          settlementStatus: reversedStatus,
          ...(request.reversalRequest?.status === 'PENDING' && {
            'reversalRequest.status': 'COMPLETED',
            'reversalRequest.resolvedBy': viewer._id,
            'reversalRequest.resolvedAt': at,
            'reversalRequest.resolutionReason': reason,
          }),
        },
        $inc: { __v: 1 },
        $push: {
          history: {
            action: reversedStatus,
            actor: viewer._id,
            occurredAt: at,
            decision: request.decision,
            settlementStatus: reversedStatus,
            responseNote: reason,
          },
        },
      },
      { session, runValidators: true },
    );
    if (!updated.modifiedCount) throw new AppError(409, 'The request changed during reversal');

    const scheduleUpdate = await StudentSchedule.updateOne(
      { _id: schedule._id, version: schedule.version, processedAt: null },
      {
        $pull: { items: { course: { $in: record.addedCourses } } },
        $inc: { version: 1 },
      },
      { session },
    );
    if (!scheduleUpdate.modifiedCount) throw manualReview();

    const moved = await moveAdvisingWorkflow(
      student._id,
      { from: [workflow], to: 'DRAFT', blockingStep: 'Review schedule after charge reversal' },
      session,
    );
    if (!moved) throw manualReview();

    let walletTransaction;
    if (isRefund) {
      const owner = await User.findOneAndUpdate(
        { _id: student._id },
        { $inc: { 'studentProfile.walletBalance': record.amount } },
        { session, returnDocument: 'after' },
      );
      [walletTransaction] = await WalletTransaction.create(
        [
          {
            student: owner._id,
            type: 'CREDIT',
            amount: record.amount,
            reason: 'Extra-hours payment refund',
            relatedModel: 'Payment',
            relatedId: record._id,
            balanceAfter: owner.studentProfile.walletBalance,
          },
        ],
        { session },
      );
    }

    const result = await Model.updateOne(
      { _id: record._id, status },
      {
        $set: { status: reversedStatus },
        $push: {
          events: {
            type: reversedStatus,
            at,
            actor: viewer._id,
            reason,
            ...(walletTransaction && { walletTransaction: walletTransaction._id }),
          },
        },
      },
      { session, runValidators: true },
    );
    if (!result.modifiedCount) throw new AppError(409, 'The charge changed during reversal');
    // REQ-117
    await publishNotificationEvent(
      {
        type: isRefund ? 'REFUND_COMPLETED' : 'DEFERRED_CHARGE_CANCELLED',
        studentId: String(record.student),
        resourceId: String(record._id),
        transitionId: reversedStatus,
      },
      { session },
    );
    return { _id: record._id, status: reversedStatus };
  });
}

// REQ-120: this focused list includes students reassigned after the original submission.
export async function listAdvisorReversals(viewer) {
  if (viewer?.role !== ROLES.ADVISOR || !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(403, 'Only Advisors in the advising system can request a reversal');
  const students = await User.find({
    role: ROLES.STUDENT,
    isActive: true,
    'studentProfile.studentType': 'ADVISING',
    'studentProfile.assignedAdvisor': viewer._id,
  }).distinct('_id');
  return ExtraHoursRequest.find({
    student: { $in: students },
    decision: 'APPROVED',
    settlementStatus: { $in: settled },
  })
    .select('student settlementStatus totalCost reversalRequest')
    .populate('student', 'fullName studentProfile.studentId')
    .sort({ updatedAt: -1 })
    .lean();
}
