import assert from 'node:assert/strict';
import test from 'node:test';
import { schedulingPreferenceBody } from './schedulingPreference.validators.js';

const parse = (items) => schedulingPreferenceBody.safeParse({ items });
const issueAt = (result, path) =>
  result.error.issues.find((issue) => issue.path.join('.') === path)?.message;

test('REQ-57 accepts every preference kind with a priority from 1 to 100', () => {
  const result = parse([
    { kind: 'PREFERRED_DAY', value: 'SUN', priority: 1 },
    { kind: 'AVOIDED_TIME', value: '14:00-16:00', priority: 2 },
    { kind: 'PREFERRED_GROUP', value: '3', priority: 100 },
  ]);
  assert.equal(result.success, true);
});

test('REQ-57 priority must be a whole number from 1 to 100, reported on that row', () => {
  for (const priority of [0, 101, 150, 1.5, '']) {
    const result = parse([
      { kind: 'PREFERRED_DAY', value: 'SUN', priority: 1 },
      { kind: 'DAY_OFF', value: 'WED', priority },
    ]);
    assert.equal(result.success, false, `priority ${priority}`);
    assert.equal(issueAt(result, 'items.1.priority'), 'Priority must be a whole number from 1 to 100');
  }
});

test('REQ-57 a preferred group must be a whole number of 1 or more', () => {
  for (const value of ['0', '00', '-1', 'abc', '1.5', '']) {
    const result = parse([{ kind: 'PREFERRED_GROUP', value, priority: 1 }]);
    assert.equal(result.success, false, `group ${value}`);
    assert.equal(issueAt(result, 'items.0.value'), 'Group number must be a whole number of 1 or more');
  }
  assert.equal(parse([{ kind: 'PREFERRED_GROUP', value: '12', priority: 1 }]).success, true);
});

test('REQ-57 bad time ranges and days are reported on the value field', () => {
  assert.equal(
    issueAt(parse([{ kind: 'PREFERRED_TIME', value: '11:00-08:00', priority: 1 }]), 'items.0.value'),
    'End time must be later than start time',
  );
  assert.equal(
    issueAt(parse([{ kind: 'AVOIDED_DAY', value: 'FRI', priority: 1 }]), 'items.0.value'),
    'Choose a day',
  );
});

test('REQ-57 priorities must be unique', () => {
  const result = parse([
    { kind: 'PREFERRED_DAY', value: 'SUN', priority: 2 },
    { kind: 'DAY_OFF', value: 'WED', priority: 2 },
  ]);
  assert.equal(result.success, false);
  assert.equal(issueAt(result, 'items'), 'Each preference must have a unique priority');
});
