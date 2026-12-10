import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateComponentMetrics } from './demandAnalytics.service.js';
import {
  canConsolidate,
  demandCsv,
  filterReport,
  recommendationsForComponent,
  simulateCapacityChange,
} from './demandDecisions.service.js';

const meeting = { day: 'MON', startTime: '08:15', endTime: '09:45' };
const source = Object.freeze({
  _id: 'a',
  groupNumber: 1,
  capacity: 10,
  assignedCount: 2,
  meetings: [meeting],
});
const target = Object.freeze({
  _id: 'b',
  groupNumber: 2,
  capacity: 20,
  assignedCount: 7,
  meetings: [meeting],
});
const groups = Object.freeze([source, target]);
const links = new Set();
const recommendations = (unmet, options = links) =>
  recommendationsForComponent(
    { metrics: calculateComponentMetrics(groups, unmet) },
    groups,
    options,
  );

test('recommendations prioritize verified shortage and review low groups without assuming consolidation', () => {
  assert.equal(recommendations(25)[0].priority, 'High');
  assert.equal(recommendations(25)[0].additionalSeats, 4);
  assert.equal(recommendations(19)[0].kind, 'pressure');
  assert.equal(recommendations(4)[0].kind, 'consolidate');
  assert.equal(recommendations(4)[0].priority, 'Low');
  assert.equal(recommendations(4)[0].mergeStatus, 'Feasible');
  assert.equal(recommendations(12)[0].priority, 'Medium');
  assert.equal(recommendations(21)[0].priority, 'Medium');
  assert.equal(recommendations(22)[0].priority, 'High');
  assert.equal(recommendations(null)[0].priority, 'Unavailable');
  assert.equal(recommendations(4, new Set(['a', 'b']))[0].mergeStatus, 'Blocked');
  assert.equal(recommendations(null)[0].kind, 'review');
  assert.equal(recommendations(4, new Set(['a', 'b']))[0].kind, 'review');
});

test('near-empty tutorials can carry a Low priority and a valid merge', () => {
  const tutorials = [
    { ...source, capacity: 30, assignedCount: 1 },
    { ...target, capacity: 30, assignedCount: 0, meetings: [] },
  ];
  const metrics = calculateComponentMetrics(tutorials, 0);
  const [item] = recommendationsForComponent({ metrics }, tutorials, links);
  assert.equal(item.priority, 'Low');
  assert.equal(item.mergeStatus, 'Feasible');
  assert.equal(item.source, 'b');
  assert.equal(item.seatsAfterDemand, 29);
  const result = simulateCapacityChange(tutorials, 0, {
    operation: 'consolidate',
    group: item.source,
    target: item.target,
  });
  assert.equal(result.projected.capacity, 30);
  assert.equal(result.projected.assigned, 1);
});

test('consolidation uses demand from all cohorts when assessing spare seats', () => {
  const [item] = recommendationsForComponent(
    { metrics: calculateComponentMetrics(groups, 4), consolidationDemand: 12 },
    groups,
    links,
  );
  assert.equal(item.mergeStatus, 'Blocked');
  assert.equal(item.kind, 'review');
});

test('overbooked capacity reviews use the demand pressure band', () => {
  const overbooked = [{ ...source, capacity: 24, assignedCount: 27 }];
  for (const [unmet, priority] of [
    [0, 'High'],
    [null, 'Unavailable'],
  ]) {
    const metrics = calculateComponentMetrics(overbooked, unmet);
    const [item] = recommendationsForComponent({ metrics }, overbooked, links);
    assert.equal(item.kind, 'overbooked');
    assert.equal(item.priority, priority);
  }
});

test('a Medium component with a blocked merge remains visible when every group is at least 70% occupied', () => {
  const tutorials = [
    { ...source, capacity: 20, assignedCount: 14 },
    { ...target, capacity: 30, assignedCount: 25 },
  ];
  const metrics = calculateComponentMetrics(tutorials, 0);
  const [item] = recommendationsForComponent({ metrics }, tutorials, links);
  assert.equal(item.priority, 'Medium');
  assert.equal(item.mergeStatus, 'Blocked');
  assert.equal(item.kind, 'review');
});

test('consolidation rejects timetable mismatches, reserved seats, missing demand, and dependent templates', () => {
  assert.equal(canConsolidate(groups, source, target, 4, links), true);
  assert.equal(canConsolidate(groups, source, target, 12, links), false);
  assert.equal(canConsolidate(groups, source, target, null, links), false);
  assert.equal(canConsolidate(groups, source, target, 4, new Set(['a'])), false);
  assert.equal(
    canConsolidate(groups, source, { ...target, meetings: [{ ...meeting, day: 'WED' }] }, 4, links),
    false,
  );
});

test('all preview operations are read-only and preserve reservations and demand', () => {
  for (const [scenario, capacity] of [
    [{ operation: 'increase', group: 'a', capacity: 14 }, 34],
    [{ operation: 'add', capacity: 8 }, 38],
    [{ operation: 'reduce', group: 'a', capacity: 6 }, 26],
    [{ operation: 'consolidate', group: 'a', target: 'b' }, 20],
  ]) {
    const { current, projected } = simulateCapacityChange(groups, 4, scenario);
    assert.equal(current.capacity, 30);
    assert.equal(projected.capacity, capacity);
    assert.equal(projected.assigned, 9);
    assert.equal(projected.unmet, 4);
    assert.equal(projected.available, capacity - 9);
    assert.equal(projected.occupancy, (9 / capacity) * 100);
    assert.equal(projected.pressure, (13 / capacity) * 100);
    assert.equal(projected.shortage, 0);
  }
  assert.throws(
    () => simulateCapacityChange(groups, 4, { operation: 'reduce', group: 'a', capacity: 1 }),
    /reservation/,
  );
  assert.throws(
    () => simulateCapacityChange(groups, 4, { operation: 'increase', group: 'a', capacity: 9 }),
    /direction/,
  );
  assert.equal(
    simulateCapacityChange(groups, null, { operation: 'add', capacity: 1 }).projected.pressure,
    null,
  );
  assert.equal(source.capacity, 10);
  assert.equal(target.assignedCount, 7);
});

test('report and CSV share search and sort, preserve missing values, and escape spreadsheet formulas', () => {
  const row = (code, name, unmet) => ({
    course: { code, name },
    component: 'LAB',
    metrics: calculateComponentMetrics(groups, unmet),
    recommendations: [{ action: 'Review, then compare' }],
  });
  const rows = [
    row('CSEN 502', ' =HYPERLINK("evil")', null),
    row('CSEN 501', 'Course', 40),
    row('DMET 100', 'Other', 1),
  ];
  const filtered = filterReport(rows, { search: 'csen', sort: 'shortage', direction: 'desc' });
  assert.deepEqual(
    filtered.map(({ course }) => course.code),
    ['CSEN 501', 'CSEN 502'],
  );
  const csv = demandCsv(filtered);
  assert.equal(csv.includes('DMET 100'), false);
  assert.match(csv, /"CSEN 501".*"40".*"19"/);
  assert.match(csv, /"CSEN 502","' =HYPERLINK\(""evil""\)"/);
  assert.match(csv, /"Review, then compare"/);
});
