import assert from 'node:assert/strict';
import test from 'node:test';
import { formatUnmetDemand } from './formatUnmetDemand.js';

test('EF-10 displays a recorded zero separately from unknown and loading states', () => {
  assert.equal(formatUnmetDemand({ uniqueStudents: 2 }, false), '2');
  assert.equal(formatUnmetDemand({ uniqueStudents: 0 }, false), '0');
  assert.equal(formatUnmetDemand({ uniqueStudents: null }, false), 'Unavailable');
  assert.equal(formatUnmetDemand(undefined, false), 'Unavailable');
  assert.equal(formatUnmetDemand(undefined, true), 'Loading…');
});
