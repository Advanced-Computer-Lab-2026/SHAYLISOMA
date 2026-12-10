import { AppError } from '../utils/AppError.js';
import { canReceiveEvaluationCase } from '../utils/delegatorEvaluationIdentity.js';
import { createHash } from 'node:crypto';
import {
  allocationPolicy,
  allocationReasons,
  rankAllocationCandidates,
} from './advisorAllocationRanking.js';

const DAY_MS = 86_400_000;
const priorityOrder = { URGENT: 0, HIGH: 1, NORMAL: 2 };
const restrictedReasons = {
  GRADUATION_DRAFT:
    'Private draft coverage requires current author permission. Exit-exam-linked drafts are excluded.',
};

export const isDelegatableCase = (entry) =>
  !entry.activeDelegationId &&
  (entry.kind === 'SLOT_CHANGE' ||
    (entry.kind === 'SCHEDULE_PREPARATION' && entry.expected?.studentId) ||
    (entry.kind === 'GRADUATION_DRAFT' && Boolean(entry.consent)));

function authorizedCandidates(advisors, entry) {
  return entry.kind === 'GRADUATION_DRAFT'
    ? advisors.filter((row) => row._id === entry.consent?.recipientId)
    : advisors;
}

function restrictionFor(entry) {
  if (entry.activeDelegationId) return 'ACTIVE_COVERAGE';
  if (entry.kind === 'SCHEDULE_PREPARATION' && !entry.expected?.studentId) return 'SCHEDULE_ACCESS';
  if (entry.kind === 'GRADUATION_DRAFT') {
    if (entry.hasExitExam) return 'EXIT_EXAM';
    if (!entry.consent) return 'AUTHOR_PERMISSION';
  }
  return null;
}

function recipientBlockReason(advisors, entry, loads) {
  const pool = authorizedCandidates(advisors, entry);
  const available = pool.filter((row) => row.eligible);
  if (!available.length) {
    return entry.kind === 'GRADUATION_DRAFT'
      ? 'The advisor named in the author permission is unavailable. Review availability or ask the author to name another eligible advisor.'
      : 'No other active, available advising-system advisor can receive this case.';
  }
  const compatible = available.filter((row) =>
    canReceiveEvaluationCase(row.evaluationScope, entry.studentEvaluationScope, entry.kind),
  );
  if (!compatible.length) {
    return 'Evaluation-account access rules exclude the otherwise available recipients.';
  }
  if (compatible.every((row) => loads.get(row._id) + entry.points > row.effectiveCapacity)) {
    return 'No eligible recipient has enough remaining capacity for this case.';
  }
  return 'No recipient satisfies the current eligibility rules for this case.';
}

function diagnoseTransfers(actionable, blocked, advisors, initialLoads, needsRelief, directCaseId) {
  const sources = new Map();
  const candidateCapacity = new Map();
  const people = new Map(advisors.map((row) => [row._id, row]));
  function source(id) {
    if (!sources.has(id)) {
      sources.set(id, {
        advisorId: id,
        name: people.get(id)?.fullName ?? 'Unassigned work',
        transferable: 0,
        withRecipient: 0,
        restrictions: {},
        recipientBarriers: new Set(),
        blocked: 0,
      });
    }
    return sources.get(id);
  }
  for (const entry of actionable) {
    if (directCaseId ? entry._id !== directCaseId : !needsRelief(entry)) continue;
    const row = source(entry.ownerId);
    const restriction = restrictionFor(entry);
    if (restriction) {
      row.restrictions[restriction] = (row.restrictions[restriction] ?? 0) + 1;
      continue;
    }
    if (!isDelegatableCase(entry)) continue;
    row.transferable++;
    const candidates = rankAllocationCandidates(
      authorizedCandidates(advisors, entry),
      entry,
      initialLoads,
      entry.ownerId,
    ).filter((candidate) => !candidate.exclusions.length);
    if (!candidates.length) {
      row.recipientBarriers.add(
        recipientBlockReason(
          advisors.filter((advisor) => advisor._id !== entry.ownerId),
          entry,
          initialLoads,
        ),
      );
      continue;
    }
    row.withRecipient++;
    for (const candidate of candidates) {
      candidateCapacity.set(candidate._id, candidate.capacity - candidate.before);
    }
  }
  if (!directCaseId) {
    for (const entry of blocked) {
      if (needsRelief(entry)) source(entry.ownerId || null).blocked++;
    }
  }
  return {
    caseEligibleCapacity: [...candidateCapacity.values()].reduce(
      (total, points) => total + points,
      0,
    ),
    sources: [...sources.values()]
      .map((row) => ({ ...row, recipientBarriers: [...row.recipientBarriers].sort() }))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name) || String(a.advisorId).localeCompare(String(b.advisorId)),
      ),
  };
}

