import { canReceiveEvaluationCase, evaluationScope } from '../utils/delegatorEvaluationIdentity.js';
import { createHash } from 'node:crypto';
import { WorkloadReliefRequest } from '../models/WorkloadReliefRequest.js';
import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import { loadAdvisorWorkload, POINTS } from './advisorWorkload.service.js';
import {
  optimizeAdvisorWorkload,
  isDelegatableCase,
} from './advisorWorkloadOptimization.service.js';
import { rankAllocationCandidates } from './advisorAllocationRanking.js';
import { storeCoverageConsent } from './graduationDelegation.service.js';
import { settleReliefCoverage } from './workloadReliefAudit.service.js';
import { queueDelegatorNotice } from './delegatorNotifications.service.js';

const category = 'GRADUATION_DRAFT';
const week = 7 * 86_400_000;
const same = (a, b) => String(a) === String(b);
const isAuthor = (viewer, record) =>
  viewer.role === 'ADVISOR' && same(viewer._id, record.advisor?._id ?? record.advisor);
const open = ['AWAITING_COORDINATOR', 'AWAITING_PERMISSION', 'PARTIALLY_AUTHORIZED', 'AUTHORIZED'];
const headings = {
  AWAITING_COORDINATOR: 'Schedule preparation coverage requested',
  AWAITING_PERMISSION: 'Graduation coverage permission requested',
  PARTIALLY_AUTHORIZED: 'Graduation coverage partially authorized',
  AUTHORIZED: 'Graduation coverage authorized',
  DECLINED: 'Graduation coverage declined',
  CANCELLED: 'Graduation coverage request cancelled',
  EXPIRED: 'Graduation coverage request expired',
};
function additionalRounds(record) {
  return record.history.filter((event) => event.outcome === 'ADDITIONAL_RELIEF_REQUESTED');
}

function currentRoundPoints(record) {
  return additionalRounds(record).at(-1)?.additionalRequestedPoints ?? record.requestedPoints;
}

function publicHistory(event) {
  const entry = event.toObject?.() ?? event;
  const {
    status,
    actor,
    at,
    outcome,
    workloadPoints,
    capacity,
    additionalRequestedPoints,
    explanation,
  } = entry;
  return {
    status,
    actor,
    at,
    outcome,
    workloadPoints,
    capacity,
    additionalRequestedPoints,
    explanation,
  };
}

function scheduleReliefPoints(workload, advisorId) {
  return ownerCases(workload, advisorId)
    .filter((entry) => entry.kind === 'SCHEDULE_PREPARATION' && isDelegatableCase(entry))
    .reduce((sum, entry) => sum + entry.points, 0);
}

function additionalReliefLimit(record, workload, now, grants) {
  if (
    !record.outstanding ||
    record.status !== 'DELEGATED' ||
    !grants.some((grant) => grant.status === 'ACTIVE' && grant.expiresAt > now)
  )
    return 0;
  const preview = buildReliefPreview(workload, record.advisor, now);
  return Math.min(
    preview.excess,
    record.category === 'SCHEDULE_PREPARATION'
      ? scheduleReliefPoints(workload, record.advisor)
      : preview.permissionPoints,
  );
}

async function requestAdditionalRelief(id, viewer, { requestedPoints, explanation }) {
  return withAllocationFence(async (session) => {
    const record = await getRecord(id, viewer, session);
    if (!isAuthor(viewer, record))
      throw new AppError(403, 'Only the original advisor can request additional relief.');
    const now = new Date();
    const workload = await loadAdvisorWorkload(session, now);
    const grants = await AdvisorCaseDelegation.find({ reliefRequest: record._id })
      .select('status expiresAt')
      .session(session)
      .lean();
    const limit = additionalReliefLimit(record, workload, now, grants);
    if (requestedPoints > limit) {
      throw new AppError(
        409,
        limit
          ? 'Additional points must fit the current overload and eligible workload.'
          : 'Additional relief is unavailable while a decision is pending or there is no remaining eligible overload.',
      );
    }
    const scheduleRound = record.category === 'SCHEDULE_PREPARATION';
    const nextStatus = scheduleRound ? 'AWAITING_COORDINATOR' : 'AWAITING_PERMISSION';
    record.history.push({
      status: nextStatus,
      actor: viewer._id,
      at: now,
      outcome: 'ADDITIONAL_RELIEF_REQUESTED',
      additionalRequestedPoints: requestedPoints,
      explanation,
      previousAuthorizations: record.authorizations.map((choice) => choice.toObject()),
    });
    record.authorizations = [];
    record.status = nextStatus;
    record.expiresAt = new Date(+now + week);
    await record.save({ session });
    await queueDelegatorNotice(
      {
        event: 'COVERAGE_ADDITIONAL_REQUESTED',
        resource: String(record._id) + ':round-' + additionalRounds(record).length,
        title: scheduleRound
          ? 'Additional schedule coverage requested'
          : 'Additional graduation coverage requested',
        message:
          'An advisor requested ' +
          requestedPoints +
          (scheduleRound
            ? ' additional schedule preparation points for Coordinator review.'
            : ' additional points of coverage. Only drafts explicitly authorized for this round can be approved.'),
        coordinators: true,
      },
      session,
    );
    return present(record);
  });
}

