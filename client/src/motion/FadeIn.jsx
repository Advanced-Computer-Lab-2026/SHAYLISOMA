import { MotionBox } from './primitives';
import { dropIn, fadeUp, popIn, scaleIn, wordIn } from './variants';

// A variant's own `transition` wins over the `transition` prop, so bake the delay into the variant.
const withDelay = (variants, delay) =>
  delay
    ? {
        ...variants,
        visible: {
          ...variants.visible,
          // Per-value transitions (dropIn's opacity, filter) need the delay too
          transition: Object.fromEntries(
            Object.entries({ ...variants.visible.transition, delay }).map(([key, value]) => [
              key,
              value && typeof value === 'object' && !Array.isArray(value)
                ? { ...value, delay }
                : value,
            ]),
          ),
        },
      }
    : variants;

const ENTRANCES = { rise: fadeUp, word: wordIn, pop: popIn, drop: dropIn };

/**
 * Single element entrance. `variant`: "rise" (default, rows), "word" (headlines: rise out of a
 * blur), "drop" (cards: land like a drop of liquid) or "pop" (tiles, avatars).
 */
export function FadeIn({ children, delay = 0, variant = 'rise', ...props }) {
  return (
    <MotionBox
      variants={withDelay(ENTRANCES[variant] ?? fadeUp, delay)}
      initial="hidden"
      animate="visible"
      {...props}
    >
      {children}
    </MotionBox>
  );
}

/** Single element entrance: fades in from 96% scale (cards, dialogs, schedule blocks). */
export function ScaleIn({ children, delay = 0, ...props }) {
  return (
    <MotionBox variants={withDelay(scaleIn, delay)} initial="hidden" animate="visible" {...props}>
      {children}
    </MotionBox>
  );
}
