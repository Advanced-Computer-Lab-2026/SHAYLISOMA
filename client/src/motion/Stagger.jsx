import { MotionBox } from './primitives';
import { STAGGER_LIMIT } from './tokens';
import { dropIn, fadeUp, staggerContainer } from './variants';

/**
 * Children fade up one after another on first render.
 *
 *   <Stagger sx={{ display: 'grid', gap: 2 }}>
 *     {items.map((item, i) => <StaggerItem key={item._id} index={i}>…</StaggerItem>)}
 *   </Stagger>
 */
export function Stagger({ children, stagger, delay = 0, ...props }) {
  return (
    <MotionBox
      variants={staggerContainer(stagger, delay)}
      initial="hidden"
      animate="visible"
      {...props}
    >
      {children}
    </MotionBox>
  );
}

/**
 * Items past STAGGER_LIMIT appear instantly so long lists never feel slow.
 * `variant="drop"` for cards (they land like a drop of liquid); rows keep the default rise.
 */
export function StaggerItem({ children, index = 0, variant = 'rise', ...props }) {
  const animated = index < STAGGER_LIMIT;
  return (
    <MotionBox variants={animated ? (variant === 'drop' ? dropIn : fadeUp) : undefined} {...props}>
      {children}
    </MotionBox>
  );
}
