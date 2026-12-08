const CAIRO_DATE_FORMATTER = new Intl.DateTimeFormat('en', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function dateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError('Report filter must be a valid date');
  return `${date.getUTCFullYear().toString().padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function cairoLocalDate(instant) {
  const parts = Object.fromEntries(
    CAIRO_DATE_FORMATTER.formatToParts(instant).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function cairoStartOfDay(dateValue) {
  const target = dateKey(dateValue);
  const [year, month, day] = target.split('-').map(Number);
  let low = Date.UTC(year, month - 1, day) - 48 * 60 * 60 * 1000;
  let high = Date.UTC(year, month - 1, day) + 48 * 60 * 60 * 1000;

  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (cairoLocalDate(new Date(middle)) >= target) high = middle;
    else low = middle;
  }
  return new Date(high);
}

export function cairoEndOfDay(dateValue) {
  const target = dateKey(dateValue);
  const [year, month, day] = target.split('-').map(Number);
  return new Date(cairoStartOfDay(new Date(Date.UTC(year, month - 1, day + 1))).getTime() - 1);
}
