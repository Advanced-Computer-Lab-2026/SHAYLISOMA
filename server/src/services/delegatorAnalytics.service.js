import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { WorkloadReliefRequest } from '../models/WorkloadReliefRequest.js';
import { TIMEZONE } from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import { loadAdvisorWorkload, POINTS } from './advisorWorkload.service.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const DAY = 86_400_000;
const HOUR = 3_600_000;
const closed = ['COMPLETED', 'REVOKED', 'EXPIRED'];
const number = Number.isFinite;
const sum = (rows, value) => rows.reduce((total, item) => total + value(item), 0);
const mean = (values) => (values.length ? sum(values, (value) => value) / values.length : null);
const ratio = (numerator, denominator) => (denominator ? (numerator * 100) / denominator : null);
const same = (left, right) => String(left) === String(right);
const dayOf = (date) => dayjs(date).tz(TIMEZONE).format('YYYY-MM-DD');
const shiftDay = (day, by) => dayjs.utc(day).add(by, 'day').format('YYYY-MM-DD');
const midnight = (day) => dayjs.tz(day + 'T00:00:00', TIMEZONE).toDate();
const approvalKey = (row) => row.approvalKey && String(row.approvedBy) + ':' + row.approvalKey;

export function reportingPeriod(query, now) {
  const today = dayOf(now);
  const from = query.from ?? shiftDay(today, -29);
  const to = query.to ?? today;
  const start = midnight(from);
  const scheduledEnd = midnight(shiftDay(to, 1));
  if (from > to || to > today || dayjs.utc(to).diff(dayjs.utc(from), 'day') >= 366)
    throw new AppError(400, 'Choose up to 366 days through today, with the start before the end.');
  const end = new Date(Math.min(+scheduledEnd, +now));
  return { from, to, start, end, elapsedDays: (+end - +start) / DAY, inProgress: to === today };
}

function terminal(row) {
  const event = row.history?.find((item) => closed.includes(item.status));
  if (event) return event.outcome === 'WITHDRAWN' ? { ...event, status: 'WITHDRAWN' } : event;
  if (row.status === 'ACTIVE' || row.status === 'EXPIRED')
    return { status: 'EXPIRED', at: row.expiresAt };
  return { status: row.status, at: null };
}

const approvalMetrics = (rows) => ({
  points: rows.length
    ? rows.some((row) => number(row.workloadImpact?.points))
      ? sum(rows, (row) => row.workloadImpact?.points ?? 0)
      : null
    : 0,
  missingPoints: rows.filter((row) => !number(row.workloadImpact?.points)).length,
});