async function notify(record, session, status = record.status) {
  let message = 'Review the coverage request for its current status and next step.';
  if (status === 'AWAITING_PERMISSION') {
    message =
      'The Coordinator requested temporary coverage for ' +
      currentRoundPoints(record) +
      ' points of your graduation planning workload.';
  } else if (['AUTHORIZED', 'PARTIALLY_AUTHORIZED'].includes(status)) {
    const author = await User.findById(record.advisor).select('fullName').session(session).lean();
    const { authorizedCount, authorizedPoints } = coverageTotals(record, []);
    message =
      (author?.fullName ?? 'The original advisor') +
      ' authorized ' +
      authorizedCount +
      (authorizedCount === 1 ? ' graduation draft' : ' graduation drafts') +
      ' totaling ' +
      authorizedPoints +
      ' points. Review the named recipients and approve coverage.';
  }
  return queueDelegatorNotice(
    {
      event: 'COVERAGE_' + status,
      resource: additionalRounds(record).length
        ? String(record._id) + ':round-' + additionalRounds(record).length
        : record._id,
      title: headings[status],
      message,
      advisors: ['AWAITING_COORDINATOR', 'AWAITING_PERMISSION', 'CANCELLED', 'EXPIRED'].includes(
        status,
      )
        ? [record.advisor]
        : [],
      coordinators: status !== 'AWAITING_PERMISSION',
    },
    session,
  );
}
function coverageTotals(record, grants) {
  const related = grants.filter((grant) => same(grant.reliefRequest, record._id));
  const pointsPerDraft = POINTS[record.category] ?? POINTS.GRADUATION_DRAFT;
  return {
    authorizedCount: record.authorizations.length,
    authorizedPoints: record.authorizations.length * pointsPerDraft,
    approvedPoints: related.reduce(
      (points, grant) => points + (grant.workloadImpact?.points ?? pointsPerDraft),
      0,
    ),
    completedPoints: [
      ...new Map(
        related
          .filter((grant) => grant.status === 'COMPLETED')
          .map((grant) => [grant.caseId, grant]),
      ).values(),
    ].reduce((points, grant) => points + (grant.workloadImpact?.points ?? pointsPerDraft), 0),
    executedPoints: related.reduce(
      (points, grant) => points + (grant.workloadImpact?.points ?? pointsPerDraft),
      0,
    ),
    activeCount: related.filter(
      (grant) => grant.status === 'ACTIVE' && grant.expiresAt > new Date(),
    ).length,
  };
}

function present(record) {
  const {
    _id,
    advisor,
    requestedBy,
    category,
    requestedPoints,
    explanation,
    expiresAt,
    status,
    history,
  } = record;
  return {
    _id,
    advisor,
    requestedBy,
    category,
    requestedPoints,
    explanation,
    expiresAt,
    status,
    history: history.map(publicHistory),
    additionalRequestedPoints: additionalRounds(record).reduce(
      (total, event) => total + event.additionalRequestedPoints,
      0,
    ),
    currentRoundPoints: currentRoundPoints(record),
    requestedAt: history[0]?.at,
  };
}
function ownerCases(workload, advisorId) {
  return workload.cases.filter((entry) => entry.ownerId === String(advisorId));
}

