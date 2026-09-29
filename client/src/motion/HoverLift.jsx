import { shadows } from '../theme/tokens';
import { MotionCard } from './primitives';
import { spring } from './tokens';

/** Interactive card: lifts 2px with a deeper shadow on hover, presses in on click. */
export default function HoverLift({ children, sx, ...props }) {
  return (
    <MotionCard
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      sx={{
        cursor: 'pointer',
        transition: 'box-shadow 220ms cubic-bezier(0.2, 0, 0, 1), border-color 220ms',
        '&:hover': { boxShadow: shadows.md, borderColor: 'primary.200' },
        ...sx,
      }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}
