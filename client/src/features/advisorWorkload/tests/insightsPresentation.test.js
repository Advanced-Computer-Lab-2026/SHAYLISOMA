import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityBuckets,
  completionTime,
  utilizationDisplay,
  formatElapsed,
  outcomeSlices,
} from '../components/insightsPresentation.js';

test('donut calculates accurate shares and handles empty cohorts', () => {
  assert.equal(outcomeSlices({}).total, 0);
  assert.ok(outcomeSlices({}).slices.every((row) => row.percent === 0));
  const { total, slices } = outcomeSlices({ COMPLETED: 1, ACTIVE: 5, REVOKED: 4 });
  assert.equal(total, 10);
  assert.deepEqual(
    slices.filter((row) => row.count).map(({ percent, offset }) => [percent, offset]),
    [
      [10, 0],
      [50, 10],
      [40, 60],
    ],
  );
});

test('trends aggregate recorded days without inventing activity', () => {
  const period = { from: '2026-11-01', to: '2026-12-07' };
  const first = { day: '2026-12-01', approved: 2, completed: 0 };
  assert.deepEqual(activityBuckets([], period).rows, []);
  assert.deepEqual(activityBuckets([first], period), { weekly: false, rows: [first] });
  assert.deepEqual(
    activityBuckets([first, { day: '2026-12-03', approved: 0, completed: 1 }], period),
    { weekly: false, rows: [first, { day: '2026-12-03', approved: 0, completed: 1 }] },
  );
  const dense = Array.from({ length: 8 }, (_, index) => ({
    day: '2026-12-0' + (index + 1),
    approved: 2,
    completed: 1,
  }));
  assert.equal(activityBuckets(dense, period).weekly, true);
  assert.equal(
    activityBuckets(dense, period).rows.reduce((sum, row) => sum + row.approved, 0),
    16,
  );
});

test('completion time presents minutes, hours, days, and missing data', () => {
  assert.equal(formatElapsed(0.442), '27 min');
  assert.equal(formatElapsed(1.5), '1.5 hr');
  assert.equal(formatElapsed(48), '2 days');
  assert.equal(formatElapsed(null), 'Unavailable');
});

test('distinguishes recorded zero, missing values and ineligibility', () => {
  assert.equal(completionTime(null, 0).note, 'No completed delegations in this period.');
  assert.equal(completionTime(null, 2).value, 'Not recorded');
  assert.equal(completionTime(0.442, 2).value, '27 min');
  assert.equal(utilizationDisplay({ utilization: 0, capacity: 20 }).value, '0%');
  assert.match(utilizationDisplay({ utilization: null, capacity: 20 }).note, /not eligible/);
  assert.match(
    utilizationDisplay({ utilization: null, capacity: 0 }, { canConfigure: true, isOnLeave: true })
      .note,
    /On leave/,
  );
  assert.match(
    utilizationDisplay({ utilization: null, capacity: 0 }).note,
    /zero effective capacity/,
  );
});
