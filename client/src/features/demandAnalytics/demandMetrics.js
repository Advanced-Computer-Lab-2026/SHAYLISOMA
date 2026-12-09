export const modes = [
  { value: 'occupancy', label: 'Seat occupancy' },
  { value: 'pressure', label: 'Demand pressure' },
  { value: 'shortage', label: 'Seat shortage' },
];

export const bands = [
  { value: 'low', label: 'Below 70%', tone: 'green' },
  { value: 'rising', label: '70% to below 90%', tone: 'orange', soft: true },
  { value: 'tight', label: '90% to 100%', tone: 'orange' },
  { value: 'over', label: 'Above 100%', tone: 'red' },
  { value: 'unknown', label: 'Unavailable', tone: 'gray' },
];

const whole = new Intl.NumberFormat();
const ratio = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });

export function formatMetric(value, metric) {
  if (!Number.isFinite(value)) return '—';
  return metric === 'occupancy' || metric === 'pressure'
    ? ratio.format(value / 100)
    : whole.format(value);
}

export function metricBand(cell, metric) {
  const value = cell?.[metric];
  if (!Number.isFinite(value)) return bands[4];
  if (metric === 'shortage') return value > 0 ? bands[3] : bands[0];
  if (value > 100) return bands[3];
  if (value >= 90) return bands[2];
  if (value >= 70) return bands[1];
  return bands[0];
}

export function teachingSlotTone(groups) {
  let tone = groups.length ? 'green' : 'gray';
  for (const { assignedCount = 0, capacity } of groups) {
    if (assignedCount > capacity) return 'red';
    if (
      capacity > 0 &&
      metricBand({ occupancy: (assignedCount / capacity) * 100 }, 'occupancy').tone === 'orange'
    ) {
      tone = 'orange';
    }
  }
  return tone;
}

export function rankOfferings(rows, mode) {
  const scored = rows.map((row) => ({
    row,
    score: Math.max(-1, ...Object.values(row.components).map((cell) => cell[mode] ?? -1)),
  }));
  return scored.sort((a, b) => b.score - a.score).map(({ row }) => row);
}

export function matchesCourse(course, query) {
  return !query || `${course.code} ${course.name}`.toLowerCase().includes(query);
}
