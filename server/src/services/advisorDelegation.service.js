import { evaluationGrantScope } from './advisorDelegationAccess.service.js';
import { canReceiveEvaluationCase } from '../utils/delegatorEvaluationIdentity.js';
import { createHash } from 'node:crypto';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { loadAdvisorWorkload } from './advisorWorkload.service.js';
import {
  isDelegatableCase,
  optimizeAdvisorWorkload,
} from './advisorWorkloadOptimization.service.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import { schedulePreparationSource } from '../utils/schedulePreparationIdentity.js';
import { AppError } from '../utils/AppError.js';
import { ROLES } from '../constants/enums.js';

import { expireDelegations } from './advisorDelegationLifecycle.service.js';
import { queueDelegationNotice } from './delegatorNotifications.service.js';

import { findReliefLink, recordReliefGrant } from './workloadReliefAudit.service.js';

import { coverageApprovalPlan } from './workloadRelief.service.js';

export function present(row, now = new Date(), personal = false) {
  const status = row.status === 'ACTIVE' && row.expiresAt <= now ? 'EXPIRED' : row.status;
  const revealDraft = row.kind !== 'GRADUATION_DRAFT' || (personal && status === 'ACTIVE');
  return {
    _id: row._id,
    caseId: row.caseId,
    kind: row.kind,
    source: revealDraft ? row.source : null,
    student: revealDraft ? row.student : null,
    originalAdvisor: row.originalAdvisor,
    recipient: row.recipient,
    approvedBy: row.approvedBy,
    reason: row.reason,
    priority: row.priority,
    startsAt: row.startsAt,
    expiresAt: row.expiresAt,
    history: row.history,
    revision: row.revision,
    recommendedAdvisor: row.recommendedAdvisor ?? null,
    overrideReason: row.overrideReason ?? null,
    workloadImpact: row.workloadImpact ?? null,
    revocationReason: row.revocationReason ?? null,
    reliefRequest: row.reliefRequest ?? null,
    status,
    canOpenCase: personal && status === 'ACTIVE',
  };
}

async function assertApprovalIndexes() {
  const unavailable = () =>
    new AppError(503, 'Delegation approval requires the active grant indexes.');
  let indexes;
  try {
    await AdvisorCaseDelegation.init();
    indexes = await AdvisorCaseDelegation.collection.indexes();
  } catch {
    throw unavailable();
  }
  const hasUniqueActiveIndex = (field) =>
    indexes.some(
      (index) =>
        index.unique === true &&
        Object.keys(index.key).length === 1 &&
        index.key[field] === 1 &&
        Object.keys(index.partialFilterExpression ?? {}).length === 1 &&
        index.partialFilterExpression.status === 'ACTIVE',
    );
  if (!['source', 'caseId'].every(hasUniqueActiveIndex)) throw unavailable();
}