function prioritize(entry, now) {
  const ahead = entry.deadline ? Date.parse(entry.deadline) - now.getTime() : Infinity;
  const until = ahead > 0 ? ahead : Infinity;
  const age = entry.waitingSince ? now.getTime() - Date.parse(entry.waitingSince) : 0;
  if (until <= 2 * DAY_MS) return ['URGENT', 'The advising deadline is within 48 hours.'];
  if (until <= 7 * DAY_MS) return ['HIGH', 'The advising deadline is within seven days.'];
  if (entry.isOnProbation) return ['HIGH', 'Academic standing raises the priority.'];
  if (age >= 7 * DAY_MS) return ['HIGH', 'The case has waited at least seven days.'];
  return ['NORMAL', 'No urgent deadline or extended wait.'];
}

const byPriority = (a, b) =>
  priorityOrder[a.priority] - priorityOrder[b.priority] ||
  (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') ||
  (a.waitingSince ?? '9999').localeCompare(b.waitingSince ?? '9999') ||
  a._id.localeCompare(b._id);

// EF-42, EF-43, EF-44: deterministic priority-first greedy simulation. No academic or assignment writes.
export function optimizeAdvisorWorkload(
  workload,
  now = new Date(),
  directCaseId = null,
  sourceAdvisorId = null,
) {
  const {
    advisors,
    cases,
    blockedCases = [],
    term,
    department,
    configurations = new Map(),
  } = workload;
  const byAdvisor = new Map(advisors.map((row) => [row._id, row]));
  const load = new Map(advisors.map((row) => [row._id, row.weightedWorkload]));
  const capacityFor = (advisor) => (advisor?.eligible ? advisor.effectiveCapacity : 0);
  const beforeHeadroom = advisors.reduce(
    (sum, row) => sum + Math.max(0, capacityFor(row) - row.weightedWorkload),
    0,
  );
  const departmentCapacity = advisors.reduce((sum, row) => sum + capacityFor(row), 0);
  const needsRelief = (entry) => {
    const source = byAdvisor.get(entry.ownerId);
    return !source || !source.eligible || load.get(source._id) > capacityFor(source);
  };

  const unique = new Map(cases.map((entry) => [entry._id, entry]));
  const direct = unique.get(directCaseId);
  if (directCaseId && (!direct || !isDelegatableCase(direct))) {
    throw new AppError(
      409,
      'Select a current case with the required consent and no active delegation.',
    );
  }
  const blocked = sourceAdvisorId
    ? blockedCases.filter((entry) => entry.ownerId === sourceAdvisorId)
    : [...blockedCases];
  const actionable = [];
  for (const entry of unique.values()) {
    if (sourceAdvisorId && entry.ownerId !== sourceAdvisorId) continue;
    // Intake deadlines are distinct from eligibility to decide an existing request.
    const [priority, priorityReason] = prioritize(entry, now);
    actionable.push({ ...entry, priority, priorityReason });
  }
  actionable.sort(byPriority);

  const initialLoads = new Map(load);
  const diagnostics = diagnoseTransfers(
    actionable,
    blocked,
    advisors,
    initialLoads,
    needsRelief,
    directCaseId,
  );
  const recommendations = [];
  const unresolved = [];
  for (const entry of actionable) {
    if (
      !isDelegatableCase({ ...entry, activeDelegationId: null }) ||
      (directCaseId ? entry._id !== directCaseId : !needsRelief(entry))
    )
      continue;
    const candidates = authorizedCandidates(advisors, entry);
    const ranked = rankAllocationCandidates(candidates, entry, load, entry.ownerId);
    const recipient = ranked.find((candidate) => !candidate.exclusions.length);
    const currentAdvisor = byAdvisor.get(entry.ownerId);
    const detail = {
      caseId: entry._id,
      kind: entry.kind,
      label: entry.label,
      points: entry.points,
      priority: entry.priority,
      priorityReason: entry.priorityReason,
      deadline: entry.deadline,
      currentAdvisor: currentAdvisor
        ? { _id: currentAdvisor._id, name: currentAdvisor.fullName }
        : null,
    };
    if (entry.activeDelegationId) {
      unresolved.push({
        ...detail,
        reason: 'Revoke or close the current delegation before redistributing this request.',
      });
      continue;
    }
    if (!recipient) {
      unresolved.push({
        ...detail,
        reason: recipientBlockReason(
          advisors.filter((advisor) => advisor._id !== entry.ownerId),
          entry,
          load,
        ),
      });
      continue;
    }
    if (currentAdvisor) load.set(currentAdvisor._id, load.get(currentAdvisor._id) - entry.points);
    load.set(recipient._id, recipient.projected);
    recommendations.push({
      ...detail,
      proposedAdvisor: { _id: recipient._id, name: recipient.fullName },
      eligibleRecipients: rankAllocationCandidates(candidates, entry, initialLoads, entry.ownerId)
        .filter((candidate) => !candidate.exclusions.length || candidate._id === recipient._id)
        .map((candidate) => ({ _id: candidate._id, name: candidate.fullName })),
      recipientBefore: recipient.before,
      recipientAfter: recipient.projected,
      reasons: allocationReasons(recipient, entry.kind === 'GRADUATION_DRAFT'),
      accessRequirement:
        'Approval creates temporary request-scoped access. Permanent student ownership stays unchanged.',
      expected: {
        ...entry.expected,
        ...(entry.consent && {
          draftVersion: entry.draftVersion,
          consentRevision: entry.consent.revision,
        }),
        termId: String(term?._id),
        ...(!entry.consent && { permanentAdvisorId: entry.assignedAdvisorId }),
        sourceConfigurationRevision: configurations.get(entry.ownerId)?.revision ?? 0,
        recipientConfigurationRevision: configurations.get(recipient._id)?.revision ?? 0,
      },
    });
  }

  function summarize(entries) {
    const groups = new Map();
    for (const { kind, reason } of entries) {
      const key = kind + ':' + reason;
      const group = groups.get(key) ?? { kind, reason, count: 0 };
      group.count++;
      groups.set(key, group);
    }
    return [...groups.values()].sort(
      (a, b) => a.kind.localeCompare(b.kind) || a.reason.localeCompare(b.reason),
    );
  }

  const restricted = actionable
    .filter(
      (entry) =>
        restrictedReasons[entry.kind] &&
        !entry.consent &&
        !entry.activeDelegationId &&
        needsRelief(entry),
    )
    .map((entry) => ({ kind: entry.kind, reason: restrictedReasons[entry.kind] }));
  const advisorChanges = advisors
    .map((row) => {
      const effectiveCapacity = capacityFor(row);
      const before = row.weightedWorkload;
      const after = load.get(row._id);
      return {
        _id: row._id,
        fullName: row.fullName,
        before,
        after,
        effectiveCapacity,
        utilizationBefore: effectiveCapacity
          ? Math.round((before * 100) / effectiveCapacity)
          : null,
        utilizationAfter: effectiveCapacity ? Math.round((after * 100) / effectiveCapacity) : null,
        overloadBefore: Math.max(0, before - effectiveCapacity),
        overloadAfter: Math.max(0, after - effectiveCapacity),
      };
    })
    .sort((a, b) => a._id.localeCompare(b._id));
  const remainingOverload = advisorChanges.reduce((sum, row) => sum + row.overloadAfter, 0);
  const result = {
    simulation: true,
    directCaseId,
    ...(sourceAdvisorId && { sourceAdvisorId }),
    policy: { ...allocationPolicy, strategy: 'Priority-first greedy redistribution' },
    summary: {
      currentWorkload: department.weightedWorkload,
      availableCapacity: beforeHeadroom,
      departmentCapacity,
      overloadedAdvisors: advisorChanges.filter((row) => row.overloadBefore > 0).length,
      urgentCases: actionable.filter((row) => row.priority === 'URGENT').length,
      highPriorityCases: actionable.filter((row) => row.priority === 'HIGH').length,
      normalCases: actionable.filter((row) => row.priority === 'NORMAL').length,
      blockedCases: blocked.length,
      remainingOverload,
      insufficientCapacityPoints: Math.max(0, department.weightedWorkload - departmentCapacity),
      manualIntervention: blocked.length + restricted.length + unresolved.length,
    },
    recommendations,
    diagnostics,
    priorityCases: actionable
      .filter((entry) => entry.kind !== 'GRADUATION_DRAFT' && entry.priority !== 'NORMAL')
      .map(({ _id, kind, label, priority, priorityReason, deadline }) => ({
        _id,
        kind,
        label,
        priority,
        priorityReason,
        deadline,
      })),
    advisorChanges,
    unresolved,
    restricted: summarize(restricted),
    blocked: summarize(blocked),
  };
  return {
    ...result,
    snapshotId: createHash('sha256').update(JSON.stringify(result)).digest('hex'),
  };
}
