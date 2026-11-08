import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { AppError } from '../utils/AppError.js';

function assertStudent(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (viewer.role !== 'STUDENT' || viewer.studentProfile?.studentType !== 'ADVISING')
    throw new AppError(403, 'Only Advising Students can access settlement documents');
}
function validDate(value) {
  return Boolean(value) && Number.isFinite(new Date(value).getTime());
}
function base(viewer, record) {
  if (
    !Number.isFinite(record.amount) ||
    record.amount <= 0 ||
    record.currency !== 'EGP' ||
    !record.reference
  )
    throw new AppError(409, 'The stored settlement record is incomplete');
  return {
    _id: record._id,
    student: { fullName: viewer.fullName, studentId: viewer.studentProfile.studentId },
    request: record.request,
    reference: record.reference,
    amount: record.amount,
    currency: record.currency,
    status: record.status,
  };
}
function receipt(viewer, record) {
  if (record.status !== 'PAID' || !validDate(record.paidAt) || !validDate(record.activatedAt))
    throw new AppError(409, 'A completed paid payment is required for a receipt');
  const reference = record.method === 'STRIPE' ? record.stripePaymentIntentId : record.reference;
  if (!['WALLET', 'STRIPE'].includes(record.method) || !reference)
    throw new AppError(409, 'The stored payment method or transaction reference is incomplete');
  return {
    ...base(viewer, record),
    kind: 'PAID_RECEIPT',
    resource: 'payments',
    title: 'Payment receipt',
    method: record.method,
    transactionReference: reference,
    paidAt: record.paidAt,
  };
}
function confirmation(viewer, record) {
  if (
    record.status !== 'OUTSTANDING' ||
    !validDate(record.confirmedAt) ||
    !validDate(record.activatedAt) ||
    !record.installment ||
    !record.installmentReference ||
    !validDate(record.installmentDueAt)
  )
    throw new AppError(409, 'A completed outstanding deferral is required for confirmation');
  // REQ-94: reference and due date are the confirmation-time snapshots, not mutable billing data.
  return {
    ...base(viewer, record),
    kind: 'DEFERRED_CONFIRMATION',
    resource: 'deferred-charges',
    title: 'Deferred-payment confirmation',
    confirmedAt: record.confirmedAt,
    installment: {
      _id: record.installment,
      reference: record.installmentReference,
      dueAt: record.installmentDueAt,
    },
  };
}
// REQ-94: only persisted financial records determine eligibility and document contents.
export async function getPaymentReceipt(viewer, id) {
  assertStudent(viewer);
  const record = await Payment.findOne({ _id: id, student: viewer._id });
  if (!record) throw new AppError(404, 'Payment document not found');
  return receipt(viewer, record);
}
export async function getDeferredConfirmation(viewer, id) {
  assertStudent(viewer);
  const record = await DeferredCharge.findOne({ _id: id, student: viewer._id });
  if (!record) throw new AppError(404, 'Deferred confirmation not found');
  return confirmation(viewer, record);
}
// REQ-94: a single completed document for the existing request page, not a history listing.
export async function getRequestDocument(viewer, requestId) {
  assertStudent(viewer);
  if (!(await ExtraHoursRequest.exists({ _id: requestId, student: viewer._id })))
    throw new AppError(404, 'Request document not found');
  const paid = await Payment.findOne({ request: requestId, student: viewer._id, status: 'PAID' });
  const deferred = await DeferredCharge.findOne({
    request: requestId,
    student: viewer._id,
    status: 'OUTSTANDING',
  });
  if (paid && deferred)
    throw new AppError(409, 'Conflicting settlement records require reconciliation');
  if (paid) return receipt(viewer, paid);
  if (deferred) return confirmation(viewer, deferred);
  throw new AppError(404, 'No completed settlement document is available');
}
