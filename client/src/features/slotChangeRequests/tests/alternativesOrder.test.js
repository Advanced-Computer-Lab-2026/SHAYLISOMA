import assert from 'node:assert/strict';
import test from 'node:test';
import { sortAlternatives } from '../alternativesOrder.js';

test('REQ-47 places timetable-conflicting slots at the end across paginated pages', () => {
  const input = [
    { _id: 'g2', groupNumber: 2, isTimetableValid: false, remainingCapacity: 25 },
    { _id: 'g3', groupNumber: 3, isTimetableValid: false, remainingCapacity: 25 },
    { _id: 'g4', groupNumber: 4, isTimetableValid: true, remainingCapacity: 25 },
    { _id: 'g5', groupNumber: 5, isTimetableValid: true, remainingCapacity: 0 },
    { _id: 'g6', groupNumber: 6, isTimetableValid: false, remainingCapacity: 10 },
    { _id: 'g7', groupNumber: 7, isTimetableValid: true, remainingCapacity: 12 },
    { _id: 'g8', groupNumber: 8, isTimetableValid: true, remainingCapacity: 4 },
    { _id: 'g9', groupNumber: 9, isTimetableValid: false, remainingCapacity: 8 },
    { _id: 'g10', groupNumber: 10, isTimetableValid: true, remainingCapacity: 5 },
    { _id: 'g11', groupNumber: 11, isTimetableValid: false, remainingCapacity: 3 },
    { _id: 'g12', groupNumber: 12, isTimetableValid: false, remainingCapacity: 1 },
  ];
  const snapshot = input.map((item) => item._id);
  const sorted = sortAlternatives(input);

  // Input array must not be mutated
  assert.deepEqual(
    input.map((item) => item._id),
    snapshot,
  );

  // All valid groups (including full valid groups) precede conflicting groups in ascending order
  assert.deepEqual(
    sorted.map((item) => item.groupNumber),
    [4, 5, 7, 8, 10, 2, 3, 6, 9, 11, 12],
  );

  // With pageSize 3, page 1 has only non-conflicting slots and later pages hold the conflicts
  const pageSize = 3;
  const page1 = sorted.slice(0, pageSize);
  const lastPage = sorted.slice(3 * pageSize);
  assert.equal(
    page1.every((item) => item.isTimetableValid),
    true,
  );
  assert.equal(
    lastPage.every((item) => !item.isTimetableValid),
    true,
  );
});
