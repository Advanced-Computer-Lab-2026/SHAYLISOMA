import { MotionBox } from './primitives';
import { STAGGER_LIMIT } from './tokens';
import { fadeUp, staggerContainer } from './variants';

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

/** Items past STAGGER_LIMIT appear instantly so long lists never feel slow. */
export function StaggerItem({ children, index = 0, ...props }) {
  const animated = index < STAGGER_LIMIT;
  return (
    <MotionBox variants={animated ? fadeUp : undefined} {...props}>
      {children}
    </MotionBox>
  );
}
