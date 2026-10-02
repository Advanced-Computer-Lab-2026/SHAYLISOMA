// Display formats (AGENTS.md §7.3): 12 Oct 2026 · 08:15 · 12 Oct 2026, 14:30 · EGP 1,000
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { TIMEZONE } from '../constants/app';

dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);

const EMPTY = '—';
const inCairo = (value) => dayjs(value).tz(TIMEZONE);

export const formatDate = (value) => (value ? inCairo(value).format('D MMM YYYY') : EMPTY);

export const formatDateTime = (value) =>
  value ? inCairo(value).format('D MMM YYYY, HH:mm') : EMPTY;

/** "TUE 29 SEP 2026" — the top bar's date chip */
/** '2 Oct, 09:14': compact meta lines (lists, drawers) */
export const formatShortDateTime = (value) =>
  value ? inCairo(value).format('D MMM, HH:mm') : EMPTY;
export const formatToday = () => inCairo(new Date()).format('ddd D MMM YYYY').toUpperCase();

/** "3 minutes ago" — for notifications and activity */
export const formatRelative = (value) => (value ? dayjs(value).fromNow() : EMPTY);

export const formatMoney = (amount) =>
  amount === null || amount === undefined
    ? EMPTY
    : `EGP ${Number(amount).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export const formatHours = (hours) =>
  hours === null || hours === undefined ? EMPTY : `${hours} ${hours === 1 ? 'hour' : 'hours'}`;

export const formatTimeRange = (start, end) => (start && end ? `${start}–${end}` : EMPTY);

/** "Nadia El-Sayed" -> "NE" */
export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

/** Good morning / afternoon / evening in Cairo time */
export function greeting() {
  const hour = inCairo(new Date()).hour();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
