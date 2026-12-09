import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advisorComparisonPage,
  changeAdvisorSearch,
  normalizeAdvisorSearch,
} from '../components/advisorComparisonSearch.js';
import {
  coverageImpactDisplay,
  coverageUtilizationScale,
  coverageUtilizationTone,
} from '../components/coverageImpactPresentation.js';

const advisors = [
  ...Array.from({ length: 13 }, (_, index) => ({
    _id: 'fixture-' + index,
    fullName: 'Other ' + index,
  })),
  { _id: 'advisor-karim', fullName: 'Karim Hassan', weightedWorkload: 23 },
  { _id: 'advisor-mona', fullName: 'Mona Hassan', weightedWorkload: 30 },
];
const queryPage = (view) =>
  advisorComparisonPage(advisors, {
    ...view,
    query: normalizeAdvisorSearch(view.search),
  });

test('searches all advisor pages, preserves stable IDs and resets pagination without losing sort', () => {
  const initial = { search: '', page: 2, sort: 'weightedWorkload' };
  const karim = changeAdvisorSearch(initial, '  kARi  ');
  assert.equal(karim.page, 1);
  assert.equal(karim.sort, initial.sort);
  assert.equal(queryPage(karim).total, 1);
  assert.strictEqual(queryPage(karim).rows[0], advisors[13]);
  const hassan = changeAdvisorSearch(karim, 'Hassan');
  assert.deepEqual(
    queryPage(hassan).rows.map((row) => row._id),
    ['advisor-karim', 'advisor-mona'],
  );
  assert.equal(queryPage(changeAdvisorSearch(hassan, 'missing name')).total, 0);
  const clear = changeAdvisorSearch({ ...hassan, page: 2 }, '');
  assert.equal(queryPage(clear).page, 1);
  assert.equal(queryPage(clear).total, 15);
});

const request = {
  status: 'DELEGATED',
  impact: {
    before: 30,
    after: 18,
    utilizationBefore: 150,
    utilizationAfter: 90,
    overloadReduction: 10,
    remaining: 0,
  },
  completed: { points: 6, missingPoints: 0 },
  executed: { points: 12, missingPoints: 0 },
};
test('presents linked completion separately from overload elimination on a shared scale', () => {
  const result = coverageImpactDisplay(request);
  assert.deepEqual(result.completedOfExecuted, [6, 12]);
  assert.equal(result.overloadEliminated, true);
  assert.equal(request.status, 'DELEGATED');
  assert.equal(coverageUtilizationScale([request, { impact: { utilizationBefore: 170 } }]), 170);
  assert.equal(coverageUtilizationTone(150), 'error');
  assert.equal(coverageUtilizationTone(105, 150), 'error');
  assert.equal(coverageUtilizationTone(90, 150), 'success');
});

test('keeps missing snapshots and weights distinct from recorded zero', () => {
  const result = coverageImpactDisplay({
    ...request,
    impact: null,
    completed: { points: null, missingPoints: 1 },
  });
  assert.deepEqual(result, {
    hasSnapshot: false,
    completedOfExecuted: null,
    overloadEliminated: false,
  });
  assert.deepEqual(
    coverageImpactDisplay({
      ...request,
      completed: { points: 0, missingPoints: 0 },
    }).completedOfExecuted,
    [0, 12],
  );
  assert.equal(coverageUtilizationScale([{ impact: null }]), 120);
});
