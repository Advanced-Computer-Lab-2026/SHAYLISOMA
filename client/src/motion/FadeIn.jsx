import { MotionBox } from './primitives';
import { fadeUp, scaleIn } from './variants';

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

/** Single element entrance: fades in and rises 8px. */
export function FadeIn({ children, delay = 0, ...props }) {
  return (
    <MotionBox variants={withDelay(fadeUp, delay)} initial="hidden" animate="visible" {...props}>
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
