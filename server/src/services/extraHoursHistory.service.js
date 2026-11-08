import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

const populate = [
  { path: 'student', select: 'fullName studentProfile.studentId' },
  { path: 'advisor coordinator history.actor', select: 'fullName email' },
  { path: 'term', select: 'season academicYear' },
];

// REQ-95: ownership follows the original requester, even after student reassignment.
export function historyVisibility(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (!viewer.isActive) throw new AppError(403, 'An active account is required');
  if (viewer.role === 'COORDINATOR') return {};
  if (viewer.role === 'ADVISOR') return { advisor: viewer._id };
  if (viewer.role === 'STUDENT' && viewer.studentProfile?.studentType === 'ADVISING')
    return { student: viewer._id };
  throw new AppError(403, 'You do not have permission to view extra-hours history');
}

export async function listRequestHistory(viewer, query) {
  return paginate(ExtraHoursRequest, historyVisibility(viewer), {
    query: { ...query, sort: '-createdAt' },
    sortable: ['createdAt'],
    populate,
    select: 'student advisor term decision settlementStatus requestedHours totalCost createdAt',
  });
}

export async function getRequestHistory(viewer, id) {
  const request = await ExtraHoursRequest.findOne({
    _id: id,
    ...historyVisibility(viewer),
  }).populate(populate);
  if (!request) throw new AppError(404, 'Extra-hours request not found');
  return request;
}

// REQ-96: all eligibility conditions are rechecked by MongoDB in the mutation itself.
export async function withdrawRequest(viewer, id) {
  historyVisibility(viewer);
  if (viewer.role !== 'ADVISOR')
    throw new AppError(403, 'Only the requesting Advisor can withdraw this request');
  const occurredAt = new Date();
  const updated = await ExtraHoursRequest.findOneAndUpdate(
    {
      _id: id,
      advisor: viewer._id,
      decision: 'PENDING',
      coordinator: null,
      decidedAt: null,
      settlementOption: null,
      settlementStatus: 'NOT_APPLICABLE',
    },
    {
      $set: { decision: 'WITHDRAWN' },
      $inc: { __v: 1 },
      $push: {
        history: {
          action: 'WITHDRAWN',
          actor: viewer._id,
          occurredAt,
          decision: 'WITHDRAWN',
          settlementStatus: 'NOT_APPLICABLE',
          responseNote: '',
        },
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    await getRequestHistory(viewer, id);
    throw new AppError(
      409,
      'Only pending requests without a Coordinator decision or settlement can be withdrawn. Reload the request',
    );
  }
  return getRequestHistory(viewer, id);
}
