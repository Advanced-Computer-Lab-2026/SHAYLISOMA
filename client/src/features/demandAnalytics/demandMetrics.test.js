import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMetric, metricBand, rankOfferings, teachingSlotTone } from './demandMetrics.js';

test('heatmap colors distinguish thresholds, measured zero and unavailable values', () => {
  for (const [value, band] of [
    [69.9, 'low'],
    [70, 'rising'],
    [90, 'tight'],
    [100, 'tight'],
    [101, 'over'],
    [null, 'unknown'],
  ]) {
    assert.equal(metricBand({ pressure: value }, 'pressure').value, band);
  }
  assert.equal(metricBand({ shortage: 0 }, 'shortage').value, 'low');
  assert.equal(metricBand({ shortage: 1 }, 'shortage').value, 'over');
  assert.equal(metricBand(undefined, 'occupancy').value, 'unknown');
  assert.equal(formatMetric(null, 'pressure'), '—');
  assert.equal(formatMetric(0, 'shortage'), '0');
  assert.equal(formatMetric(100, 'pressure'), '100%');
});

test('matrix sorts by the largest measured component, ahead of missing data', () => {
  const rows = [
    { _id: 'unknown', components: { lecture: { pressure: null } } },
    { _id: 'low', components: { lecture: { pressure: 50 } } },
    { _id: 'high', components: { lecture: { pressure: 50 }, lab: { pressure: 110 } } },
  ];
  assert.deepEqual(
    rankOfferings(rows, 'pressure').map(({ _id }) => _id),
    ['high', 'low', 'unknown'],
  );
  assert.equal(rows[0]._id, 'unknown');
});

test('scheduled utilization flags the highest group even with low overall occupancy', () => {
  const emptyGroups = [{ assignedCount: 0, capacity: 500 }];
  const dataEngineering = { assignedCount: 9, capacity: 10 };
  const softwareArchitecture = { assignedCount: 3, capacity: 2 };
  assert.equal(teachingSlotTone([...emptyGroups, dataEngineering]), 'orange');
  assert.equal(teachingSlotTone([...emptyGroups, softwareArchitecture]), 'red');
  assert.equal(teachingSlotTone([softwareArchitecture, dataEngineering]), 'red');
  assert.equal(teachingSlotTone([{ assignedCount: 7, capacity: 10 }]), 'orange');
  assert.equal(teachingSlotTone([{ assignedCount: 10, capacity: 10 }]), 'orange');
  assert.equal(teachingSlotTone([{ assignedCount: 6, capacity: 10 }]), 'green');
  assert.equal(teachingSlotTone([{ assignedCount: 0, capacity: 0 }]), 'green');
  assert.equal(teachingSlotTone([]), 'gray');
});
