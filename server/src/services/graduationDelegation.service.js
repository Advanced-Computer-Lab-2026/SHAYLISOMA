import { canReceiveEvaluationCase, evaluationScope } from '../utils/delegatorEvaluationIdentity.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { User } from '../models/User.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import { activeDelegationFilter } from './advisorDelegationAccess.service.js';
import { AppError } from '../utils/AppError.js';

import { queueDelegationNotice } from './delegatorNotifications.service.js';
import { recordReliefGrant } from './workloadReliefAudit.service.js';

const members = { role: 'ADVISOR', isActive: true, 'advisorProfile.isInAdvisingSystem': true };
const week = 7 * 86_400_000;

async function authorDraft(id, viewer, session = null) {
  const draft = await GraduationPlan.findOne({ _id: id, advisor: viewer._id, status: 'DRAFT' })
    .select('student version exitExamRequest')
    .populate('student', 'email')
    .session(session)
    .lean();
  if (
    !draft ||
    !canReceiveEvaluationCase(
      evaluationScope(viewer.email),
      evaluationScope(draft.student?.email),
      'GRADUATION_DRAFT',
    )
  )
    throw new AppError(404, 'Graduation draft not found');
  return draft;
}

export async function coverageOptions(id, viewer) {
  const draft = await authorDraft(id, viewer);
  if (draft.exitExamRequest) return { restricted: true, advisors: [], consent: null };
  const advisors = await User.find({ ...members, _id: { $ne: viewer._id } })
    .select('fullName email')
    .sort({ fullName: 1, _id: 1 })
    .lean();
  const consent = await GraduationDelegationConsent.findOne({
    _id: id,
    author: viewer._id,
    draftVersion: draft.version,
    expiresAt: { $gt: new Date() },
    withdrawnAt: null,
    consumedAt: null,
  })
    .select('recipient expiresAt')
    .lean();
  const active = await AdvisorCaseDelegation.exists({
    ...activeDelegationFilter(new Date()),
    source: id,
    kind: 'GRADUATION_DRAFT',
    originalAdvisor: viewer._id,
  });
  const eligible = advisors
    .filter(({ email }) =>
      canReceiveEvaluationCase(
        evaluationScope(email),
        evaluationScope(draft.student?.email),
        'GRADUATION_DRAFT',
      ),
    )
    .map(({ _id, fullName }) => ({ _id, fullName }));
  return { advisors: eligible, consent, active: Boolean(active), restricted: false };
}

export async function giveCoverageConsent(id, viewer, { recipientId, version }) {
  await GraduationDelegationConsent.init();
  return withAllocationFence((session) =>
    storeCoverageConsent(id, viewer, { recipientId, version }, session),
  );
}

export async function storeCoverageConsent(
  id,
  viewer,
  { recipientId, version },
  session,
  requestExpiry = null,
) {
  const draft = await authorDraft(id, viewer, session);
  const now = new Date();
  if (draft.exitExamRequest || draft.version !== version) {
    throw new AppError(409, 'Reload this draft. Exit-exam-linked drafts cannot be delegated.');
  }
  const recipient = await User.findOne({ ...members, _id: recipientId })
    .select('email')
    .session(session)
    .lean();
  if (
    String(viewer._id) === recipientId ||
    !recipient ||
    !canReceiveEvaluationCase(
      evaluationScope(recipient.email),
      evaluationScope(draft.student?.email),
      'GRADUATION_DRAFT',
    )
  ) {
    throw new AppError(409, 'Choose another active advisor in the advising system.');
  }
  if (
    await AdvisorCaseDelegation.exists({
      ...activeDelegationFilter(now),
      source: id,
      kind: 'GRADUATION_DRAFT',
    }).session(session)
  ) {
    throw new AppError(409, 'Withdraw the existing coverage before naming another advisor.');
  }
  const consent = await GraduationDelegationConsent.findOneAndUpdate(
    { _id: id },
    {
      $set: {
        author: viewer._id,
        recipient: recipientId,
        draftVersion: version,
        expiresAt: new Date(Math.min(now.getTime() + week, requestExpiry?.getTime() ?? Infinity)),
        consumedAt: null,
        withdrawnAt: null,
      },
      $inc: { revision: 1 },
    },
    { session, upsert: true, returnDocument: 'after' },
  ).lean();
  return { recipient: consent.recipient, expiresAt: consent.expiresAt, revision: consent.revision };
}

export async function withdrawCoverageConsent(id, viewer) {
  return withAllocationFence(async (session) => {
    await authorDraft(id, viewer, session);
    const now = new Date();
    await GraduationDelegationConsent.updateOne(
      { _id: id, author: viewer._id },
      { $set: { withdrawnAt: now }, $inc: { revision: 1 } },
      { session },
    );
    const revoked = await AdvisorCaseDelegation.findOneAndUpdate(
      {
        ...activeDelegationFilter(now),
        source: id,
        kind: 'GRADUATION_DRAFT',
        originalAdvisor: viewer._id,
      },
      {
        $set: { status: 'REVOKED' },
        $inc: { revision: 1 },
        $push: {
          history: { status: 'REVOKED', actor: viewer._id, at: now, outcome: 'CONSENT_WITHDRAWN' },
        },
      },
      { session, returnDocument: 'after' },
    );
    if (revoked) {
      await queueDelegationNotice('REVOKED', revoked, session);
      await recordReliefGrant(revoked, viewer._id, 'CONSENT_WITHDRAWN', now, session);
    }
    return { withdrawn: true };
  });
}
