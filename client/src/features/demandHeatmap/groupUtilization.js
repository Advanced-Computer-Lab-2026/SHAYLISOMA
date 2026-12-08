export const DEFAULT_GROUP_THRESHOLDS = Object.freeze({ under: 50, over: 85 });

// EF-13
export function parseGroupThresholds(under, over) {
  if (!under.trim() || !over.trim()) return null;
  const low = Number(under);
  const high = Number(over);
  if (!Number.isFinite(low) || !Number.isFinite(high) || low < 0 || high > 100 || low >= high) {
    return null;
  }
  return { under: low, over: high };
}

export function groupUtilization(occupancy, { under, over }) {
  if (!Number.isFinite(occupancy)) return 'Unavailable';
  if (occupancy < under) return 'Underutilized';
  if (occupancy >= over) return 'Oversubscribed';
  return 'Within thresholds';
}