export function buildReliefPreview(workload, advisorId, now) {
  const advisor = workload.advisors.find((row) => row._id === String(advisorId));
  if (!advisor) throw new AppError(404, 'Advisor not found');
  const cases = ownerCases(workload, advisorId);
  const permission = cases.filter(
    (entry) =>
      entry.kind === category && !entry.consent && !entry.activeDelegationId && !entry.hasExitExam,
  );
  const plan = optimizeAdvisorWorkload(workload, now, null, String(advisorId));
  const transferablePoints = plan.recommendations.reduce((sum, row) => sum + row.points, 0);
  const excess = Math.max(0, advisor.weightedWorkload - advisor.effectiveCapacity);
  return {
    advisor: {
      _id: advisor._id,
      fullName: advisor.fullName,
      workload: advisor.weightedWorkload,
      capacity: advisor.effectiveCapacity,
    },
    excess,
    permissionCount: permission.length,
    draftsNeeded: Math.min(
      permission.length,
      Math.ceil(Math.max(0, excess - transferablePoints) / workload.points.GRADUATION_DRAFT),
    ),
    permissionPoints: permission.reduce((sum, entry) => sum + entry.points, 0),
    restrictedCount:
      cases.filter((entry) => !isDelegatableCase(entry) && !permission.includes(entry)).length +
      workload.blockedCases.filter((entry) => entry.ownerId === String(advisorId)).length,
    receivingCapacity: workload.advisors
      .filter((row) => row._id !== advisor._id && row.eligible)
      .reduce((sum, row) => sum + row.remainingCapacity, 0),
    transferablePoints,
    scheduleReliefPoints: Math.min(excess, scheduleReliefPoints(workload, advisorId)),
    plan,
  };
}

export async function createReliefRequest(
  viewer,
  { advisorId, requestedPoints, explanation, category: requestCategory = category },
) {
  await WorkloadReliefRequest.init();
  return withAllocationFence(async (session) => {
    const now = new Date();
    const workload = await loadAdvisorWorkload(session, now);
    const preview = buildReliefPreview(workload, advisorId, now);
    if (
      requestedPoints >
      (requestCategory === 'SCHEDULE_PREPARATION'
        ? preview.scheduleReliefPoints
        : Math.min(preview.excess, preview.permissionPoints))
    )
      throw new AppError(
        409,
        'Request points must fit the current overload and eligible work for this category.',
      );
    if (
      await WorkloadReliefRequest.exists({
        advisor: advisorId,
        category: requestCategory,
        outstanding: true,
      }).session(session)
    )
      throw new AppError(409, 'There is already an outstanding request for this advisor.');
    if (
      !(await User.exists({
        _id: advisorId,
        role: 'ADVISOR',
        isActive: true,
        'advisorProfile.isInAdvisingSystem': true,
      }).session(session))
    )
      throw new AppError(409, 'The original advisor is unavailable to authorize coverage.');
    const initialStatus =
      requestCategory === 'SCHEDULE_PREPARATION' ? 'AWAITING_COORDINATOR' : 'AWAITING_PERMISSION';
    const [record] = await WorkloadReliefRequest.create(
      [
        {
          advisor: advisorId,
          requestedBy: viewer._id,
          category: requestCategory,
          requestedPoints,
          explanation,
          status: initialStatus,
          expiresAt: new Date(+now + week),
          outstanding: true,
          history: [{ status: initialStatus, actor: viewer._id, at: now }],
        },
      ],
      { session },
    );
    await notify(record, session);
    return present(record);
  });
}