function impactFor(request, grants, period) {
  const linked = grants.filter(
    (row) => same(row.reliefRequest, request._id) && row.startsAt < period.end,
  );
  const events = request.history.filter((event) => event.at < period.end);
  const status = events.at(-1)?.status ?? null;
  const permissions = events.filter(
    (event) => !event.outcome && ['AUTHORIZED', 'PARTIALLY_AUTHORIZED'].includes(event.status),
  );
  const consent = permissions[0];
  const additions = events.filter((event) => event.outcome === 'ADDITIONAL_RELIEF_REQUESTED');
  const lastAddition = additions.at(-1)?.at;
  const execution = events.filter((event) => event.outcome === 'DELEGATION_APPROVED');
  const sorted = linked.toSorted((a, b) => +a.startsAt - +b.startsAt);
  const before = sorted[0]?.workloadImpact?.sourceBefore ?? null;
  const after = sorted.at(-1)?.workloadImpact?.sourceAfter ?? null;
  const first = execution[0];
  const last = execution.at(-1);
  const capacityBefore = first?.capacity ?? null;
  const capacityAfter = last?.capacity ?? null;
  const transfers = new Map();
  for (const grant of sorted) {
    const snapshot = grant.workloadImpact;
    if (number(snapshot?.sourceBefore) && number(snapshot?.sourceAfter)) {
      const identity =
        approvalKey(grant) ??
        +grant.startsAt + ':' + snapshot.sourceBefore + ':' + snapshot.sourceAfter;
      transfers.set(identity, snapshot.sourceBefore - snapshot.sourceAfter);
    }
  }
  const reduction = sum([...transfers.values()], (points) => points);
  // The first and last approval snapshots can span separate transactions and intervening work.
  const impact =
    before === null || after === null
      ? null
      : {
          before,
          after,
          reduction,
          percent: transfers.size === 1 ? ratio(reduction, before) : null,
          utilizationBefore: ratio(before, capacityBefore),
          utilizationAfter: ratio(after, capacityAfter),
          remaining: capacityAfter === null ? null : Math.max(0, after - capacityAfter),
          overloadReduction:
            capacityBefore === null || capacityAfter === null
              ? null
              : Math.max(0, before - capacityBefore) - Math.max(0, after - capacityAfter),
          multipleApprovals: transfers.size > 1,
        };
  const completed = linked.filter((row) => {
    const event = terminal(row);
    return (
      event.status === 'COMPLETED' &&
      event.outcome !== 'WITHDRAWN' &&
      event.at &&
      event.at < period.end
    );
  });
  return {
    status,
    requestId: String(request._id),
    category: request.category ?? 'GRADUATION_DRAFT',
    historyDelegationId: sorted.findLast((grant) => closed.includes(grant.status))?._id ?? null,
    requested:
      request.requestedPoints + sum(additions, (event) => event.additionalRequestedPoints ?? 0),
    originalRequested: request.requestedPoints,
    additionalRequested: sum(additions, (event) => event.additionalRequestedPoints ?? 0),
    authorized: permissions.some((event) => number(event.workloadPoints))
      ? sum(permissions, (event) => event.workloadPoints ?? 0)
      : null,
    awaitingExecution:
      ['AUTHORIZED', 'PARTIALLY_AUTHORIZED', 'AWAITING_COORDINATOR'].includes(status) &&
      !linked.some((grant) => !lastAddition || grant.startsAt >= lastAddition),
    executed: approvalMetrics(linked),
    completed: approvalMetrics([
      ...new Map(completed.map((row) => [row.caseId ?? row._id, row])).values(),
    ]),
    impact,
    authorizationHours: consent ? (+consent.at - +request.createdAt) / HOUR : null,
    executionHours: consent && sorted.length ? (+sorted[0].startsAt - +consent.at) / HOUR : null,
  };
}

