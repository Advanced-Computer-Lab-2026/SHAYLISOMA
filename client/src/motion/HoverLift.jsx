import { MotionCard } from './primitives';
import { spring } from './tokens';

/**
 * Interactive flat liquid-glass card (2D: no tilt, lift or shadow). Hover brightens the glass and highlights the edge. Pressing scales the card to 0.98.
 * All props go to the MUI Card (`component={RouterLink} to="/courses"` works). `tilt` is accepted
 * and ignored, so older call sites keep working.
 */
// eslint-disable-next-line no-unused-vars
export default function HoverLift({ children, sx, tilt, ...props }) {
  return (
    <MotionCard
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      sx={{
        position: 'relative',
        cursor: 'pointer',
        transition: 'background-color 220ms, border-color 220ms',
        '&:hover': { backgroundColor: 'rgba(255,255,255,.72)', borderColor: 'rgba(10,132,255,.28)' },
        ...sx,
      }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}