export async function listReliefRequests(viewer) {
  const rows = await WorkloadReliefRequest.find(
    viewer.role === 'COORDINATOR' ? {} : { advisor: viewer._id },
  )
    .populate('advisor requestedBy', 'fullName')
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  const grants = await AdvisorCaseDelegation.find({
    reliefRequest: { $in: rows.map((row) => row._id) },
  })
    .select('reliefRequest caseId status expiresAt workloadImpact')
    .lean();
  return rows.map((record) => ({ ...present(record), ...coverageTotals(record, grants) }));
}
async function getRecord(id, viewer, session = null) {
  const record = await WorkloadReliefRequest.findById(id).session(session);
  if (!record || (viewer.role !== 'COORDINATOR' && !isAuthor(viewer, record)))
    throw new AppError(404, 'Coverage request not found');
  return record;
}
async function reviewAuthorizedDraft(selection, record, workload, now, session) {
  const { caseId, expiresAt } = selection;
  const recipient = workload.advisors.find((row) => same(row._id, selection.recipient));
  const item = { caseId, expiresAt, recipientName: recipient?.fullName ?? null };
  const entry = workload.cases.find((row) => row._id === caseId);
  if (entry?.activeDelegationId)
    return {
      ...item,
      reason: 'This draft already has active coverage. Review Active delegations.',
    };
  if (expiresAt <= now)
    return {
      ...item,
      reason: 'Author permission expired. Request new permission if coverage is still needed.',
    };
  if (
    entry &&
    same(entry.ownerId, record.advisor) &&
    entry.draftVersion === selection.version &&
    entry.consent?.revision === selection.consentRevision &&
    same(entry.consent.recipientId, selection.recipient)
  ) {
    if (!recipient)
      return {
        ...item,
        reason:
          'The named recipient is no longer an advisor. Only the author can name a replacement.',
      };
    if (
      !canReceiveEvaluationCase(recipient.evaluationScope, entry.studentEvaluationScope, entry.kind)
    )
      return { ...item, reason: 'The named evaluation advisor cannot receive this draft.' };
    if (recipient.exclusions.length)
      return {
        ...item,
        reason: recipient.exclusions.join(' ') + ' Refresh after their eligibility changes.',
      };
    if (recipient.remainingCapacity < entry.points)
      return {
        ...item,
        reason:
          'The named recipient has ' +
          recipient.remainingCapacity +
          ' points of capacity available and this draft needs ' +
          entry.points +
          '. Review their workload and refresh when capacity is available.',
      };
    return {
      ...item,
      points: entry.points,
      recipientId: recipient._id,
      recipientWorkload: recipient.weightedWorkload,
      recipientCapacity: recipient.effectiveCapacity,
    };
  }
  const draft = await GraduationPlan.findById(selection.draft)
    .select('status version advisor exitExamRequest')
    .session(session)
    .lean();
  const consent = await GraduationDelegationConsent.findById(selection.draft)
    .select('revision withdrawnAt consumedAt expiresAt')
    .session(session)
    .lean();
  if (!draft || draft.status !== 'DRAFT' || !same(draft.advisor, record.advisor))
    return { ...item, reason: 'The original advisor no longer owns an open draft for this case.' };
  if (draft.exitExamRequest)
    return {
      ...item,
      reason: 'A linked exit-exam request makes this draft ineligible for coverage.',
    };
  if (draft.version !== selection.version)
    return {
      ...item,
      reason: 'The saved draft version changed. Ask the author to authorize the current version.',
    };
  if (consent?.withdrawnAt)
    return { ...item, reason: 'The author withdrew permission for this draft.' };
  if (consent?.consumedAt)
    return {
      ...item,
      reason: 'This permission was already used. Review Active delegations or Delegation history.',
    };
  if (!consent || consent.revision !== selection.consentRevision)
    return {
      ...item,
      reason:
        'The author replaced this permission. Review the current authorization before delegating.',
    };
  if (consent.expiresAt <= now)
    return {
      ...item,
      reason: 'Author permission expired. Request new permission if coverage is still needed.',
    };
  return {
    ...item,
    reason: workload.term
      ? 'This draft is no longer in the actionable advising workload. Verify the student is an active advising student.'
      : 'There is no current academic term configured. Check the academic term before delegating.',
  };
}
const reviewable = ['AUTHORIZED', 'PARTIALLY_AUTHORIZED'];
const advisorSummary = (workload, id) => {
  const row = workload.advisors.find((advisor) => same(advisor._id, id));
  return (
    row && { name: row.fullName, workload: row.weightedWorkload, capacity: row.effectiveCapacity }
  );
};

