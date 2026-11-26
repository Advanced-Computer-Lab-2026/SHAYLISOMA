import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import mongoose from 'mongoose';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { User } from '../models/User.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { parsePagination } from '../utils/query.js';
import { financialRecordCriteria } from './financialRecordCriteria.service.js';
import { AppError } from '../utils/AppError.js';

// REQ-101: detail-only projections never widen the existing history/list response.
const detailFields = {
  createdAt: 1,
  activatedAt: 1,
  activatedHours: 1,
  addedCourses: 1,
  events: {
    $map: {
      input: { $ifNull: ['$events', []] },
      as: 'event',
      in: {
        type: '$$event.type',
        at: '$$event.at',
        reason: '$$event.reason',
        actor: '$$event.actor',
        walletTransaction: '$$event.walletTransaction',
      },
    },
  },
};
async function listRecords(filter, query, criteria = [], details = false) {
  const { page, limit, skip } = parsePagination(query);
  // REQ-97/98: project only public financial information, before combining the collections.
  // A single union/facet sorts and paginates the combined list, not each collection separately.
  const [result] = await Payment.aggregate([
    { $match: filter },
    {
      $project: {
        _id: 1,
        student: 1,
        request: 1,
        amount: 1,
        currency: 1,
        settlementOption: 1,
        status: 1,
        kind: { $literal: 'PAYMENT' },
        method: 1,
        recordReference: '$reference',
        reference: { $ifNull: ['$stripePaymentIntentId', '$reference'] },
        relevantAt: { $ifNull: ['$paidAt', '$createdAt'] },
        dateKind: { $cond: [{ $ifNull: ['$paidAt', false] }, 'PAYMENT_DATE', 'ATTEMPT_DATE'] },
        ...(details ? { ...detailFields, paidAt: 1 } : {}),
      },
    },
    {
      $unionWith: {
        coll: DeferredCharge.collection.name,
        pipeline: [
          { $match: filter },
          {
            $project: {
              _id: 1,
              student: 1,
              request: 1,
              amount: 1,
              currency: 1,
              settlementOption: 1,
              status: 1,
              kind: { $literal: 'DEFERRED_CHARGE' },
              method: { $literal: null },
              recordReference: '$reference',
              reference: '$reference',
              relevantAt: '$confirmedAt',
              dateKind: { $literal: 'CONFIRMATION_DATE' },
              ...(details
                ? {
                    ...detailFields,
                    confirmedAt: 1,
                    installment: 1,
                    installmentReference: 1,
                    installmentDueAt: 1,
                  }
                : {}),
            },
          },
        ],
      },
    },
    // REQ-99/100: staff criteria apply to the combined records BEFORE counts and paging.
    ...criteria,
    // Source kind breaks ties even if two collections happen to contain the same Mongo _id.
    { $sort: { relevantAt: -1, _id: -1, kind: 1 } },
    {
      $facet: {
        data: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: User.collection.name,
              let: { studentId: '$student' },
              pipeline: [
                { $match: { $expr: { $eq: ['$_id', '$$studentId'] } } },
                { $project: { _id: 1, fullName: 1, 'studentProfile.studentId': 1 } },
              ],
              as: 'studentIdentity',
            },
          },
          {
            $set: {
              student: {
                _id: '$student',
                fullName: { $ifNull: [{ $arrayElemAt: ['$studentIdentity.fullName', 0] }, null] },
                studentId: {
                  $ifNull: [
                    { $arrayElemAt: ['$studentIdentity.studentProfile.studentId', 0] },
                    null,
                  ],
                },
              },
            },
          },
          { $project: { studentIdentity: 0 } },
          ...(details
            ? [
                {
                  $lookup: {
                    from: ExtraHoursRequest.collection.name,
                    let: {
                      requestId: '$request',
                      recordId: '$_id',
                      resource: {
                        $cond: [{ $eq: ['$kind', 'PAYMENT'] }, 'payments', 'deferred-charges'],
                      },
                    },
                    pipeline: [
                      {
                        $match: {
                          $expr: {
                            $and: [
                              { $eq: ['$_id', '$$requestId'] },
                              { $eq: ['$reversalRequest.record', '$$recordId'] },
                              { $eq: ['$reversalRequest.resource', '$$resource'] },
                            ],
                          },
                        },
                      },
                      { $project: { reversalRequest: 1, _id: 0 } },
                    ],
                    as: 'reversalDetails',
                  },
                },
                {
                  $set: {
                    reversalRequest: { $arrayElemAt: ['$reversalDetails.reversalRequest', 0] },
                  },
                },
                { $project: { reversalDetails: 0 } },
              ]
            : []),
        ],
        total: [{ $count: 'value' }],
      },
    },
  ]);
  return { data: result?.data ?? [], meta: { page, limit, total: result?.total?.[0]?.value ?? 0 } };
}
// REQ-97: owner scope is applied to BOTH source collections before any lookup or pagination.
export async function listMyFinancialHistory(viewer, query = {}) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (
    viewer.role !== ROLES.STUDENT ||
    viewer.studentProfile?.studentType !== STUDENT_TYPES.ADVISING
  )
    throw new AppError(403, 'Only Advising Students can view their financial history');
  return listRecords({ student: new mongoose.Types.ObjectId(String(viewer._id)) }, query);
}
// REQ-98, REQ-99, REQ-100: the Excel grants this list to Coordinators and Administrators, not Advisors.
export async function listFinancialRecords(viewer, query = {}) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (![ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer.role))
    throw new AppError(403, 'Only Coordinators and Administrators can view financial records');
  return listRecords({}, query, await financialRecordCriteria(query));
}

// REQ-101: discriminate the source so identical IDs across collections cannot select the wrong row.
export async function getFinancialRecord(viewer, resource, id) {
  if (!viewer) throw new AppError(401, 'Please log in');
  if (![ROLES.COORDINATOR, ROLES.ADMIN].includes(viewer.role))
    throw new AppError(
      403,
      'Only Coordinators and Administrators can view financial record details',
    );
  if (!['payments', 'deferred-charges'].includes(resource) || !/^[a-f0-9]{24}$/i.test(id))
    throw new AppError(400, 'Select a valid financial record');
  const result = await listRecords(
    { _id: new mongoose.Types.ObjectId(id) },
    { page: 1, limit: 1 },
    [{ $match: { kind: resource === 'payments' ? 'PAYMENT' : 'DEFERRED_CHARGE' } }],
    true,
  );
  if (!result.data.length) throw new AppError(404, 'Financial record not found');
  const record = result.data[0];
  record.events = record.events.map(({ type, at, actor, reason, walletTransaction }) =>
    actor
      ? { type, at, actor, reason, ...(walletTransaction && { walletTransaction }) }
      : { type, at },
  );
  return record;
}
