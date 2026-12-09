import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rankAllocationCandidates } from './advisorAllocationRanking.js';
import { optimizeAdvisorWorkload } from './advisorWorkloadOptimization.service.js';

const now = new Date('2026-12-06T12:00:00.000Z');
const due = '2026-12-07T21:59:00.000Z';
const late = '2026-12-05T21:59:00.000Z';
const later = '2026-12-22T21:59:00.000Z';
const advisor = (_id, weightedWorkload, effectiveCapacity, overrides = {}) => ({
  _id,
  fullName: _id,
  weightedWorkload,
  effectiveCapacity,
  eligible: true,
  exclusions: [],
  specializations: [],
  ...overrides,
});
const slot = (_id, ownerId, extras = {}) => ({
  _id,
  ownerId,
  assignedAdvisorId: ownerId,
  label: 'Slot case ' + _id,
  kind: 'SLOT_CHANGE',
  points: 2,
  deadline: later,
  waitingSince: '2026-12-05T12:00:00.000Z',
  expected: { requestId: 'request-' + _id, requestStatus: 'PENDING', scheduleVersion: 3 },
  ...extras,
});
function fixture() {
  const privateDraft = {
    _id: 'private',
    kind: 'GRADUATION_DRAFT',
    label: 'Private student',
    ownerId: 'a',
    points: 6,
  };
  return {
    term: { _id: 'term' },
    department: { weightedWorkload: 16 },
    advisors: [
      advisor('a', 12, 7),
      advisor('b', 4, 2),
      advisor('c', 0, 4, { specializations: ['SLOT_CHANGE'] }),
      advisor('d', 0, 4),
      advisor('e', 0, 40, { eligible: false, exclusions: ['Scheduled leave'] }),
    ],
    configurations: new Map([['c', { revision: 2 }]]),
    cases: [
      slot('old', 'a', { waitingSince: '2026-11-26T12:00:00.000Z' }),
      slot('urgent-b', 'b', { deadline: due, waitingSince: '2026-12-04T12:00:00.000Z' }),
      slot('urgent-a', 'a', { deadline: due }),
      slot('a-regular', 'a'),
      slot('b-regular', 'b'),
      privateDraft,
    ],
  };
}

test('balances utilization against specialization and continuity while enforcing capacity', () => {
  const entry = slot('subject', 'source', { assignedAdvisorId: 'known' });
  const candidates = [
    advisor('known', 6, 20),
    advisor('new', 4, 20),
    advisor('specialist', 5, 20, { specializations: ['SLOT_CHANGE'] }),
    advisor('over', 20, 20),
    advisor('leave', 0, 50, { eligible: false, exclusions: ['Leave'] }),
  ];
  const loads = new Map(candidates.map((candidate) => [candidate._id, candidate.weightedWorkload]));
  assert.equal(rankAllocationCandidates(candidates, entry, loads)[0]._id, 'known');
  loads.set('known', 18);
  const ranked = rankAllocationCandidates(candidates, entry, loads);
  assert.equal(ranked[0]._id, 'specialist');
  assert.ok(ranked.find((row) => row._id === 'over').exclusions.length);
  assert.ok(ranked.find((row) => row._id === 'leave').exclusions.length);
});

test('optimizes several overloaded advisors with cumulative capacity, priority, and no duplicate cases', () => {
  const input = fixture();
  input.cases.push(input.cases[0]);
  const original = structuredClone(input);
  const result = optimizeAdvisorWorkload(input, now);
  assert.equal(result.summary.overloadedAdvisors, 2);
  assert.equal(result.summary.urgentCases, 2);
  assert.equal(result.summary.highPriorityCases, 1);
  assert.equal(result.summary.remainingOverload, 0);
  assert.equal(result.summary.insufficientCapacityPoints, 0);
  assert.deepEqual(
    result.recommendations.map((entry) => entry.caseId),
    ['urgent-b', 'urgent-a', 'old', 'a-regular'],
  );
  const movesToC = result.recommendations.filter((entry) => entry.proposedAdvisor._id === 'c');
  assert.equal(movesToC.length, 2);
  assert.deepEqual(
    movesToC.map(({ recipientBefore, recipientAfter }) => [recipientBefore, recipientAfter]),
    [
      [0, 2],
      [2, 4],
    ],
  );
  assert.equal(movesToC[0].expected.recipientConfigurationRevision, 2);
  assert.equal(movesToC[0].expected.scheduleVersion, 3);
  assert.ok(result.recommendations.every((entry) => entry.proposedAdvisor._id !== 'e'));
  assert.equal(
    result.advisorChanges.reduce((sum, row) => sum + row.after, 0),
    16,
  );
  assert.equal(JSON.stringify(result).includes('Private student'), false);
  assert.deepEqual(input, original);
  assert.deepEqual(
    optimizeAdvisorWorkload(
      { ...input, cases: [...input.cases].reverse(), advisors: [...input.advisors].reverse() },
      now,
    ),
    result,
  );
});

