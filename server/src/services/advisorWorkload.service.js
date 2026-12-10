import { canReceiveEvaluationCase, evaluationScope } from '../utils/delegatorEvaluationIdentity.js';
import { createHash } from 'node:crypto';
import { allocationReasons, rankAllocationCandidates } from './advisorAllocationRanking.js';
import {
  ACADEMIC_STANDING,
  ADVISING_WORKFLOW_STATUSES as WORKFLOW,
  GRADUATION_PLAN_STATUSES,
  REQUEST_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { AdvisorWorkforceConfiguration } from '../models/AdvisorWorkforceConfiguration.js';
import { DEFAULT_CAPACITY, workforceSummary } from './advisorWorkforcePolicy.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { activeDelegationFilter } from './advisorDelegationAccess.service.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { schedulePreparationSource } from '../utils/schedulePreparationIdentity.js';
import { editLock } from './advisingSchedule.service.js';

const NEAR_CAPACITY_AT = 80;
const UNDERUTILIZED_BELOW = 50;
export const POINTS = Object.freeze({
  SLOT_CHANGE: 2,
  SCHEDULE_PREPARATION: 3,
  GRADUATION_DRAFT: 6,
});
const compareIds = (a, b) => (a._id < b._id ? -1 : Number(a._id > b._id));
const emptyBreakdown = () =>
  Object.fromEntries(Object.keys(POINTS).map((kind) => [kind, { cases: 0, points: 0 }]));

function addCase(totals, { kind, points }) {
  totals.actionableCaseCount += 1;
  totals.weightedWorkload += points;
  totals.breakdown[kind].cases += 1;
  totals.breakdown[kind].points += points;
}

function emptyTotals() {
  return {
    assignedStudentCount: 0,
    actionableCaseCount: 0,
    weightedWorkload: 0,
    breakdown: emptyBreakdown(),
  };
}

// EF-39: the schedule document supplies context for a workflow case, not a second case.
export function calculateAdvisorWorkload({
  term,
  advisors,
  students,
  schedules,
  requests,
  plans,
  configurations = new Map(),
  delegations = [],
  graduationConsents = [],
  now = new Date(),
}) {
  const advisorMap = new Map(
    advisors.map((advisor) => {
      const _id = String(advisor._id);
      const exclusions = [];
      if (!advisor.isActive) exclusions.push('Advisor account is inactive.');
      if (!advisor.advisorProfile?.isInAdvisingSystem)
        exclusions.push('Advisor is outside the advising system.');
      return [
        _id,
        {
          _id,
          fullName: advisor.fullName,
          evaluationScope: evaluationScope(advisor.email),
          exclusions,
          ...emptyTotals(),
        },
      ];
    }),
  );
  const department = emptyTotals();
  const unallocated = emptyTotals();
  const studentMap = new Map(
    students
      .filter(
        (student) =>
          student.isActive && student.studentProfile?.studentType === STUDENT_TYPES.ADVISING,
      )
      .map((student) => [String(student._id), student]),
  );
  const termId = term ? String(term._id) : null;
  const scheduleMap = new Map(
    schedules
      .filter((schedule) => termId && String(schedule.term) === termId)
      .map((schedule) => [String(schedule.student), schedule]),
  );
  const cases = new Map();
  const consents = new Map(graduationConsents.map((row) => [String(row._id), row]));
  const grants = new Map(delegations.map((grant) => [String(grant.source), grant]));
  const blocked = new Map();
  const deadline = term?.advisingDeadline ? new Date(term.advisingDeadline).toISOString() : null;

  function record(kind, key, student, owner, label, identity = key, metadata = {}) {
    // Opaque IDs keep private plan identifiers and student identities out of draft previews.
    const _id = createHash('sha256').update(`${kind}:${identity}`).digest('hex');
    const logicalKey = `${kind}:${key}`;
    if (cases.has(logicalKey)) return;
    const assignedAdvisor = student.studentProfile.assignedAdvisor;
    cases.set(logicalKey, {
      _id,
      kind,
      label,
      points: POINTS[kind],
      studentEvaluationScope: evaluationScope(student.email),
      assignedAdvisorId: assignedAdvisor ? String(assignedAdvisor) : null,
      ownerId: owner ? String(owner) : null,
      ...metadata,
    });
  }

  for (const student of students) {
    if (!student.isActive || !student.studentProfile?.assignedAdvisor) continue;
    const advisor = advisorMap.get(String(student.studentProfile.assignedAdvisor));
    if (advisor) advisor.assignedStudentCount += 1;
    department.assignedStudentCount += 1;
  }

  for (const [studentId, student] of studentMap) {
    const schedule = scheduleMap.get(studentId);
    if (
      !term ||
      (schedule && schedule.source !== SCHEDULE_SOURCES.ADVISING) ||
      schedule?.processedAt
    )
      continue;
    const lock = editLock(student, term, schedule, now);
    if (!lock) {
      const assignedAdvisor = String(student.studentProfile.assignedAdvisor ?? '');
      const grant = grants.get(schedulePreparationSource(studentId, termId));
      const activeGrant =
        grant?.kind === 'SCHEDULE_PREPARATION' &&
        (!grant.expiresAt || new Date(grant.expiresAt) > now) &&
        String(grant.student) === studentId &&
        String(grant.scheduleBinding?.term) === termId &&
        String(grant.originalAdvisor ?? '') === assignedAdvisor;
      const recipient = activeGrant && advisorMap.get(String(grant.recipient));
      const covered =
        recipient &&
        !recipient.exclusions.length &&
        canReceiveEvaluationCase(
          recipient.evaluationScope,
          evaluationScope(student.email),
          'SCHEDULE_PREPARATION',
        );
      record(
        'SCHEDULE_PREPARATION',
        `${termId}:${studentId}`,
        student,
        covered ? grant.recipient : student.studentProfile.assignedAdvisor,
        student.fullName,
        undefined,
        {
          deadline,
          activeDelegationId: activeGrant ? String(grant._id) : null,
          expected: {
            studentId,
            scheduleId: schedule ? String(schedule._id) : null,
            scheduleVersion: schedule?.version ?? null,
            workflowStatus: student.studentProfile.workflowStatus,
          },
          waitingSince: student.studentProfile.workflowUpdatedAt
            ? new Date(student.studentProfile.workflowUpdatedAt).toISOString()
            : null,
          isOnProbation: student.studentProfile.academicStanding === ACADEMIC_STANDING.PROBATION,
        },
      );
    } else if (
      deadline &&
      now > new Date(deadline) &&
      !editLock(student, { ...term, advisingDeadline: null }, schedule, now)
    ) {
      blocked.set('schedule:' + studentId, {
        kind: 'SCHEDULE_PREPARATION',
        ownerId: String(student.studentProfile.assignedAdvisor ?? ''),
        reason: 'The advising deadline closed schedule preparation.',
      });
    }
  }

  for (const request of [...requests].sort((a, b) =>
    String(a._id ?? '').localeCompare(String(b._id ?? '')),
  )) {
    const studentId = String(request.student);
    const student = studentMap.get(studentId);
    const schedule = scheduleMap.get(studentId);
    const slotId = String(request.originalSlot);
    if (
      request.status !== REQUEST_STATUSES.PENDING ||
      !termId ||
      String(request.term) !== termId ||
      !student
    )
      continue;
    const key = `${termId}:${studentId}:${slotId}`;
    if (
      student.studentProfile.workflowStatus !== WORKFLOW.READY_FOR_STUDENT_REVIEW ||
      !schedule ||
      schedule.processedAt ||
      schedule.source !== SCHEDULE_SOURCES.ADVISING ||
      String(schedule._id) !== String(request.schedule) ||
      !schedule.items.some((item) => item.slots.some((slot) => String(slot) === slotId))
    ) {
      if (cases.has('SLOT_CHANGE:' + key)) continue;
      blocked.set('slot:' + key, {
        kind: 'SLOT_CHANGE',
        ownerId: String(student.studentProfile.assignedAdvisor ?? ''),
        reason: 'The linked schedule is stale or no longer ready for student review.',
      });
      continue;
    }
    blocked.delete('slot:' + key);
    const originalAdvisor = student.studentProfile.assignedAdvisor;
    const grant = grants.get(String(request._id));
    const validGrant =
      grant &&
      canReceiveEvaluationCase(
        advisorMap.get(String(grant.recipient))?.evaluationScope,
        evaluationScope(student.email),
        'SLOT_CHANGE',
      ) &&
      String(grant.student) === studentId &&
      String(grant.originalAdvisor ?? '') === String(originalAdvisor ?? '');
    record(
      'SLOT_CHANGE',
      key,
      student,
      validGrant ? grant.recipient : originalAdvisor,
      student.fullName,
      undefined,
      {
        deadline,
        waitingSince: request.createdAt ? new Date(request.createdAt).toISOString() : null,
        isOnProbation: student.studentProfile.academicStanding === ACADEMIC_STANDING.PROBATION,
        activeDelegationId: grant ? String(grant._id) : null,
        expected: {
          requestId: request._id ? String(request._id) : null,
          requestStatus: request.status,
          requestUpdatedAt: request.updatedAt ?? null,
          scheduleId: String(schedule._id),
          scheduleVersion: schedule.version ?? null,
          workflowStatus: student.studentProfile.workflowStatus,
        },
      },
    );
  }

  for (const plan of [...plans].sort((a, b) =>
    compareIds({ _id: String(a._id) }, { _id: String(b._id) }),
  )) {
    const student = studentMap.get(String(plan.student));
    if (term && student && plan.advisor && plan.status === GRADUATION_PLAN_STATUSES.DRAFT) {
      const candidateGrant = grants.get(String(plan._id));
      const grant = canReceiveEvaluationCase(
        advisorMap.get(String(candidateGrant?.recipient))?.evaluationScope,
        evaluationScope(student.email),
        'GRADUATION_DRAFT',
      )
        ? candidateGrant
        : undefined;
      const consent = consents.get(String(plan._id));
      const validConsent =
        !plan.exitExamRequest &&
        consent &&
        String(consent.author) === String(plan.advisor) &&
        consent.draftVersion === plan.version;
      // Existing plan rules permit one active plan per student.
      record(
        'GRADUATION_DRAFT',
        String(plan.student),
        student,
        grant ? grant.recipient : plan.advisor,
        'Private graduation draft',
        String(plan._id),
        {
          hasExitExam: Boolean(plan.exitExamRequest),
          authorId: String(plan.advisor),
          draftId: String(plan._id),
          draftVersion: plan.version,
          activeDelegationId: candidateGrant ? String(candidateGrant._id) : null,
          consent: validConsent
            ? { recipientId: String(consent.recipient), revision: consent.revision }
            : null,
        },
      );
    }
  }

  for (const entry of cases.values()) {
    addCase(department, entry);
    const advisor = advisorMap.get(entry.ownerId);
    if (advisor) addCase(advisor, entry);
  }

  const rows = [...advisorMap.values()]
    .sort((a, b) => b.weightedWorkload - a.weightedWorkload || compareIds(a, b))
    .map((advisor) => {
      const canConfigure = advisor.exclusions.length === 0;
      const summary = workforceSummary(
        configurations.get(advisor._id),
        advisor.weightedWorkload,
        now,
      );
      const exclusions = [...advisor.exclusions];
      if (summary.isOnLeave) exclusions.push('Advisor is on scheduled leave.');
      const eligible = exclusions.length === 0;
      const workload = advisor.weightedWorkload;
      const capacity = summary.effectiveCapacity;
      const utilization = canConfigure && capacity ? Math.round((workload / capacity) * 100) : null;
      let loadStatus = 'Available capacity';
      if (!canConfigure) loadStatus = 'Ineligible';
      else if (summary.isOnLeave) loadStatus = workload ? 'Coverage Required' : 'On Leave';
      else if (!capacity) loadStatus = workload ? 'Coverage Required' : 'Unavailable';
      else if (workload > capacity) loadStatus = 'Overloaded';
      else if (workload * 100 >= NEAR_CAPACITY_AT * capacity) loadStatus = 'Near capacity';
      else if (workload * 100 < UNDERUTILIZED_BELOW * capacity) loadStatus = 'Underutilized';
      return {
        ...advisor,
        ...summary,
        exclusions,
        eligible,
        canConfigure,
        utilization,
        loadStatus,
      };
    });

  const eligibleOwners = new Set(rows.filter((row) => row.eligible).map((row) => row._id));
  for (const entry of cases.values()) {
    if (!eligibleOwners.has(entry.ownerId)) addCase(unallocated, entry);
  }

  return {
    term,
    schedulePreparationClosed: Boolean(
      term?.advisingDeadline && now > new Date(term.advisingDeadline),
    ),
    department,
    activeDelegationCount: delegations.length,
    expiringDelegationCount: delegations.filter(
      (grant) => new Date(grant.expiresAt) <= new Date(+now + 86_400_000),
    ).length,
    unallocated,
    advisors: rows,
    provisionalCapacity: DEFAULT_CAPACITY,
    defaultCapacity: DEFAULT_CAPACITY,
    nearCapacityAt: NEAR_CAPACITY_AT,
    underutilizedBelow: UNDERUTILIZED_BELOW,
    points: POINTS,
    cases: [...cases.values()].sort(compareIds),
    blockedCases: [...blocked.values()],
  };
}

// EF-42, EF-44: move one case in memory. Deduct it from its source only if it changes hands.
export function previewAdvisorAllocation(workload, caseId) {
  const entry = workload.cases.find((item) => item._id === caseId);
  if (!entry)
    throw new AppError(404, 'Actionable case not found. Refresh the workload and try again.');
  const isPrivate = entry.kind === 'GRADUATION_DRAFT';
  const caseDetails = {
    _id: entry._id,
    kind: entry.kind,
    label: entry.label,
    points: entry.points,
    currentAdvisorName: isPrivate
      ? null
      : (workload.advisors.find((advisor) => advisor._id === entry.ownerId)?.fullName ?? null),
  };
  const restriction = entry.activeDelegationId
    ? 'This case already has an active delegation.'
    : isPrivate && !entry.consent
      ? 'Private graduation drafts require author permission before delegation.'
      : null;
  if (restriction)
    return { case: caseDetails, restriction, recommendedAdvisorId: null, advisors: [] };
  const loads = new Map(
    workload.advisors.map((advisor) => [advisor._id, advisor.weightedWorkload]),
  );
  const visibleAdvisors = isPrivate
    ? workload.advisors.filter(
        (row) => row._id === entry.consent.recipientId || row._id === entry.ownerId,
      )
    : workload.advisors;
  const candidates = rankAllocationCandidates(
    visibleAdvisors,
    entry,
    loads,
    isPrivate ? entry.ownerId : undefined,
  );

  const recommendedAdvisorId =
    candidates.find((advisor) => !advisor.exclusions.length)?._id ?? null;
  return {
    case: caseDetails,
    recommendedAdvisorId,
    provisionalCapacity: DEFAULT_CAPACITY,
    restriction:
      entry.kind === 'SCHEDULE_PREPARATION'
        ? 'This comparison is hypothetical. Schedule editing has no case-level authorization boundary.'
        : null,
    advisors: candidates.map((advisor) => {
      const recommended = advisor._id === recommendedAdvisorId;
      let after = advisor.before;
      if (recommended) after = advisor.projected;
      else if (recommendedAdvisorId && advisor.retainsCase) after -= entry.points;
      const reasons = allocationReasons(advisor, isPrivate);
      return {
        _id: advisor._id,
        fullName: advisor.fullName,
        before: advisor.before,
        after,
        projected: advisor.projected,
        effectiveCapacity: advisor.capacity,
        eligible: !advisor.exclusions.length,
        recommended,
        reasons,
      };
    }),
  };
}

export async function loadAdvisorWorkload(session = null, now = new Date()) {
  async function read(queries) {
    if (!session) return Promise.all(queries);
    const results = [];
    for (const query of queries) results.push(await query.session(session));
    return results;
  }
  const termQuery = AcademicTerm.findOne({ isCurrent: true })
    .select('season academicYear advisingDeadline startDate endDate')
    .lean();
  const rosterQueries = [
    AdvisorWorkforceConfiguration.find().lean(),
    User.find({ role: ROLES.ADVISOR })
      .select('email fullName isActive advisorProfile.isInAdvisingSystem')
      .lean(),
    User.find({
      role: ROLES.STUDENT,
      isActive: true,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    })
      .select(
        'email fullName isActive studentProfile.studentType studentProfile.assignedAdvisor studentProfile.workflowStatus studentProfile.workflowUpdatedAt studentProfile.academicStanding',
      )
      .lean(),
    AdvisorCaseDelegation.find(activeDelegationFilter(now))
      .select('source kind student originalAdvisor recipient expiresAt scheduleBinding.term')
      .lean(),
  ];
  async function plansAndConsent() {
    const [plans] = await read([
      GraduationPlan.find({ status: GRADUATION_PLAN_STATUSES.DRAFT })
        .select('student advisor status version exitExamRequest')
        .lean(),
    ]);
    const [consents] = plans.length
      ? await read([
          GraduationDelegationConsent.find({
            _id: { $in: plans.map((plan) => plan._id) },
            expiresAt: { $gt: now },
            consumedAt: null,
            withdrawnAt: null,
          }).lean(),
        ])
      : [[]];
    return [plans, consents];
  }
  async function academicCases() {
    const [term] = await read([termQuery]);
    if (!term) return [term, [], [], [], []];
    const scheduleQueries = [
      StudentSchedule.find({ term: term._id })
        .select('student term source processedAt items.slots version')
        .lean(),
      SlotChangeRequest.find({ term: term._id, status: REQUEST_STATUSES.PENDING })
        .select('student term schedule originalSlot status createdAt updatedAt')
        .lean(),
    ];
    const [[schedules, requests], [plans, consents]] = session
      ? [await read(scheduleQueries), await plansAndConsent()]
      : await Promise.all([read(scheduleQueries), plansAndConsent()]);
    return [term, schedules, requests, plans, consents];
  }
  const [
    [stored, advisors, students, delegations],
    [term, schedules, requests, plans, graduationConsents],
  ] = session
    ? [await read(rosterQueries), await academicCases()]
    : await Promise.all([read(rosterQueries), academicCases()]);
  const configurations = new Map(stored.map((entry) => [String(entry._id), entry]));
  return {
    ...calculateAdvisorWorkload({
      term,
      advisors,
      students,
      schedules,
      requests,
      plans,
      configurations,
      delegations,
      graduationConsents,
      now,
    }),
    configurations,
  };
}

export async function getAdvisorWorkload() {
  const {
    cases,
    blockedCases: _blockedCases,
    configurations: _configurations,
    ...workload
  } = await loadAdvisorWorkload();
  return {
    ...workload,
    advisors: workload.advisors.map(({ evaluationScope: _evaluationScope, ...advisor }) => advisor),
    cases: cases.map(({ _id, kind, label, points }, index) => ({
      _id,
      kind,
      label,
      points,
      number: index + 1,
    })),
  };
}
