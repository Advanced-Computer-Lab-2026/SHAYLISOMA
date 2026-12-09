export const formatNumber = (value, suffix = '') =>
  Number.isFinite(value)
    ? value.toLocaleString('en-EG', { maximumFractionDigits: 1 }) + suffix
    : '\u2014';

export function formatElapsed(hours) {
  if (!Number.isFinite(hours) || hours < 0) return 'Unavailable';
  if (hours === 0) return '0 minutes';
  if (hours < 1 / 60) return 'Under 1 minute';
  if (hours < 1) return formatNumber(Math.round(hours * 60), ' min');
  if (hours < 48) return formatNumber(hours, ' hr');
  return formatNumber(hours / 24, ' days');
}

export function completionTime(hours, completed) {
  if (Number.isFinite(hours) && hours >= 0) return { value: formatElapsed(hours) };
  return completed > 0
    ? { value: 'Not recorded', note: 'Completion timestamps are missing.' }
    : { value: '\u2014', note: 'No completed delegations in this period.' };
}

export function utilizationDisplay(row, workforce) {
  if (Number.isFinite(row.utilization)) return { value: formatNumber(row.utilization, '%') };
  if (workforce?.canConfigure === false || (!workforce && row.capacity > 0))
    return { value: '\u2014', note: 'Advisor is not eligible for workload utilization.' };
  if (workforce?.isOnLeave)
    return { value: '\u2014', note: 'On leave. Effective capacity is temporarily zero.' };
  return row.capacity === 0
    ? { value: '\u2014', note: 'Utilization cannot be calculated with zero effective capacity.' }
    : { value: '\u2014', note: 'Utilization was not recorded.' };
}

export const outcomeLabels = {
  COMPLETED: 'Completed',
  ACTIVE: 'Active',
  EXPIRED: 'Expired',
  REVOKED: 'Revoked',
  WITHDRAWN: 'Withdrawn',
  UNKNOWN: 'Unknown',
};

export function outcomeSlices(outcomes) {
  const total = Object.values(outcomes).reduce((sum, count) => sum + count, 0);
  let offset = 0;
  const slices = Object.entries(outcomeLabels).map(([key, label]) => {
    const count = outcomes[key] ?? 0;
    const percent = total ? (count * 100) / total : 0;
    const result = { key, label, count, percent, offset };
    offset += percent;
    return result;
  });
  return { total, slices };
}

const calendarDate = (value) => new Date(value + 'T00:00:00Z');
const weekStart = (value) => {
  const date = calendarDate(value);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
};

export function activityBuckets(rows, period) {
  // Keep sparse activity on its recorded dates even for a long reporting period.
  const weekly =
    rows.length > 7 && (calendarDate(period.to) - calendarDate(period.from)) / 86_400_000 >= 14;
  const groups = new Map();
  for (const row of rows) {
    const day = weekly ? weekStart(row.day) : row.day;
    const bucket = groups.get(day) ?? { day, approved: 0, completed: 0 };
    bucket.approved += row.approved;
    bucket.completed += row.completed;
    groups.set(day, bucket);
  }
  return { weekly, rows: [...groups.values()].sort((a, b) => a.day.localeCompare(b.day)) };
}
