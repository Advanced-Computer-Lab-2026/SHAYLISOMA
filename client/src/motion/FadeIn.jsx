import { MotionBox } from './primitives';
import { fadeUp, popIn, scaleIn, wordIn } from './variants';

// A variant's own `transition` wins over the `transition` prop, so bake the delay into the variant.
const withDelay = (variants, delay) =>
  delay
    ? {
        ...variants,
        visible: {
          ...variants.visible,
          transition: { ...variants.visible.transition, delay },
        },
      }
    : variants;

const ENTRANCES = { rise: fadeUp, word: wordIn, pop: popIn };

/**
 * Single element entrance. `variant`: "rise" (default, rows), "word" (cards and headlines:
 * rise out of a blur) or "pop" (tiles, avatars).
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
