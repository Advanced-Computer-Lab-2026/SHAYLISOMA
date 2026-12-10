import {
  canReceiveEvaluationCase,
  evaluationScope,
  evaluationStudentEmailFilters,
} from '../utils/delegatorEvaluationIdentity.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { User } from '../models/User.js';
import { AdvisorWorkforceConfiguration } from '../models/AdvisorWorkforceConfiguration.js';
import { workforceSummary } from './advisorWorkforcePolicy.js';
import { ROLES } from '../constants/enums.js';

import { expireDelegation } from './advisorDelegationLifecycle.service.js';
import { queueDelegationNotice } from './delegatorNotifications.service.js';

import { recordReliefGrant } from './workloadReliefAudit.service.js';

export const activeDelegationFilter = (now = new Date()) => ({
  status: 'ACTIVE',
  startsAt: { $lte: now },
  expiresAt: { $gt: now },
});

export async function findCaseGrant(viewer, source, action, session = null, kind = 'SLOT_CHANGE') {
  if (viewer.role !== ROLES.ADVISOR) return null;
  const advisor = await User.findOne({
    _id: viewer._id,
    role: ROLES.ADVISOR,
    isActive: true,
    'advisorProfile.isInAdvisingSystem': true,
  })
    .session(session)
    .select('email')
    .lean();
  if (!advisor) return null;
  const configuration = await AdvisorWorkforceConfiguration.findById(viewer._id)
    .session(session)
    .lean();
  if (workforceSummary(configuration, 0).isOnLeave) return null;
  const grant = await AdvisorCaseDelegation.findOne({
    ...activeDelegationFilter(),
    source,
    kind,
    recipient: viewer._id,
    actions: action,
  })
    .session(session)
    .lean();
  if (!grant || !evaluationScope(advisor.email)) return grant;
  const student = await User.findOne({ _id: grant.student, role: ROLES.STUDENT })
    .select('email')
    .session(session)
    .lean();
  return canReceiveEvaluationCase(
    evaluationScope(advisor.email),
    evaluationScope(student?.email),
    kind,
  )
    ? grant
    : null;
}

export async function evaluationGrantScope(viewer) {
  const scope = evaluationScope(viewer.email);
  if (!scope) return {};
  const students = await User.find({
    role: ROLES.STUDENT,
    email: { $in: evaluationStudentEmailFilters },
  })
    .select('email')
    .lean();
  const idsFor = (kind) =>
    students
      .filter(({ email }) => canReceiveEvaluationCase(scope, evaluationScope(email), kind))
      .map(({ _id }) => _id);
  return {
    $or: [
      { kind: 'SLOT_CHANGE', student: { $in: idsFor('SLOT_CHANGE') } },
      { kind: 'GRADUATION_DRAFT', student: { $in: idsFor('GRADUATION_DRAFT') } },
      { kind: 'SCHEDULE_PREPARATION', student: { $in: idsFor('SCHEDULE_PREPARATION') } },
    ],
  };
}

export async function closeCaseGrant(source, actor, outcome, session, kind = 'SLOT_CHANGE') {
  const at = new Date();
  if (await expireDelegation({ source, kind }, at, session)) return;
  const row = await AdvisorCaseDelegation.findOneAndUpdate(
    { source, kind, ...activeDelegationFilter(at) },
    {
      $set: { status: 'COMPLETED' },
      $inc: { revision: 1 },
      $push: { history: { status: 'COMPLETED', actor, at, outcome } },
    },
    { session, returnDocument: 'after' },
  );
  if (row) {
    await queueDelegationNotice('COMPLETED', row, session);
    await recordReliefGrant(row, actor, 'DELEGATION_COMPLETED', at, session);
  }
  return row;
}