export function summarizeAnalytics({
  workload,
  grants,
  requests,
  currentOutstanding,
  period,
  query,
  now,
}) {
  const within = (at) => at && at >= period.start && at < period.end;
  const advisors = workload.advisors;
  const eligible = advisors.filter((row) => row.eligible);
  const onLeave = advisors.filter((row) => row.canConfigure && row.isOnLeave);
  const overloaded = advisors.filter(
    (row) => row.canConfigure && row.weightedWorkload > row.effectiveCapacity,
  );
  const workforce = {
    eligible: eligible.length,
    available: eligible.filter((row) => row.effectiveCapacity > 0).length,
    onLeave: onLeave.length,
    assignedStudents: workload.department.assignedStudentCount,
    actionableCases: workload.department.actionableCaseCount,
    workload: workload.department.weightedWorkload,
    effectiveCapacity: sum(eligible, (row) => row.effectiveCapacity),
    receivingCapacity: sum(eligible, (row) => row.remainingCapacity),
    overloaded: overloaded.length,
    excess: sum(overloaded, (row) => row.weightedWorkload - row.effectiveCapacity),
    withoutEligibleOwner: workload.unallocated.actionableCaseCount,
    active: workload.activeDelegationCount,
    outstandingRequests: currentOutstanding,
  };
  const stateAtEnd = (row) => {
    const event = terminal(row);
    return event.at
      ? event.at < period.end
        ? event.status
        : 'ACTIVE'
      : row.status === 'COMPLETED' || row.status === 'REVOKED'
        ? 'UNKNOWN'
        : 'ACTIVE';
  };
  const scoped = grants.filter(
    (row) =>
      (!query.advisorId ||
        same(row.originalAdvisor, query.advisorId) ||
        same(row.recipient, query.advisorId)) &&
      (!query.kind || row.kind === query.kind) &&
      (!query.status || stateAtEnd(row) === query.status),
  );
  const approved = scoped.filter((row) => within(row.startsAt));
  const events = scoped
    .map((row) => ({ row, ...terminal(row) }))
    .filter((event) => within(event.at));
  const completions = events.filter(
    (event) => event.status === 'COMPLETED' && event.outcome !== 'WITHDRAWN',
  );
  const times = completions
    .map((event) => (+event.at - +event.row.startsAt) / HOUR)
    .filter((time) => time >= 0)
    .sort((a, b) => a - b);
  const median = times.length
    ? (times[Math.floor((times.length - 1) / 2)] + times[Math.floor(times.length / 2)]) / 2
    : null;
  const outcomes = Object.fromEntries(
    [...closed, 'ACTIVE', 'WITHDRAWN', 'UNKNOWN'].map((status) => [
      status,
      approved.filter((row) => stateAtEnd(row) === status).length,
    ]),
  );
  const knownOutcomes = approved.length - outcomes.UNKNOWN;
  const batchCounts = new Map();
  for (const row of grants)
    if (approvalKey(row))
      batchCounts.set(approvalKey(row), (batchCounts.get(approvalKey(row)) ?? 0) + 1);
  const bulk = approved.filter((row) => batchCounts.get(approvalKey(row)) > 1).length;
  const activity = {
    approved: approved.length,
    activeAtEnd: scoped.filter((row) => row.startsAt < period.end && stateAtEnd(row) === 'ACTIVE')
      .length,
    completed: completions.length,
    withdrawn: events.filter((item) => item.outcome === 'WITHDRAWN').length,
    revoked: events.filter((item) => item.status === 'REVOKED').length,
    expired: events.filter((item) => item.status === 'EXPIRED').length,
    uniqueCases: new Set(approved.map((row) => row.caseId).filter(Boolean)).size,
    missingCaseIds: approved.filter((row) => !row.caseId).length,
    events: approved.length + events.length,
    redistributed: approvalMetrics(approved),
    completedWork: approvalMetrics(completions.map((item) => item.row)),
    caseTypes: Object.fromEntries(
      Object.keys(POINTS)

        .map((kind) => [kind, approved.filter((row) => row.kind === kind).length]),
    ),
    bulk,
    approvalModeUnknown: approved.length - bulk,
    leaveCoverage: null,
    overrides: approved.filter((row) => row.overrideReason).length,
    overrideAuditMissing: approved.filter((row) => !row.recommendedAdvisor).length,
    outcomes,
    knownOutcomes,
    meanHours: mean(times),
    medianHours: median,
    timedCompletions: times.length,
    completionRate: ratio(
      approved.filter(
        (row) => stateAtEnd(row) === 'COMPLETED' && terminal(row).outcome !== 'WITHDRAWN',
      ).length,
      knownOutcomes,
    ),
    expiryRate: ratio(outcomes.EXPIRED, knownOutcomes),
    revocationRate: ratio(outcomes.REVOKED, knownOutcomes),
  };
  const names = new Map(advisors.map((row) => [row._id, row.fullName]));
  const coverage = requests
    .filter(
      (request) =>
        within(request.createdAt) &&
        (!query.advisorId || same(request.advisor, query.advisorId)) &&
        (!query.kind || query.kind === (request.category ?? 'GRADUATION_DRAFT')),
    )
    .map((request) => ({
      advisor: names.get(String(request.advisor)) ?? 'Advisor unavailable',
      requestedAt: request.createdAt,
      ...impactFor(request, grants, period),
    }));
  const coverageSummary = {
    requests: coverage.length,
    authorized: coverage.filter((row) => row.authorized > 0).length,
    executed: coverage.filter((row) => (row.executed.points ?? 0) > 0 || row.executed.missingPoints)
      .length,
    completed: coverage.filter(
      (row) => (row.completed.points ?? 0) > 0 || row.completed.missingPoints,
    ).length,
    resolved: coverage.filter((row) => row.status === 'RESOLVED').length,
    partiallyAuthorized: coverage.filter(
      (row) => row.authorized > 0 && row.authorized < row.requested,
    ).length,
    awaitingExecution: coverage.filter((row) => row.awaitingExecution).length,
    unresolved: coverage.filter((row) => row.status !== 'RESOLVED').length,
    meanAuthorizationHours: mean(coverage.map((row) => row.authorizationHours).filter(number)),
    meanExecutionHours: mean(coverage.map((row) => row.executionHours).filter(number)),
  };
  const comparisons = advisors
    .filter((row) => !query.advisorId || same(row._id, query.advisorId))
    .map((row) => {
      const done = completions.filter((event) => same(event.row.recipient, row._id));
      return {
        id: row._id,
        name: row.fullName,
        students: row.assignedStudentCount,
        cases: row.actionableCaseCount,
        workload: row.weightedWorkload,
        capacity: row.effectiveCapacity,
        utilization: row.utilization,
        incoming: approved.filter((grant) => same(grant.recipient, row._id)).length,
        outgoing: approved.filter((grant) => same(grant.originalAdvisor, row._id)).length,
        completed: done.length,
        averageHours: mean(
          done
            .map((event) => (+event.at - +event.row.startsAt) / HOUR)
            .filter((value) => value >= 0),
        ),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const days = new Map();
  const bucket = (at) => {
    const day = dayOf(at);
    if (!days.has(day))
      days.set(day, { day, approved: 0, completed: 0, points: 0, missingPoints: 0 });
    return days.get(day);
  };
  for (const row of approved) {
    const day = bucket(row.startsAt);
    day.approved++;
    if (number(row.workloadImpact?.points)) day.points += row.workloadImpact.points;
    else day.missingPoints++;
  }
  for (const item of completions) bucket(item.at).completed++;
  const insights = [];
  if (workforce.excess && workforce.receivingCapacity >= workforce.excess)
    insights.push({
      text: 'Available capacity covers the excess in aggregate. Review case eligibility and consent before moving work.',
      action: 'Resolve overload',
      target: 'attention',
    });
  if (onLeave.some((row) => row.weightedWorkload > 0))
    insights.push({
      text: 'At least one advisor on leave still has actionable work.',
      action: 'Review leave coverage',
      target: 'attention',
    });
  if (coverageSummary.awaitingExecution)
    insights.push({
      text: 'Some authorized requests have no recorded execution by the period cutoff.',
      action: 'Review coverage requests',
      target: 'coverage-requests',
    });
  if (activity.expired >= 2)
    insights.push({
      text: 'Multiple delegations expired in the reporting period. Review whether the cases needed longer or different coverage.',
      action: 'Open delegation history',
      target: 'delegation-history',
    });
  const graduationPoints = workload.department.breakdown?.GRADUATION_DRAFT?.points ?? 0;
  if (workforce.workload > 0 && graduationPoints >= workforce.workload / 2)
    insights.push({
      text: 'Graduation planning accounts for at least half of the current weighted workload.',
      action: 'Review coverage requests',
      target: 'coverage-requests',
    });
  if (coverage.some((row) => row.status === 'AWAITING_PERMISSION'))
    insights.push({
      text: 'Some graduation coverage requests are awaiting permission from the original advisor.',
      action: 'Review coverage requests',
      target: 'coverage-requests',
    });
  if (coverage.some((row) => row.impact?.overloadReduction > 0 && row.impact.remaining === 0))
    insights.push({
      text: 'At least one recorded approval brought an advisor within effective capacity at execution.',
      action: 'Open delegation history',
      target: 'delegation-history',
    });
  const audited = activity.approved - activity.overrideAuditMissing;
  if (audited >= 3 && activity.overrides >= audited / 2)
    insights.push({
      text: 'At least half of approvals with recorded recommendation details used a manual override.',
      action: 'Open delegation history',
      target: 'delegation-history',
    });
  return {
    period,
    generatedAt: now,
    filters: query,
    workforce,
    activity,
    coverage,
    coverageSummary,
    termRange:
      workload.term?.startDate && workload.term?.endDate
        ? {
            from: dayOf(workload.term.startDate),
            to: dayOf(new Date(Math.min(+now, +new Date(workload.term.endDate)))),
          }
        : null,
    comparisons,
    advisorOptions: advisors
      .map((row) => ({ id: row._id, name: row.fullName }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    trends: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
    insights,
  };
}

export async function getDelegatorAnalytics(query, now = new Date()) {
  const period = reportingPeriod(query, now);
  const [workload, grants, requests, currentOutstanding] = await Promise.all([
    loadAdvisorWorkload(null, now),
    AdvisorCaseDelegation.find({
      startsAt: { $lt: period.end },
      $or: [
        { startsAt: { $gte: period.start } },
        { expiresAt: { $gte: period.start } },
        { 'history.at': { $gte: period.start } },
      ],
    })
      .select(
        'caseId kind originalAdvisor recipient approvedBy approvalKey status startsAt expiresAt history.status history.at history.outcome reliefRequest workloadImpact recommendedAdvisor overrideReason',
      )
      .lean(),
    WorkloadReliefRequest.find({ createdAt: { $gte: period.start, $lt: period.end } })
      .select(
        'advisor category requestedPoints createdAt history.status history.at history.outcome history.capacity history.workloadPoints history.additionalRequestedPoints',
      )
      .lean(),
    WorkloadReliefRequest.countDocuments({ outstanding: true }),
  ]);
  return summarizeAnalytics({ workload, grants, requests, currentOutstanding, period, query, now });
}
