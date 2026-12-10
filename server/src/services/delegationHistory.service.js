import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { evaluationGrantScope } from './advisorDelegationAccess.service.js';
import { User } from '../models/User.js';
import { present } from './advisorDelegation.service.js';
import { AppError } from '../utils/AppError.js';

const pageSize = 20;
export async function getDelegationHistory(viewer, query) {
  const { delegationId, kind, status, from, to, overridden, search, page } = query;
  const filters = [
    {
      status:
        status === 'EXPIRED'
          ? { $in: ['EXPIRED', 'ACTIVE'] }
          : (status ?? { $in: ['COMPLETED', 'REVOKED', 'EXPIRED', 'ACTIVE'] }),
    },
  ];
  if (!status || status === 'EXPIRED')
    filters.push({ $or: [{ status: { $ne: 'ACTIVE' } }, { expiresAt: { $lte: new Date() } }] });
  if (viewer.role === 'ADVISOR')
    filters.push({ $or: [{ recipient: viewer._id }, { originalAdvisor: viewer._id }] });
  filters.push(await evaluationGrantScope(viewer));
  if (delegationId) filters.push({ _id: delegationId });
  if (kind) filters.push({ kind });
  if (from || to) {
    if (from && to && Date.parse(from) > Date.parse(to))
      throw new AppError(400, 'Choose a valid start date range.');
    filters.push({
      startsAt: { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) },
    });
  }
  if (overridden !== undefined)
    filters.push({ overrideReason: { $exists: overridden === 'true' } });
  if (search) {
    const escaped = Array.from(search)
      .map((char) =>
        '.*+?^${}()|[]'.includes(char) || char.charCodeAt(0) === 92
          ? String.fromCharCode(92) + char
          : char,
      )
      .join('');
    const pattern = new RegExp(escaped, 'i');
    const users = await User.find({
      $or: [{ fullName: pattern }, { 'studentProfile.studentId': pattern }],
    })
      .select('_id role')
      .lean();
    const staff = users.filter((row) => row.role !== 'STUDENT').map((row) => row._id);
    const students = users.filter((row) => row.role === 'STUDENT').map((row) => row._id);
    filters.push({
      $or: [
        { originalAdvisor: { $in: staff } },
        { recipient: { $in: staff } },
        { kind: { $in: ['SLOT_CHANGE', 'SCHEDULE_PREPARATION'] }, student: { $in: students } },
        { caseId: pattern },
      ],
    });
  }
  const filter = { $and: filters };
  const [rows, total] = await Promise.all([
    AdvisorCaseDelegation.find(filter)
      .sort({ startsAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .populate('originalAdvisor recipient approvedBy recommendedAdvisor history.actor', 'fullName')
      .populate('student', 'fullName studentProfile.studentId')
      .lean(),
    AdvisorCaseDelegation.countDocuments(filter),
  ]);
  return { data: rows.map((row) => present(row)), meta: { page, limit: pageSize, total } };
}
