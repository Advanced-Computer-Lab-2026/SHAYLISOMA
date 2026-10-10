// REQ-57/58: how a scheduling preference reads on screen, e.g. "Preferred day: Sunday".
import { PREFERENCE_KINDS } from '../../constants/enums.js';
import { labelFor } from '../../constants/labels.js';

const DAY_KINDS = [
  PREFERENCE_KINDS.PREFERRED_DAY,
  PREFERENCE_KINDS.AVOIDED_DAY,
  PREFERENCE_KINDS.DAY_OFF,
];

/** 'SUN' → 'Sunday'; times and group numbers stay as typed. */
export function preferenceValueLabel(item) {
  if (!item?.value) return '—';
  return DAY_KINDS.includes(item.kind) ? labelFor(item.value) : item.value;
}

/** { kind: 'PREFERRED_DAY', value: 'SUN' } → 'Preferred day: Sunday' */
export function preferenceLabel(item) {
  return `${labelFor(item.kind)}: ${preferenceValueLabel(item)}`;
}
