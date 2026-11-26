import assert from 'node:assert/strict';
import test from 'node:test';
import {
  adjustRequestedHours,
  extraHoursLimit,
  isOnProbation,
  requestSummary,
} from '../requestForm.js';

const first = { _id: 'a', creditHours: 3, pricePerHour: 1000, type: 'CORE' };
const second = { _id: 'b', creditHours: 3, pricePerHour: 800, type: 'HUMA' };
const courses = [first, second];
const draft = { items: [] };

test('REQ-83 the cap follows the allowance and graduation declaration', () => {
  assert.equal(extraHoursLimit(28, false), 3);
  assert.equal(extraHoursLimit(28, true), 6);
  assert.equal(extraHoursLimit(32, false), 2);
  assert.equal(extraHoursLimit(34, true), 0);
  assert.equal(extraHoursLimit(null, false), 0);
});

test('REQ-83 academic standing or GPA can block progression', () => {
  assert.equal(isOnProbation({ academicStanding: 'GOOD_STANDING', gpa: 3.69 }), false);
  assert.equal(isOnProbation({ academicStanding: 'GOOD_STANDING', gpa: 3.7 }), true);
  assert.equal(isOnProbation({ academicStanding: 'PROBATION', gpa: 3 }), true);
});

test('REQ-83 preserves fractional input and uses rates and line rounding', () => {
  const summary = requestSummary(courses, { a: '0.333333', b: '1.5' }, 28, 3, draft);
  assert.deepEqual(
    summary.lines.map(({ hours, subtotal }) => [hours, subtotal]),
    [
      [0.333333, 333.33],
      [1.5, 1200],
    ],
  );
  assert.equal(summary.total, 1533.33);
  assert.equal(summary.allowanceAfter, 28 + summary.requestedHours);
  assert.equal(summary.limitError, '');
});

test('REQ-83 validates quantity, total, unique draft load and bachelor companions', () => {
  assert.ok(requestSummary(courses, { a: '-0.5' }, 28, 3, draft).fieldErrors.a);
  assert.ok(requestSummary(courses, { a: '3.5' }, 28, 6, draft).fieldErrors.a);
  assert.ok(requestSummary(courses, { a: '3', b: '1' }, 28, 3, draft).limitError);
  assert.equal(requestSummary(courses, { a: '3', b: '3' }, 28, 6, draft).limitError, '');
  const saved = { items: [{ course: first }] };
  assert.equal(requestSummary(courses, { a: '0.5' }, 3, 3, saved).limitError, '');
  assert.match(requestSummary(courses, { b: '0.5' }, 3, 3, saved).limitError, /require 6 hours/);
  assert.match(
    requestSummary(courses, { a: '1' }, 28, 3, {
      bachelorProject: {},
      items: [{ course: { ...first, _id: 'x' } }, { course: { ...first, _id: 'y' } }],
    }).limitError,
    /bachelor project/,
  );
});

test('REQ-83 stepper caps at remaining and course limits without forcing integer inputs', () => {
  assert.equal(adjustRequestedHours('0.75', 1, 3, 0.25), 1);
  assert.equal(adjustRequestedHours('2.75', 1, 3, 4), 3);
  assert.equal(adjustRequestedHours('1.25', -1, 3, 0), 0.25);
  assert.equal(adjustRequestedHours('0.5', -1, 3, 0), 0);
});
