import assert from 'node:assert/strict';
import test from 'node:test';
import { remainingSeats } from './scheduleTemplate.service.js';

test('REQ-30 a group has as many free seats as its fullest slot', () => {
  const slotsById = new Map([
    ['a', { remainingCapacity: 12 }],
    ['b', { remainingCapacity: 3 }],
    ['c', { remainingCapacity: 0 }],
  ]);
  assert.equal(remainingSeats(['a', 'b'], slotsById), 3);
  assert.equal(remainingSeats(['a', 'c'], slotsById), 0);
  // A missing slot can't take students; a group with no slots yet has no seat count.
  assert.equal(remainingSeats(['a', 'gone'], slotsById), 0);
  assert.equal(remainingSeats([], slotsById), null);
});
