import { DAY_SLOTS } from '../../../constants/app';

export const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];

/** '4th · 13:45–15:15' */
export const periodLabel = (index) =>
  `${ORDINALS[index]} · ${DAY_SLOTS[index].startTime}–${DAY_SLOTS[index].endTime}`;

const minutes = (time = '00:00') => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

/** The standard period (0–4) a meeting starts closest to */
export function periodOf(startTime) {
  let best = 0;
  DAY_SLOTS.forEach((slot, index) => {
    if (
      Math.abs(minutes(slot.startTime) - minutes(startTime)) <
      Math.abs(minutes(DAY_SLOTS[best].startTime) - minutes(startTime))
    )
      best = index;
  });
  return best;
}
