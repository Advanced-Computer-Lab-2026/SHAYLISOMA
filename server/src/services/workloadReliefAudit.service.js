import { WorkloadReliefRequest } from '../models/WorkloadReliefRequest.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { loadAdvisorWorkload } from './advisorWorkload.service.js';

export async function findReliefLink(entry, recipient, session) {
  const row = await WorkloadReliefRequest.findOne({
    advisor: entry.authorId,
    outstanding: true,
    expiresAt: { $gt: new Date() },
    status: { $in: ['AUTHORIZED', 'PARTIALLY_AUTHORIZED'] },
    authorizations: {
      $elemMatch: {
        caseId: entry._id,
        consentRevision: entry.consent.revision,
        recipient,
        version: entry.draftVersion,
      },
    },
  })
    .select('_id')
    .session(session)
    .lean();
  return row?._id;
}

export function settleReliefCoverage(record, grants, advisor, at) {
  if (grants.some((row) => row.status === 'ACTIVE' && row.expiresAt > at)) {
    record.status = 'DELEGATED';
    return;
  }
  const completedCases = new Set(
    grants.filter((row) => row.status === 'COMPLETED').map((row) => row.caseId),
  );
  const academicWorkCompleted =
    completedCases.size > 0 && grants.every((row) => completedCases.has(row.caseId));
  record.status =
    academicWorkCompleted && advisor && advisor.workload <= advisor.capacity
      ? 'RESOLVED'
      : 'EXPIRED';
  record.outstanding = false;
}

export async function recordReliefGrant(grant, actor, outcome, at, session) {
  if (!grant.reliefRequest) return;
  const record = await WorkloadReliefRequest.findById(grant.reliefRequest).session(session);
  if (!record?.outstanding) return;
  const grants = await AdvisorCaseDelegation.find({ reliefRequest: record._id })
    .session(session)
    .lean();
  const workload = await loadAdvisorWorkload(session, at);
  const advisor = workload.advisors.find((row) => row._id === String(record.advisor));
  const pending = record.authorizations.some((choice) =>
    workload.cases.some(
      (entry) =>
        entry._id === choice.caseId &&
        !entry.activeDelegationId &&
        entry.consent?.revision === choice.consentRevision,
    ),
  );
  const awaitingAdditionalPermission =
    ['AWAITING_PERMISSION', 'AWAITING_COORDINATOR'].includes(record.status) &&
    outcome !== 'DELEGATION_APPROVED' &&
    record.expiresAt > at &&
    record.history.some((event) => event.outcome === 'ADDITIONAL_RELIEF_REQUESTED');
  // Earlier grants can complete while the next round is waiting for its author.
  if (!pending && !awaitingAdditionalPermission) {
    settleReliefCoverage(
      record,
      grants,
      advisor && {
        workload: advisor.weightedWorkload,
        capacity: advisor.effectiveCapacity,
      },
      at,
    );
  }
  record.history.push({
    status: record.status,
    actor,
    at,
    outcome,
    workloadPoints: advisor?.weightedWorkload,
    capacity: advisor?.effectiveCapacity,
  });
  await record.save({ session });
}
