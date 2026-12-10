import assert from 'node:assert/strict';
import test from 'node:test';
import { destinationTitle, groupTitle, toggleDestination } from '../swapGroups.js';

const first = { _id: 'a', groupNumber: 2, tutorialNumber: 1, major: 'CS', semester: 5 };
const second = { ...first, _id: 'b', tutorialNumber: 2 };

test('REQ-35 selects two tutorials in one group and removes each independently', () => {
  const one = toggleDestination([], first._id);
  const both = toggleDestination(one, second._id);
  assert.deepEqual(one, ['a']);
  assert.deepEqual(both, ['a', 'b']);
  assert.deepEqual(toggleDestination(both, first._id), ['b']);
  assert.deepEqual(toggleDestination(toggleDestination(both, second._id), first._id), []);
});

test('REQ-35 names each tutorial, including repeated numbers across cohorts', () => {
  const otherMajor = { ...first, _id: 'c', major: 'DMET' };
  const options = [first, second, otherMajor];
  assert.equal(destinationTitle(first, options), 'Group 2 · Tutorial 1 (CS · semester 5)');
  assert.equal(destinationTitle(second, options), 'Group 2 · Tutorial 2');
  assert.equal(destinationTitle(otherMajor, options), 'Group 2 · Tutorial 1 (DMET · semester 5)');
  assert.equal(groupTitle({ groupNumber: 2, tutorialNumber: null }), 'Group 2');
});