test('reports expired, restricted, insufficient capacity and no eligible recipient separately', () => {
  const input = fixture();
  input.advisors = input.advisors.filter((advisor) => ['a', 'b', 'e'].includes(advisor._id));
  input.cases[0] = { ...input.cases[0], deadline: late };
  input.blockedCases = [
    { kind: 'SCHEDULE_PREPARATION', reason: 'The advising deadline closed schedule preparation.' },
  ];
  const result = optimizeAdvisorWorkload(input, now);
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.summary.blockedCases, 1);
  assert.equal(result.summary.insufficientCapacityPoints, 7);
  assert.equal(result.summary.remainingOverload, 7);
  assert.match(result.unresolved[0].reason, /remaining capacity/);
  assert.match(result.blocked[0].reason, /closed schedule preparation/);
  assert.deepEqual(
    result.restricted.map(({ kind, count }) => [kind, count]),
    [['GRADUATION_DRAFT', 1]],
  );
  const unavailable = optimizeAdvisorWorkload(
    {
      ...input,
      advisors: input.advisors.filter((row) => row._id !== 'b'),
      cases: [slot('a-only', 'a'), input.cases.find((entry) => entry.kind === 'GRADUATION_DRAFT')],
    },
    now,
  );
  assert.match(unavailable.unresolved[0].reason, /No other active/);
  assert.equal(JSON.stringify(unavailable).includes('Private student'), false);
});

test('diagnoses residual imbalance even when total eligible capacity is adequate', () => {
  const input = fixture();
  const result = optimizeAdvisorWorkload(
    {
      ...input,
      cases: [
        ...input.cases.filter((entry) => entry.kind !== 'SLOT_CHANGE'),
        ...input.cases
          .filter((entry) => entry.kind === 'SLOT_CHANGE')
          .map((entry) => ({ ...entry, activeDelegationId: 'in-flight' })),
      ],
    },
    now,
  );
  assert.equal(result.summary.insufficientCapacityPoints, 0);
  assert.ok(result.summary.remainingOverload > 0);
  assert.equal(result.recommendations.length, 0);
  assert.equal(result.summary.blockedCases, 0);
  assert.ok(result.unresolved.length > 0);
});

test('separates nominal spare capacity from admission to a case without leaking draft details', () => {
  const input = fixture();
  input.advisors = [
    advisor('source', 15, 1),
    advisor('receiving', 0, 20, { evaluationScope: 'numbered' }),
    advisor('ordinary', 0, 1),
  ];
  input.cases = [
    slot('existing-slot', 'source'),
    {
      ...slot('internal-id', 'source'),
      kind: 'GRADUATION_DRAFT',
      label: 'Confidential student',
      points: 6,
    },
    { ...slot('schedule', 'source'), kind: 'SCHEDULE_PREPARATION', points: 3 },
    {
      ...slot('exam', 'source'),
      kind: 'GRADUATION_DRAFT',
      hasExitExam: true,
      label: 'Private exception',
    },
    slot('already-covered', 'source', { activeDelegationId: 'grant' }),
  ];
  const preview = optimizeAdvisorWorkload(input, now);
  assert.equal(preview.summary.availableCapacity, 21);
  assert.equal(preview.diagnostics.caseEligibleCapacity, 0);
  assert.equal(preview.recommendations.length, 0);
  const [source] = preview.diagnostics.sources;
  assert.equal(source.transferable, 1);
  assert.equal(source.withRecipient, 0);
  assert.deepEqual(source.restrictions, {
    AUTHOR_PERMISSION: 1,
    SCHEDULE_ACCESS: 1,
    EXIT_EXAM: 1,
    ACTIVE_COVERAGE: 1,
  });
  assert.match(
    preview.unresolved.find((row) => row.caseId === 'existing-slot').reason,
    /remaining capacity/,
  );
  assert.equal(JSON.stringify(preview.diagnostics).includes('Confidential student'), false);
  assert.equal(JSON.stringify(preview.diagnostics).includes('internal-id'), false);

  const isolated = optimizeAdvisorWorkload({ ...input, advisors: input.advisors.slice(0, 2) }, now);
  assert.match(
    isolated.unresolved.find((row) => row.caseId === 'existing-slot').reason,
    /Evaluation-account/,
  );
});

test('counts each named, compatible recipient once across multiple authorized drafts', () => {
  const input = {
    term: { _id: 'term' },
    department: { weightedWorkload: 12 },
    advisors: [
      advisor('source', 12, 1),
      advisor('named', 0, 12, { evaluationScope: 'numbered' }),
      advisor('other', 0, 40),
    ],
    cases: ['first', 'second'].map((_id) => ({
      kind: 'GRADUATION_DRAFT',
      _id,
      ownerId: 'source',
      label: 'Private graduation draft',
      points: 6,
      studentEvaluationScope: 'numbered',
      draftVersion: 1,
      consent: { recipientId: 'named', revision: 1 },
    })),
  };
  const result = optimizeAdvisorWorkload(input, now);
  assert.equal(result.summary.availableCapacity, 52);
  assert.equal(result.diagnostics.caseEligibleCapacity, 12);
  assert.equal(result.diagnostics.sources[0].withRecipient, 2);
  assert.equal(result.recommendations.length, 2);
  assert.ok(result.recommendations.every((row) => row.proposedAdvisor._id === 'named'));
});
