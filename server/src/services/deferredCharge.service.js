import { publishNotificationEvent } from './notificationPublisher.service.js';
import { createHash, randomUUID } from 'node:crypto';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { UniversityInstallment } from '../models/UniversityInstallment.js';
import { Payment } from '../models/Payment.js';
import { AppError } from '../utils/AppError.js';
import { settlementContext } from './paymentEligibility.service.js';
import { activateSettlement } from './settlementActivation.service.js';
import { nextEligibleInstallment } from './installmentReference.service.js';

function assertStudent(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (viewer.role !== 'STUDENT' || viewer.studentProfile?.studentType !== 'ADVISING')
    throw new AppError(403, 'Only Advising Students can confirm deferral');
}
function previewVersion(context, installment) {
  // Staleness check only, not authorization: confirmation independently resolves all values.
  return createHash('sha256')
    .update(
      JSON.stringify([
        String(context.student._id),
        String(context.request._id),
        context.request.__v,
        context.schedule.version,
        context.request.totalCost,
        String(installment._id),
        installment.reference,
        new Date(installment.dueAt).toISOString(),
        installment.__v,
      ]),
    )
    .digest('hex');
}
// REQ-92: this service imports neither wallet writes nor Stripe operations.
export function createDeferredChargeService({
  transaction = (work) => DeferredCharge.db.transaction(work),
  publish = publishNotificationEvent,
  clock = () => new Date(),
} = {}) {
  async function resolve(viewer, requestId, now, session = null) {
    assertStudent(viewer);
    const c = await settlementContext(viewer._id, requestId, session, 'NEXT_INSTALLMENT');
    const payment = await Payment.exists({
      $or: [
        { request: requestId, active: true },
        { request: requestId, status: { $in: ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID'] } },
        { student: viewer._id, term: c.term._id, inFlight: true },
      ],
    }).session(session);
    if (payment)
      throw new AppError(
        409,
        'An existing payment reserves this settlement. Reconcile or cancel it before deferring',
      );
    if (await DeferredCharge.exists({ request: requestId }).session(session))
      throw new AppError(409, 'A deferred charge already exists for this request');
    const installment = await nextEligibleInstallment(viewer._id, now, session);
    return { c, installment, previewVersion: previewVersion(c, installment) };
  }
  async function preview(viewer, requestId) {
    const result = await resolve(viewer, requestId, clock());
    return {
      installment: {
        _id: result.installment._id,
        reference: result.installment.reference,
        dueAt: result.installment.dueAt,
      },
      amount: result.c.request.totalCost,
      currency: 'EGP',
      previewVersion: result.previewVersion,
    };
  }
  async function confirm(viewer, requestId, input) {
    assertStudent(viewer);
    try {
      return await transaction(async (session) => {
        const confirmedAt = clock();
        const {
          c,
          installment,
          previewVersion: version,
        } = await resolve(viewer, requestId, confirmedAt, session);
        if (String(installment._id) !== input.installmentId || version !== input.previewVersion)
          throw new AppError(
            409,
            'The installment or approved request changed. Refresh the preview before confirming',
          );
        // Lock the supplied record against concurrent eligibility/reference/date updates.
        const locked = await UniversityInstallment.findOneAndUpdate(
          {
            _id: installment._id,
            student: viewer._id,
            reference: installment.reference,
            dueAt: installment.dueAt,
            isEligibleForDeferral: true,
            __v: installment.__v,
          },
          { $inc: { __v: 1 } },
          { session, returnDocument: 'after' },
        );
        if (!locked) throw new AppError(409, 'The installment changed. Refresh the preview');
        const [charge] = await DeferredCharge.create(
          [
            {
              student: viewer._id,
              request: requestId,
              term: c.term._id,
              installment: installment._id,
              installmentReference: installment.reference,
              installmentDueAt: installment.dueAt,
              reference: 'DEF-' + randomUUID(),
              amount: c.request.totalCost,
              currency: 'EGP',
              settlementOption: 'NEXT_INSTALLMENT',
              confirmedAt,
              status: 'OUTSTANDING',
              schedule: c.schedule._id,
              scheduleVersion: c.schedule.version,
              activatedAt: confirmedAt,
              activatedHours: c.request.requestedHours,
              addedCourses: c.missingIds,
              events: [
                { type: 'CONFIRMED', at: confirmedAt },
                { type: 'ACTIVATED', at: confirmedAt },
              ],
            },
          ],
          { session },
        );
        await activateSettlement(
          c,
          {
            option: 'NEXT_INSTALLMENT',
            status: 'DEFERRED_TO_NEXT_INSTALLMENT',
            completeWorkflow: 'DEFERRED_TO_NEXT_INSTALLMENT',
          },
          session,
        );
        // REQ-117
        await publish(
          {
            type: 'DEFERRED_CHARGE_CREATED',
            studentId: String(charge.student),
            resourceId: String(charge._id),
            transitionId: 'confirmed',
          },
          { session },
        );
        return charge;
      });
    } catch (error) {
      if (error.code === 11000)
        throw new AppError(409, 'A deferred charge already exists. Reload the request');
      throw error;
    }
  }
  return { preview, confirm };
}
export const deferredChargeService = createDeferredChargeService();
