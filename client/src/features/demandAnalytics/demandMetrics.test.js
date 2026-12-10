import assert from 'node:assert/strict';
import test from 'node:test';
import { formatMetric, metricBand, rankOfferings, peakGroupOccupancy } from './demandMetrics.js';

test('heatmap colors distinguish thresholds, measured zero and unavailable values', () => {
  for (const [value, band] of [
    [69.9, 'Low'],
    [70, 'Medium'],
    [90, 'Medium'],
    [100, 'Medium'],
    [100.1, 'High'],
    [null, 'Unavailable'],
  ]) {
    assert.equal(metricBand({ pressure: value }, 'pressure').priority, band);
  }
  assert.equal(metricBand({ shortage: 0 }, 'shortage').label, 'No shortage');
  assert.equal(metricBand({ shortage: 1 }, 'shortage').label, 'Shortage');
  assert.equal(metricBand(undefined, 'occupancy').priority, 'Unavailable');
  assert.equal(formatMetric(null, 'pressure'), '—');
  assert.equal(formatMetric(0, 'shortage'), '0');
  assert.equal(formatMetric(100, 'pressure'), '100%');
  assert.equal(formatMetric(69.99, 'pressure'), '<70%');
  assert.equal(formatMetric(100.01, 'occupancy'), '>100%');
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
  const teachingSlotTone = (groups) =>
    metricBand({ occupancy: peakGroupOccupancy(groups) }, 'occupancy').tone;
  const emptyGroups = [{ assignedCount: 0, capacity: 500 }];
  const dataEngineering = { assignedCount: 9, capacity: 10 };
  const softwareArchitecture = { assignedCount: 3, capacity: 2 };
  assert.equal(teachingSlotTone([...emptyGroups, dataEngineering]), 'orange');
  assert.equal(teachingSlotTone([...emptyGroups, softwareArchitecture]), 'red');
  assert.equal(teachingSlotTone([softwareArchitecture, dataEngineering]), 'red');
  assert.equal(teachingSlotTone([{ assignedCount: 7, capacity: 10 }]), 'orange');
  assert.equal(teachingSlotTone([{ assignedCount: 10, capacity: 10 }]), 'orange');
  assert.equal(teachingSlotTone([{ assignedCount: 6, capacity: 10 }]), 'green');
  assert.equal(teachingSlotTone([{ assignedCount: 0, capacity: 0 }]), 'gray');
  assert.equal(teachingSlotTone([]), 'gray');
});