export async function coverageApprovalPlan(id, workload, now, session = null, existing = null) {
  const record = existing ?? (await WorkloadReliefRequest.findById(id).session(session));
  if (!record) throw new AppError(404, 'Coverage request not found');
  if (record.category === 'SCHEDULE_PREPARATION') {
    const advisor = advisorSummary(workload, record.advisor);
    const plan = optimizeAdvisorWorkload(
      {
        ...workload,
        cases: workload.cases.filter((entry) => entry.kind === 'SCHEDULE_PREPARATION'),
      },
      now,
      null,
      String(record.advisor),
    );
    const count = Math.ceil(currentRoundPoints(record) / POINTS.SCHEDULE_PREPARATION);
    const recommendations =
      record.outstanding && record.status === 'AWAITING_COORDINATOR' && record.expiresAt > now
        ? plan.recommendations.slice(0, count)
        : [];
    const byAdvisor = new Map(workload.advisors.map((row) => [row._id, row]));
    const ready = recommendations.map((row) => ({
      caseId: row.caseId,
      label: row.label,
      deadline: row.deadline,
      points: row.points,
      recipientId: row.proposedAdvisor._id,
      recipientName: row.proposedAdvisor.name,
      recipientWorkload: byAdvisor.get(row.proposedAdvisor._id)?.weightedWorkload,
      recipientCapacity: byAdvisor.get(row.proposedAdvisor._id)?.effectiveCapacity,
    }));
    const snapshotId = createHash('sha256')
      .update(
        JSON.stringify([
          String(record._id),
          record.status,
          currentRoundPoints(record),
          plan.snapshotId,
          ready,
        ]),
      )
      .digest('hex');
    return {
      recommendations,
      ready,
      blocked: recommendations.length
        ? []
        : plan.unresolved.map((row, index) => ({
            caseId: row.caseId,
            label: 'Schedule preparation ' + (index + 1),
            reason: row.reason,
          })),
      advisor,
      snapshotId,
    };
  }
  const choices = [];
  if (reviewable.includes(record.status)) {
    for (const [index, selection] of record.authorizations.entries()) {
      const item =
        record.expiresAt <= now
          ? {
              caseId: selection.caseId,
              reason:
                'The coverage request expired. Open a new request if coverage is still needed.',
            }
          : await reviewAuthorizedDraft(selection, record, workload, now, session);
      choices.push({ ...item, label: 'Graduation Draft ' + (index + 1) });
    }
  }
  const ready = choices.filter((choice) => !choice.reason);
  const blocked = choices.filter((choice) => choice.reason);
  const advisor = advisorSummary(workload, record.advisor);
  const recommendations = ready.map((row) => ({
    caseId: row.caseId,
    priority: 'NORMAL',
    proposedAdvisor: { _id: row.recipientId },
  }));
  // Approval uses the same existing fence and authoritative consent/version writes as direct approval.
  const revisions = record.authorizations.map((choice) => [
    choice.caseId,
    choice.version,
    choice.consentRevision,
  ]);
  const snapshotId = createHash('sha256')
    .update(
      JSON.stringify([
        String(record._id),
        record.status,
        workload.term?._id,
        advisor,
        ready,
        revisions,
      ]),
    )
    .digest('hex');
  return { ready, blocked, advisor, snapshotId, recommendations };
}

