import assert from 'node:assert/strict';
import test from 'node:test';
import { reportingPeriod, summarizeAnalytics } from './delegatorAnalytics.service.js';

const now = new Date('2026-12-08T14:00:00Z');
const date = (value) => new Date(value);
const query = { from: '2026-12-07', to: '2026-12-07' };
const period = reportingPeriod(query, now);
const advisor = (id, workload, capacity) => ({
  _id: id,
  fullName: id,
  eligible: capacity > 0,
  canConfigure: true,
  isOnLeave: capacity === 0,
  effectiveCapacity: capacity,
  remainingCapacity: Math.max(0, capacity - workload),
  weightedWorkload: workload,
  assignedStudentCount: 5,
  actionableCaseCount: 2,
  utilization: capacity ? (workload * 100) / capacity : null,
});
const workload = {
  advisors: [advisor('source', 30, 20), advisor('recipient', 2, 20), advisor('leave', 2, 0)],
  department: { assignedStudentCount: 15, actionableCaseCount: 6, weightedWorkload: 34 },
  unallocated: { actionableCaseCount: 2 },
  activeDelegationCount: 1,
};
const grant = (caseId, extra = {}) => ({
  caseId,
  status: 'ACTIVE',
  startsAt: date('2026-12-07T09:00Z'),
  expiresAt: date('2026-12-08T09:00Z'),
  originalAdvisor: 'source',
  recipient: 'recipient',
  approvedBy: 'coordinator',
  kind: 'GRADUATION_DRAFT',
  history: [],
  workloadImpact: { points: 6, sourceBefore: 30, sourceAfter: 18 },
  ...extra,
});
const event = (status, at, outcome) => ({ status, at: date(at), outcome });
const report = (grants = [], requests = [], filters = {}) =>
  summarizeAnalytics({
    workload,
    period,
    now,
    grants,
    requests,
    currentOutstanding: 2,
    query: { ...query, ...filters },
  });

test('uses inclusive Cairo dates and current snapshots independently of filters', () => {
  assert.equal(period.start.toISOString(), '2026-12-06T22:00:00.000Z');
  assert.equal(period.end.toISOString(), '2026-12-07T22:00:00.000Z');
  const summer = reportingPeriod({ from: '2026-08-01', to: '2026-08-01' }, now);
  assert.equal(summer.start.toISOString(), '2026-07-31T21:00:00.000Z');
  assert.throws(() => reportingPeriod({ from: '2026-12-09', to: '2026-12-10' }, now), {
    status: 400,
  });
  const empty = report();
  assert.equal(empty.activity.completionRate, null);
  assert.equal(empty.activity.meanHours, null);
  assert.equal(empty.workforce.excess, 12);
  assert.equal(empty.workforce.onLeave, 1);
  assert.deepEqual(
    report([], [], { advisorId: 'recipient', kind: 'SLOT_CHANGE' }).workforce,
    empty.workforce,
  );
});

test('counts committed cases, distinct IDs, successful closures and cutoff rates with missing audit data', () => {
  const grants = [
    grant('repeat', {
      status: 'COMPLETED',
      history: [event('COMPLETED', '2026-12-07T10:00Z', 'SUBMITTED')],
    }),
    grant('repeat', {
      status: 'REVOKED',
      history: [event('REVOKED', '2026-12-07T12:00Z')],
      overrideReason: 'Recorded',
      recommendedAdvisor: 'recipient',
    }),
    grant('slot', {
      kind: 'SLOT_CHANGE',
      workloadImpact: undefined,
      status: 'COMPLETED',
      history: [event('COMPLETED', '2026-12-07T12:00Z', 'REJECTED')],
    }),
    grant('active'),
    grant('expired', { expiresAt: date('2026-12-07T21:00Z') }),
    grant('legacy', { status: 'COMPLETED', history: [] }),
    grant('late', { startsAt: period.end }),
    grant('prior', {
      startsAt: date('2026-12-06T18:00Z'),
      status: 'COMPLETED',
      history: [event('COMPLETED', '2026-12-07T00:00Z')],
    }),
  ];
  const { activity } = report(grants);
  assert.equal(activity.approved, 6);
  assert.equal(activity.uniqueCases, 5);
  assert.equal(activity.completed, 3);
  assert.equal(activity.activeAtEnd, 1);
  assert.equal(activity.expired, 1);
  assert.equal(activity.revoked, 1);
  assert.equal(activity.outcomes.UNKNOWN, 1);
  assert.equal(activity.completionRate, 40);
  assert.equal(activity.meanHours, 10 / 3);
  assert.equal(activity.medianHours, 3);
  assert.deepEqual(activity.redistributed, { points: 30, missingPoints: 1 });
  assert.deepEqual(activity.completedWork, { points: 12, missingPoints: 1 });
  assert.equal(report(grants, [], { advisorId: 'unrelated' }).activity.approved, 0);
  assert.equal(
    report(grants, [], { kind: 'SLOT_CHANGE', status: 'COMPLETED' }).activity.approved,
    1,
  );
});

test('derives relief from persisted consent, batch snapshots and academic events without exposing private fields', () => {
  const recent = [
    grant('opaque1', {
      reliefRequest: 'request',
      approvalKey: 'common',
      status: 'COMPLETED',
      source: 'private-draft-identifier',
      student: 'protected-student',
      reason: 'confidential text',
      history: [event('COMPLETED', '2026-12-07T11:00Z', 'SUBMITTED')],
    }),
    grant('opaque2', { reliefRequest: 'request', approvalKey: 'common' }),
  ];
  const request = {
    _id: 'request',
    advisor: 'source',
    requestedPoints: 10,
    createdAt: date('2026-12-07T07:00Z'),
    history: [
      event('AWAITING_PERMISSION', '2026-12-07T07:00Z'),
      { ...event('AUTHORIZED', '2026-12-07T08:00Z'), workloadPoints: 12 },
      { ...event('DELEGATED', '2026-12-07T09:00Z', 'DELEGATION_APPROVED'), capacity: 20 },
    ],
  };
  const result = report(recent, [request]);
  const [row] = result.coverage;
  assert.equal(result.activity.bulk, 2);
  assert.equal(row.executed.points, 12);
  assert.equal(row.completed.points, 6);
  assert.deepEqual(row.impact, {
    before: 30,
    after: 18,
    percent: 40,
    reduction: 12,
    utilizationBefore: 150,
    utilizationAfter: 90,
    remaining: 0,
    overloadReduction: 10,
    multipleApprovals: false,
  });
  assert.equal(result.coverageSummary.resolved, 0);
  assert.equal(result.coverageSummary.meanAuthorizationHours, 1);
  assert.equal(result.coverageSummary.meanExecutionHours, 1);
  assert.doesNotMatch(
    JSON.stringify(result),
    /opaque[12]|private-draft|protected-student|confidential text/,
  );
});

test('keeps withdrawn outcomes separate from academic completions', () => {
  const rows = [
    grant('withdrawn', {
      status: 'COMPLETED',
      history: [event('COMPLETED', '2026-12-07T11:00Z', 'WITHDRAWN')],
    }),
  ];
  const { activity } = report(rows);
  assert.equal(activity.withdrawn, 1);
  assert.equal(activity.outcomes.WITHDRAWN, 1);
  assert.equal(activity.outcomes.COMPLETED, 0);
  assert.equal(activity.completionRate, 0);
});
