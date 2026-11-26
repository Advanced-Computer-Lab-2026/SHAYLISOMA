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

// REQ-102: one staff action records cancellation and atomically reverses the settlement.
export async function reverseFinancialRecord(viewer, resource, id, { reason }) {
  if (![ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer?.role))
    throw new AppError(403, 'Only Coordinators and Administrators can reverse charges');

  const isRefund = resource === 'payments';
  const Model = isRefund ? Payment : DeferredCharge;
  const status = isRefund ? 'PAID' : 'OUTSTANDING';
  const requestStatus = isRefund ? 'PAID' : 'DEFERRED_TO_NEXT_INSTALLMENT';
  const reversedStatus = isRefund ? 'REFUNDED' : 'CANCELLED';

  return Model.db.transaction(async (session) => {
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
    }).session(session);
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

    const at = new Date();
    const updated = await ExtraHoursRequest.updateOne(
      { _id: request._id, settlementStatus: requestStatus },
      {
        $set: { settlementStatus: reversedStatus },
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
    return { _id: record._id, status: reversedStatus };
  });
}
