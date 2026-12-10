import { CAPACITY_BANDS, capacityBand } from '../../../../shared/demandPressure.js';

export const modes = [
  { value: 'occupancy', label: 'Seat occupancy' },
  { value: 'pressure', label: 'Demand pressure' },
  { value: 'shortage', label: 'Seat shortage' },
];

export const bands = CAPACITY_BANDS;
export const shortageBands = [
  { ...bands[0], label: 'No shortage' },
  { ...bands[2], label: 'Shortage' },
  bands[3],
];

const whole = new Intl.NumberFormat();
const ratio = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });

export function formatMetric(value, metric) {
  if (!Number.isFinite(value)) return '—';
  if (metric !== 'occupancy' && metric !== 'pressure') return whole.format(value);
  const rounded = Math.round(value * 10) / 10;
  // Keep the displayed value in the same band when rounding crosses a boundary.
  if (value < 70 && rounded === 70) return '<70%';
  if (value > 100 && rounded === 100) return '>100%';
  return ratio.format(value / 100);
}

export function metricBand(cell, metric) {
  const value = cell?.[metric];
  if (metric === 'shortage' && Number.isFinite(value)) return shortageBands[Number(value > 0)];
  return capacityBand(value);
}

export function peakGroupOccupancy(groups) {
  const percentages = groups
    .filter(({ capacity }) => capacity > 0)
    .map(({ assignedCount = 0, capacity }) => (assignedCount / capacity) * 100);
  return percentages.length ? Math.max(...percentages) : null;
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