export async function approveAllocation(viewer, input) {
  await assertApprovalIndexes();
  const ids = [...input.caseIds].sort();
  const overrides = new Map((input.recipientOverrides ?? []).map((row) => [row.caseId, row]));
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify(
        input.directCaseId || input.sourceAdvisorId || input.reliefRequestId || overrides.size
          ? [
              input.snapshotId,
              ids,
              input.hours,
              input.reason,
              input.directCaseId ?? null,
              ...(input.reliefRequestId ? [['relief', input.reliefRequestId]] : []),
              ...(input.sourceAdvisorId ? [input.sourceAdvisorId] : []),
              [...overrides.values()].sort((a, b) => a.caseId.localeCompare(b.caseId)),
            ]
          : [input.snapshotId, ids, input.hours, input.reason],
      ),
    )
    .digest('hex');
  return withAllocationFence(async (session) => {
    const actor = await User.exists({
      _id: viewer._id,
      role: ROLES.COORDINATOR,
      isActive: true,
    }).session(session);
    if (!actor) throw new AppError(403, 'An active Coordinator must approve allocations.');
    const previous = await AdvisorCaseDelegation.find({
      approvedBy: viewer._id,
      approvalKey: input.idempotencyKey,
    })
      .session(session)
      .sort({ caseId: 1 })
      .lean();
    if (previous.length) {
      if (previous.some((row) => row.approvalFingerprint !== fingerprint)) {
        throw new AppError(409, 'This approval key was already used for a different selection.');
      }
      return { replayed: true, delegations: previous.map((row) => present(row)) };
    }

    const now = new Date();
    await expireDelegations(now, session);
    const workload = await loadAdvisorWorkload(session, now);
    const plan = input.reliefRequestId
      ? await coverageApprovalPlan(input.reliefRequestId, workload, now, session)
      : optimizeAdvisorWorkload(workload, now, input.directCaseId, input.sourceAdvisorId);
    if (plan.snapshotId !== input.snapshotId) {
      throw new AppError(
        409,
        'The allocation preview is stale. Generate a fresh plan before approving.',
      );
    }
    // Take write locks on the inputs used by authorization and version validation. Only
    // Mongoose's internal version counters change; academic state and ownership do not.
    const currentTerm = await AcademicTerm.updateOne(
      { _id: workload.term?._id, isCurrent: true },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    );
    if (!currentTerm.matchedCount)
      throw new AppError(409, 'The current term changed. Generate a fresh plan.');
    const proposals = new Map(plan.recommendations.map((proposal) => [proposal.caseId, proposal]));
    const cases = new Map(workload.cases.map((entry) => [entry._id, entry]));
    const grants = [];
    for (const id of ids) {
      const proposal = proposals.get(id);
      const entry = cases.get(id);
      if (!proposal || !entry || !isDelegatableCase(entry)) {
        throw new AppError(
          409,
          'A selected case is no longer eligible. No delegations were applied.',
        );
      }
      const override = overrides.get(id);
      const recipient = override?.recipientId ?? proposal.proposedAdvisor._id;
      const recipientAdvisor = workload.advisors.find((row) => row._id === recipient);
      if (
        !recipientAdvisor ||
        !canReceiveEvaluationCase(
          recipientAdvisor.evaluationScope,
          entry.studentEvaluationScope,
          entry.kind,
        )
      )
        throw new AppError(409, 'The selected advisor cannot receive this academic case.');
      if (override && !proposal.eligibleRecipients.some((row) => row._id === recipient)) {
        throw new AppError(
          409,
          'An overridden recipient is no longer eligible. No delegations were applied.',
        );
      }
      if (entry.kind === 'SCHEDULE_PREPARATION') {
        const { studentId, scheduleId, scheduleVersion, workflowStatus } = entry.expected;
        const expiresAt = new Date(
          Math.min(
            now.getTime() + input.hours * 3_600_000,
            entry.deadline ? Date.parse(entry.deadline) : Infinity,
          ),
        );
        if (expiresAt <= now) throw new AppError(409, 'The advising deadline has passed.');
        const student = await User.updateOne(
          {
            _id: studentId,
            role: ROLES.STUDENT,
            isActive: true,
            'studentProfile.studentType': 'ADVISING',
            'studentProfile.assignedAdvisor': entry.assignedAdvisorId,
            'studentProfile.workflowStatus': workflowStatus,
          },
          { $inc: { __v: 1 } },
          { session, timestamps: false },
        );
        if (!student.matchedCount)
          throw new AppError(409, 'The advising student or workflow changed.');
        if (scheduleId) {
          const schedule = await StudentSchedule.updateOne(
            {
              _id: scheduleId,
              student: studentId,
              term: workload.term._id,
              version: scheduleVersion,
              source: 'ADVISING',
              processedAt: null,
            },
            { $inc: { __v: 1 } },
            { session, timestamps: false },
          );
          if (!schedule.matchedCount)
            throw new AppError(409, 'The schedule draft changed. Refresh the preview.');
        } else if (
          await StudentSchedule.exists({ student: studentId, term: workload.term._id }).session(
            session,
          )
        ) {
          throw new AppError(409, 'A schedule draft was created. Refresh the preview.');
        }
        grants.push({
          caseId: id,
          source: schedulePreparationSource(studentId, workload.term._id),
          kind: entry.kind,
          student: studentId,
          originalAdvisor: entry.assignedAdvisorId,
          recipient,
          approvedBy: viewer._id,
          reason: input.reason,
          priority: proposal.priority,
          startsAt: now,
          expiresAt,
          status: 'ACTIVE',
          actions: ['VIEW_PREPARATION', 'EDIT_PREPARATION', 'SEND_FOR_STUDENT_REVIEW'],
          scheduleBinding: {
            term: workload.term._id,
            scheduleAtApproval: scheduleId,
            versionAtApproval: scheduleVersion,
          },
          history: [{ status: 'ACTIVE', actor: viewer._id, at: now }],
          reliefRequest: input.reliefRequestId,
          approvalKey: input.idempotencyKey,
          approvalFingerprint: fingerprint,
        });
        continue;
      }
      if (entry.kind === 'GRADUATION_DRAFT') {
        if (override)
          throw new AppError(409, 'Draft coverage requires the recipient named by the author.');
        const draft = await GraduationPlan.findOneAndUpdate(
          {
            _id: entry.draftId,
            advisor: entry.authorId,
            version: entry.draftVersion,
            status: 'DRAFT',
            exitExamRequest: null,
          },
          { $inc: { __v: 1 } },
          { session, timestamps: false, returnDocument: 'after' },
        )
          .select('student')
          .lean();
        const consent = await GraduationDelegationConsent.updateOne(
          {
            _id: entry.draftId,
            author: entry.authorId,
            draftVersion: entry.draftVersion,
            revision: entry.consent.revision,
            recipient,
            consumedAt: null,
            withdrawnAt: null,
            expiresAt: { $gt: now },
          },
          { $set: { consumedAt: now }, $inc: { revision: 1 } },
          { session },
        );
        if (
          !draft ||
          !consent.matchedCount ||
          !(await User.exists({
            _id: draft.student,
            role: ROLES.STUDENT,
            isActive: true,
            'studentProfile.studentType': 'ADVISING',
          }).session(session))
        )
          throw new AppError(
            409,
            'The private draft or author consent changed. No delegations were applied.',
          );
        grants.push({
          caseId: id,
          source: entry.draftId,
          reliefRequest: input.reliefRequestId ?? (await findReliefLink(entry, recipient, session)),
          kind: entry.kind,
          student: draft.student,
          originalAdvisor: entry.authorId,
          recipient,
          approvedBy: viewer._id,
          reason: input.reason,
          priority: proposal.priority,
          startsAt: now,
          expiresAt: new Date(now.getTime() + input.hours * 3_600_000),
          status: 'ACTIVE',
          actions: ['VIEW', 'EDIT_DRAFT', 'SUBMIT_DRAFT'],
          history: [{ status: 'ACTIVE', actor: viewer._id, at: now, outcome: 'AUTHOR_CONSENT' }],
          approvalKey: input.idempotencyKey,
          approvalFingerprint: fingerprint,
        });
        continue;
      }
      const request = await SlotChangeRequest.findById(entry.expected.requestId)
        .session(session)
        .select('student')
        .lean();
      if (!request) throw new AppError(409, 'A selected request is no longer available.');
      const schedule = await StudentSchedule.updateOne(
        {
          _id: entry.expected.scheduleId,
          version: entry.expected.scheduleVersion,
          processedAt: null,
        },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      const student = await User.updateOne(
        {
          _id: request.student,
          role: ROLES.STUDENT,
          isActive: true,
          'studentProfile.assignedAdvisor': entry.assignedAdvisorId,
          'studentProfile.workflowStatus': entry.expected.workflowStatus,
        },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      if (!schedule.matchedCount || !student.matchedCount)
        throw new AppError(409, 'The student or schedule changed. Generate a fresh plan.');
      grants.push({
        caseId: id,
        source: entry.expected.requestId,
        kind: entry.kind,
        student: request.student,
        originalAdvisor: entry.assignedAdvisorId,
        recipient,
        approvedBy: viewer._id,
        reason: override ? input.reason + ' / Override: ' + override.reason : input.reason,
        priority: proposal.priority,
        startsAt: now,
        expiresAt: new Date(now.getTime() + input.hours * 3_600_000),
        status: 'ACTIVE',
        actions: ['VIEW', 'COMPARE', 'APPROVE', 'REJECT'],
        history: [{ status: 'ACTIVE', actor: viewer._id, at: now }],
        approvalKey: input.idempotencyKey,
        approvalFingerprint: fingerprint,
      });
    }
    // Validate the selected subset without relying on outgoing moves that were deselected.
    const load = new Map(workload.advisors.map((row) => [row._id, row.weightedWorkload]));
    const before = new Map(load);
    const capacity = new Map(
      workload.advisors
        .filter((row) => row.eligible)
        .map((row) => [row._id, row.effectiveCapacity]),
    );
    for (const grant of grants) {
      const entry = cases.get(grant.caseId);
      if (load.has(entry.ownerId)) load.set(entry.ownerId, load.get(entry.ownerId) - entry.points);
      load.set(grant.recipient, load.get(grant.recipient) + entry.points);
    }
    if (
      grants.some(
        (grant) =>
          !capacity.has(grant.recipient) ||
          load.get(grant.recipient) > capacity.get(grant.recipient),
      )
    ) {
      throw new AppError(
        409,
        'The selected batch exceeds recipient capacity. No delegations were applied.',
      );
    }
    const recipients = [...new Set(grants.map((grant) => grant.recipient))].sort();
    const eligible = await User.updateMany(
      {
        _id: { $in: recipients },
        role: ROLES.ADVISOR,
        isActive: true,
        'advisorProfile.isInAdvisingSystem': true,
      },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    );
    if (eligible.matchedCount !== recipients.length)
      throw new AppError(409, 'A receiving advisor is no longer eligible.');
    for (const grant of grants) {
      const entry = cases.get(grant.caseId);
      grant.recommendedAdvisor = proposals.get(grant.caseId).proposedAdvisor._id;
      grant.overrideReason = overrides.get(grant.caseId)?.reason;
      grant.workloadImpact = {
        points: entry.points,
        sourceBefore: before.get(entry.ownerId),
        sourceAfter: load.get(entry.ownerId),
        recipientBefore: before.get(grant.recipient),
        recipientAfter: load.get(grant.recipient),
      };
    }
    const saved = await AdvisorCaseDelegation.insertMany(grants, { session, ordered: true });
    for (const row of saved) {
      await queueDelegationNotice(
        overrides.has(row.caseId) ? 'OVERRIDDEN' : 'APPROVED',
        row,
        session,
      );
      await recordReliefGrant(row, viewer._id, 'DELEGATION_APPROVED', now, session);
    }
    return { replayed: false, delegations: saved.map((row) => present(row, now)) };
  });
}

export async function listDelegations(viewer) {
  const filter =
    viewer.role === ROLES.COORDINATOR
      ? {}
      : { $or: [{ recipient: viewer._id }, { originalAdvisor: viewer._id }] };
  const rows = await AdvisorCaseDelegation.find({
    $and: [filter, await evaluationGrantScope(viewer)],
  })
    .sort({ createdAt: -1, _id: -1 })
    .populate('student', 'fullName studentProfile.studentId')
    .populate('originalAdvisor recipient', 'fullName')
    .lean();
  return rows.map((row) =>
    present(
      row,
      new Date(),
      viewer.role === ROLES.ADVISOR &&
        String(row.recipient?._id ?? row.recipient) === String(viewer._id),
    ),
  );
}

export async function revokeDelegation(viewer, id, reason) {
  return withAllocationFence(async (session) => {
    const actor = await User.exists({
      _id: viewer._id,
      role: ROLES.COORDINATOR,
      isActive: true,
    }).session(session);
    if (!actor) throw new AppError(403, 'An active Coordinator must revoke delegations.');
    const now = new Date();
    const row = await AdvisorCaseDelegation.findOneAndUpdate(
      { _id: id, status: 'ACTIVE', expiresAt: { $gt: now } },
      {
        $set: { status: 'REVOKED', ...(reason && { revocationReason: reason }) },
        $inc: { revision: 1 },
        $push: { history: { status: 'REVOKED', actor: viewer._id, at: now } },
      },
      { session, returnDocument: 'after' },
    );
    if (!row) throw new AppError(409, 'Only active delegations can be revoked.');
    await queueDelegationNotice('REVOKED', row, session);
    await recordReliefGrant(row, viewer._id, 'DELEGATION_REVOKED', now, session);
    return present(row, now);
  });
}