export async function getReliefRequest(id, viewer) {
  const record = await getRecord(id, viewer);
  const workload = await loadAdvisorWorkload();
  const now = new Date();
  const grants = await AdvisorCaseDelegation.find({ reliefRequest: record._id })
    .select('reliefRequest caseId status expiresAt workloadImpact history')
    .lean();
  const cases = ownerCases(workload, record.advisor);
  const loads = new Map(workload.advisors.map((row) => [row._id, row.weightedWorkload]));
  const grantMilestones = grants.flatMap((grant) =>
    grant.history.filter((event, index) => index === 0 || event.status !== 'ACTIVE'),
  );
  const events = await User.find({
    _id: {
      $in: [...record.history, ...grantMilestones].map((event) => event.actor).filter(Boolean),
    },
  })
    .select('fullName')
    .lean();
  const names = new Map(events.map((actor) => [String(actor._id), actor.fullName]));
  const history = record.history.map((event) => ({
    ...publicHistory(event),
    actorName: names.get(String(event.actor)),
  }));
  const activeCoverage = grants
    .filter((grant) => grant.status === 'ACTIVE' && grant.expiresAt > now)
    .map((grant) => ({ id: grant._id, expiresAt: grant.expiresAt }));
  const milestones = grantMilestones.map((event) => ({
    status: event.status,
    at: event.at,
    actorName: names.get(String(event.actor)),
  }));
  if (
    isAuthor(viewer, record) &&
    record.status === 'AWAITING_PERMISSION' &&
    record.expiresAt > new Date()
  ) {
    const eligible = cases.filter(
      (entry) =>
        entry.kind === category &&
        !entry.activeDelegationId &&
        !entry.hasExitExam &&
        canReceiveEvaluationCase(
          evaluationScope(viewer.email),
          entry.studentEvaluationScope,
          category,
        ),
    );
    const drafts = await GraduationPlan.find({
      _id: { $in: eligible.map((entry) => entry.draftId) },
    })
      .select('student version')
      .populate('student', 'fullName')
      .lean();
    const byId = new Map(drafts.map((draft) => [String(draft._id), draft]));
    const draftOptions = eligible.flatMap((entry) => {
      const draft = byId.get(entry.draftId);
      if (!draft || draft.version !== entry.draftVersion) return [];
      const recipients = rankAllocationCandidates(
        workload.advisors,
        entry,
        loads,
        String(record.advisor),
      )
        .filter((row) => !row.exclusions.length)
        .map(({ _id, fullName, capacity, before, specialization }) => {
          const { availability } = workload.advisors.find((row) => row._id === _id);
          return { _id, fullName, remaining: capacity - before, specialization, availability };
        });
      return [
        {
          _id: draft._id,
          name: draft.student?.fullName ?? 'Graduation draft',
          version: draft.version,
          points: entry.points,
          recipients,
        },
      ];
    });
    const suggested = [];
    let suggestedPoints = 0;
    for (const option of draftOptions) {
      if (suggestedPoints >= currentRoundPoints(record)) break;
      const entry = eligible.find((row) => row.draftId === String(option._id));
      const candidate = rankAllocationCandidates(
        workload.advisors,
        entry,
        loads,
        String(record.advisor),
      ).find((row) => !row.exclusions.length);
      if (!candidate) continue;
      loads.set(candidate._id, candidate.projected);
      suggested.push({ draftId: option._id, recipientId: candidate._id });
      suggestedPoints += option.points;
    }
    return {
      ...present(record),
      ...coverageTotals(record, grants),
      history,
      activeCoverage,
      grantMilestones: milestones,
      advisorSummary: advisorSummary(workload, record.advisor),
      draftOptions,
      suggested,
      suggestedPoints,
    };
  }
  const plan =
    viewer.role === 'COORDINATOR'
      ? await coverageApprovalPlan(id, workload, now, null, record)
      : null;
  const canCancel =
    viewer.role === 'COORDINATOR' &&
    open.includes(record.status) &&
    record.expiresAt > now &&
    grants.length === 0;
  return {
    ...present(record),
    history,
    ...(plan && { ready: plan.ready, blocked: plan.blocked, snapshotId: plan.snapshotId }),
    advisorSummary: advisorSummary(workload, record.advisor),
    ...coverageTotals(record, grants),
    activeCoverage,
    grantMilestones: milestones,
    canCancel,
    additionalReliefLimit: isAuthor(viewer, record)
      ? additionalReliefLimit(record, workload, now, grants)
      : 0,
  };
}

