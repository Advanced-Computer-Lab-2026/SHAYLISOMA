import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { TIMEZONE } from '../constants/rules.js';

dayjs.extend(utc);
dayjs.extend(timezone);

export const DEFAULT_CAPACITY = 20;
export const MAX_CAPACITY = 500;
export const AVAILABILITY = ['FULL', 'LIMITED'];
export const SPECIALIZATIONS = [
  'GRADUATION_DRAFT',
  'SCHEDULE_PREPARATION',
  'SLOT_CHANGE',
  'ACADEMIC_RECOVERY',
];

export function workforceSummary(configuration, workload, now = new Date()) {
  const configuredCapacity = configuration?.capacity ?? null;
  const maximumCapacity = configuredCapacity ?? DEFAULT_CAPACITY;
  const availability = configuration?.availability ?? 'FULL';
  const today = dayjs(now).tz(TIMEZONE).format('YYYY-MM-DD');
  const isOnLeave =
    configuration?.leaves?.some(
      ({ startDate, endDate }) => startDate <= today && today <= endDate,
    ) ?? false;
  const effectiveCapacity = isOnLeave
    ? 0
    : availability === 'LIMITED'
      ? Math.floor(maximumCapacity / 2)
      : maximumCapacity;
  return {
    configuredCapacity,
    maximumCapacity,
    effectiveCapacity,
    availability,
    isOnLeave,
    remainingCapacity: Math.max(0, effectiveCapacity - workload),
    specializations: configuration?.specializations ?? [],
  };
}
