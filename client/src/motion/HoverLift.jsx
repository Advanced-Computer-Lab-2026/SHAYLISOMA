import { useReducedMotion, useSpring } from 'motion/react';
import { shadows } from '../theme/tokens';
import { MotionCard } from './primitives';
import { spring } from './tokens';

const MAX_TILT = 4; // degrees
const tiltSpring = { stiffness: 300, damping: 26 };

/**
 * Interactive card: lifts on hover, tilts slightly toward the cursor, presses in on click, and a
 * soft light follows the cursor. `tilt={false}` for wide cards (tables, forms).
 * All other props go to the MUI Card (`component={RouterLink} to="/courses"` works).
 */
export default function HoverLift({
  children,
  sx,
  style,
  tilt = true,
  onMouseMove,
  onMouseLeave,
  ...props
}) {
  const reduceMotion = useReducedMotion();
  const rotateX = useSpring(0, tiltSpring);
  const rotateY = useSpring(0, tiltSpring);
  const tilts = tilt && !reduceMotion;

  return (
    <MotionCard
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={spring.snappy}
      style={{ rotateX, rotateY, transformPerspective: 900, ...style }}
      onMouseMove={(event) => {
        // The spotlight follows the cursor through CSS vars: no React re-renders
        const rect = event.currentTarget.getBoundingClientRect();
        const px = event.clientX - rect.left;
        const py = event.clientY - rect.top;
        event.currentTarget.style.setProperty('--spot-x', `${px}px`);
        event.currentTarget.style.setProperty('--spot-y', `${py}px`);
        if (tilts) {
          rotateY.set((px / rect.width - 0.5) * 2 * MAX_TILT);
          rotateX.set((0.5 - py / rect.height) * 2 * MAX_TILT);
        }
        onMouseMove?.(event);
      }}
      onMouseLeave={(event) => {
        rotateX.set(0);
        rotateY.set(0);
        onMouseLeave?.(event);
      }}
      sx={{
        position: 'relative',
        cursor: 'pointer',
        isolation: 'isolate',
        transition: 'box-shadow 260ms cubic-bezier(0.2, 0, 0, 1), border-color 260ms',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          pointerEvents: 'none',
          opacity: 0,
          transition: 'opacity 260ms',
          background:
            'radial-gradient(360px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(124,92,255,0.10), transparent 60%)',
        },
        '&:hover': { boxShadow: shadows.md, borderColor: 'grey.300' },
        '&:hover::before': { opacity: 1 },
        '@media (hover: none)': { '&::before': { display: 'none' } },
        ...sx,
      }}
      {...props}
    >
      {children}
    </MotionCard>
  );
}
