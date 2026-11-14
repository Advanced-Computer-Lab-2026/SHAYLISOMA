// Small helpers shared by the staff homes (StaffKit.jsx, pages/StaffHomes.jsx).
import { dropIn } from '../../motion';
import { palette, tones } from '../../theme/tokens';
import { formatDate } from '../../utils/format';

export const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
export const shortDay = (value) => formatDate(value).replace(/ \d{4}$/, '');

/** Whole days since a date (0 = today) */
export function daysSince(value) {
  if (!value) return 0;
  const day = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  return Math.max(0, Math.round((day(new Date()) - day(value)) / 86_400_000));
}

/** "Today", "Yesterday", "3 days" */
export const ageLabel = (days) =>
  days === 0 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days`;

// The status colours of the black card's bar, in the boards' order
export const SEGMENT = {
  idle: 'rgba(255,255,255,.25)',
  draft: palette.ember[500],
  student: palette.accent[200],
  review: palette.accent[600],
  done: tones.green.solid,
};

export const HOME_PAGE_SIZE = 6;

/** Cards land like a drop of liquid (the same entrance as the student Home) */
export function dropAt(delay) {
  const { transition } = dropIn.visible;
  return {
    ...dropIn,
    visible: {
      ...dropIn.visible,
      transition: {
        ...transition,
        delay,
        opacity: { ...transition.opacity, delay },
        filter: { ...transition.filter, delay },
      },
    },
  };
}