export async function decideReliefRequest(
  id,
  viewer,
  { action, drafts = [], requestedPoints, explanation },
) {
  if (action === 'REQUEST_ADDITIONAL')
    return requestAdditionalRelief(id, viewer, { requestedPoints, explanation });
  await GraduationDelegationConsent.init();
  return withAllocationFence(async (session) => {
    const record = await getRecord(id, viewer, session);
    const now = new Date();
    if (!open.includes(record.status) || record.expiresAt <= now)
      throw new AppError(409, 'This request is closed.');
    if (action === 'CANCEL' ? viewer.role !== 'COORDINATOR' : !isAuthor(viewer, record))
      throw new AppError(403, 'You cannot perform this action.');
    if (
      action === 'CANCEL' &&
      (await AdvisorCaseDelegation.exists({ reliefRequest: record._id }).session(session))
    )
      throw new AppError(409, 'Coverage has already been executed. Review the delegation instead.');
    if (action !== 'CANCEL' && record.status !== 'AWAITING_PERMISSION')
      throw new AppError(409, 'The original advisor already responded.');
    let noticeStatus;
    if (action === 'AUTHORIZE') {
      const workload = await loadAdvisorWorkload(session, now);
      const cases = ownerCases(workload, record.advisor);
      const loads = new Map(workload.advisors.map((row) => [row._id, row.weightedWorkload]));
      const draftPoints = workload.points.GRADUATION_DRAFT;
      if (drafts.length > Math.ceil(currentRoundPoints(record) / draftPoints))
        throw new AppError(409, 'Select only the drafts needed to meet the request.');
      let points = 0;
      const decisions = [];
      for (const selection of drafts) {
        const entry = cases.find(
          (row) => row.draftId === selection.draftId && !row.activeDelegationId && !row.hasExitExam,
        );
        if (
          !entry ||
          entry.draftVersion !== selection.version ||
          !rankAllocationCandidates(workload.advisors, entry, loads, String(record.advisor)).some(
            (row) => row._id === selection.recipientId && !row.exclusions.length,
          )
        )
          throw new AppError(409, 'A draft or receiving advisor is no longer eligible.');
        loads.set(selection.recipientId, loads.get(selection.recipientId) + entry.points);
        const consent = await storeCoverageConsent(
          selection.draftId,
          viewer,
          selection,
          session,
          record.expiresAt,
        );
        decisions.push({
          draft: selection.draftId,
          caseId: entry._id,
          version: selection.version,
          recipient: selection.recipientId,
          consentRevision: consent.revision,
          expiresAt: consent.expiresAt,
        });
        points += entry.points;
      }
      record.authorizations = decisions;
      record.status = points >= currentRoundPoints(record) ? 'AUTHORIZED' : 'PARTIALLY_AUTHORIZED';
      record.history.push({
        status: record.status,
        actor: viewer._id,
        at: now,
        workloadPoints: points,
      });
    } else {
      if (action === 'CANCEL' && record.authorizations.length) {
        for (const choice of record.authorizations) {
          await GraduationDelegationConsent.updateOne(
            { _id: choice.draft, revision: choice.consentRevision, consumedAt: null },
            { $set: { withdrawnAt: now }, $inc: { revision: 1 } },
            { session },
          );
        }
      }
      noticeStatus = action === 'CANCEL' ? 'CANCELLED' : 'DECLINED';
      if (additionalRounds(record).length) {
        const grants = await AdvisorCaseDelegation.find({ reliefRequest: record._id })
          .session(session)
          .lean();
        const advisor = advisorSummary(await loadAdvisorWorkload(session, now), record.advisor);
        settleReliefCoverage(record, grants, advisor, now);
      } else {
        record.status = noticeStatus;
        record.outstanding = false;
      }
      record.history.push({
        status: record.status,
        actor: viewer._id,
        at: now,
        ...(additionalRounds(record).length && { outcome: 'ADDITIONAL_RELIEF_' + noticeStatus }),
      });
    }
    await record.save({ session });
    await notify(record, session, noticeStatus);
    return present(record);
  });
}

export async function scanReliefRequests(now = new Date()) {
  const rows = await WorkloadReliefRequest.find({ outstanding: true }).select('_id').lean();
  for (const row of rows) {
    await withAllocationFence(async (session) => {
      const record = await WorkloadReliefRequest.findOne({
        _id: row._id,
        outstanding: true,
      }).session(session);
      if (!record || record.status === 'DELEGATED') return;
      const choices = await GraduationDelegationConsent.find({
        $or: record.authorizations.length
          ? record.authorizations.map((entry) => ({
              _id: entry.draft,
              revision: entry.consentRevision,
            }))
          : [{ _id: null }],
        consumedAt: null,
        withdrawnAt: null,
        expiresAt: { $gt: now },
      })
        .select('draftVersion')
        .session(session)
        .lean();
      let valid = false;
      for (const choice of choices) {
        if (
          await GraduationPlan.exists({
            _id: choice._id,
            version: choice.draftVersion,
            status: 'DRAFT',
            exitExamRequest: null,
          }).session(session)
        ) {
          valid = true;
          break;
        }
      }
      if (record.expiresAt > now && (!record.authorizations.length || valid)) return;
      if (additionalRounds(record).length) {
        const grants = await AdvisorCaseDelegation.find({ reliefRequest: record._id })
          .session(session)
          .lean();
        const advisor = advisorSummary(await loadAdvisorWorkload(session, now), record.advisor);
        settleReliefCoverage(record, grants, advisor, now);
        record.history.push({
          status: record.status,
          at: now,
          outcome: 'ADDITIONAL_RELIEF_EXPIRED',
        });
        await record.save({ session });
        await notify(record, session, 'EXPIRED');
        return;
      }
      if (
        await AdvisorCaseDelegation.exists({
          reliefRequest: record._id,
          status: 'ACTIVE',
          expiresAt: { $gt: now },
        }).session(session)
      ) {
        record.status = 'DELEGATED';
        record.history.push({
          status: 'DELEGATED',
          at: now,
          outcome: 'REMAINING_PERMISSION_EXPIRED',
        });
        await record.save({ session });
        return;
      }
      record.status = 'EXPIRED';
      record.outstanding = false;
      record.history.push({ status: 'EXPIRED', at: now });
      await record.save({ session });
      await notify(record, session);
    });
  }
}
