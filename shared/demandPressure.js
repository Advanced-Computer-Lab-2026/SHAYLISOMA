export const CAPACITY_BANDS = [
  { label: 'Below 70%', priority: 'Low', tone: 'green' },
  { label: '70% to 100%', priority: 'Medium', tone: 'orange' },
  { label: 'Above 100%', priority: 'High', tone: 'red' },
  { label: 'Unavailable', priority: 'Unavailable', tone: 'gray' },
];

export function capacityBand(percent) {
  if (!Number.isFinite(percent)) return CAPACITY_BANDS[3];
  if (percent > 100) return CAPACITY_BANDS[2];
  if (percent >= 70) return CAPACITY_BANDS[1];
  return CAPACITY_BANDS[0];
}
