import mongoose from 'mongoose';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { User } from '../models/User.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { parsePagination } from '../utils/query.js';
import { financialRecordCriteria } from './financialRecordCriteria.service.js';
import { AppError } from '../utils/AppError.js';

async function listRecords(filter, query, criteria = []) {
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
