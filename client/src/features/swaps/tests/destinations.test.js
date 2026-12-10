import assert from 'node:assert/strict';
import test from 'node:test';
import {
  destinationTitle,
  groupTitle,
  toggleDestination,
  toggleDestinationPreview,
} from '../swapGroups.js';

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

test('REQ-35 focuses newly selected tutorials and falls back to the latest remaining selection', () => {
  const toggle = (state, id) => toggleDestinationPreview(state, id, 'default');
  const empty = { selectedIds: [], compareId: null };
  const one = toggle(empty, 'a');
  assert.deepEqual(one, { selectedIds: ['a'], compareId: 'a' });
  const two = toggle(one, 'b');
  assert.deepEqual(two, { selectedIds: ['a', 'b'], compareId: 'b' });
  const three = toggle(two, 'c');
  assert.deepEqual(toggle(three, 'c'), two);
  assert.deepEqual(toggle(two, 'b'), one);
  assert.deepEqual(toggle(one, 'a'), empty);
});

test('REQ-35 retains an unrelated comparison while deselecting a tutorial', () => {
  const previewingOlderSelection = { selectedIds: ['a', 'b', 'c'], compareId: 'a' };
  assert.deepEqual(toggleDestinationPreview(previewingOlderSelection, 'c', 'default'), {
    selectedIds: ['a', 'b'],
    compareId: 'a',
  });
  const previewingUnselected = { selectedIds: ['a', 'b'], compareId: 'c' };
  const one = toggleDestinationPreview(previewingUnselected, 'a', 'default');
  assert.deepEqual(one, { selectedIds: ['b'], compareId: 'c' });
  assert.deepEqual(toggleDestinationPreview(one, 'b', 'default'), {
    selectedIds: [],
    compareId: null,
  });
});
