import assert from 'node:assert/strict';
import test from 'node:test';
import { recommendGroupChanges } from './groupRecommendations.js';
import { DEFAULT_GROUP_THRESHOLDS } from './groupUtilization.js';

function group(id, type, assignedCount, capacity) {
  return {
    _id: id,
    type,
    assignedCount,
    capacity,
    occupancyPercentage: capacity ? (assignedCount / capacity) * 100 : null,
  };
}

function recommend(groups, uniqueStudents) {
  return recommendGroupChanges(
    { groups, recordedDemand: { uniqueStudents } },
    DEFAULT_GROUP_THRESHOLDS,
  );
}

test('EF-14 calculates additional seats by session type without mixing capacity', () => {
  assert.deepEqual(recommend([group('a', 'LECTURE', 23, 25), group('b', 'LAB', 5, 25)], 5), [
    { type: 'LECTURE', shortfall: 3, kind: 'expand' },
  ]);
});

test('EF-14 consolidates a lightly used group only when demand and receiver capacity fit', () => {
  const source = group('a', 'LAB', 2, 10);
  const target = group('b', 'LAB', 12, 20);
  assert.deepEqual(recommend([source, target], 6), [
    { type: 'LAB', source, target, kind: 'consolidate' },
  ]);
  assert.deepEqual(recommend([source, target], 7), []);
  assert.deepEqual(recommend([source, group('b', 'LAB', 15, 20)], 0), []);
});

test('EF-14 suppresses recommendations when demand or group capacity is unavailable', () => {
  assert.deepEqual(recommend([group('a', 'LAB', 25, 25)], undefined), []);
  assert.deepEqual(recommend([group('a', 'LAB', 0, 0)], 5), []);
});
