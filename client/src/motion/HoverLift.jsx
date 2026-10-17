import { useReducedMotion, useSpring } from 'motion/react';
import { liquid, liquidInset } from '../theme/tokens';
import { MotionCard } from './primitives';
import { spring } from './tokens';

const MAX_TILT = 6; // degrees
const tiltSpring = { stiffness: 300, damping: 26 };

/**
 * Interactive liquid-glass card: lifts on hover and tilts toward the cursor; a glare follows the
 * cursor across the glass and the rim lights up red → gold where the cursor is nearest; a press
 * squishes it like a drop of liquid. `tilt={false}` for wide cards (tables, forms).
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
      whileHover={{ y: -5 }}
      whileTap={{ scaleX: 1.015, scaleY: 0.97 }}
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
        transition: 'box-shadow 260ms cubic-bezier(0.2, 0, 0, 1)',
        // Glare: a white highlight on the glass under the cursor, warm at its edge
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          pointerEvents: 'none',
          opacity: 0,
          transition: 'opacity 300ms',
          background: [
            'radial-gradient(220px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(255,255,255,.75), rgba(255,255,255,0) 60%)',
            'radial-gradient(420px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(255,194,14,.10), rgba(226,0,26,.06) 40%, transparent 70%)',
          ].join(', '),
        },
        // Rim: the liquid rim, plus red → gold light along the edge nearest the cursor
        '&::after': {
          ...liquid.rim(1),
          padding: '1.5px',
          background: [
            'radial-gradient(180px circle at var(--spot-x, -999px) var(--spot-y, -999px), rgba(226,0,26,var(--rim, 0)), rgba(255,176,0,calc(var(--rim, 0) * .8)) 45%, transparent 75%)',
            liquid.rim(1).background,
          ].join(', '),
        },
        '&:hover': {
          '--rim': 1,
          boxShadow: `${liquidInset}, 0 1px 2px rgba(20,20,30,.05), 0 34px 60px -24px rgba(20,20,30,.32), 0 18px 40px -26px rgba(226,0,26,.35)`,
        },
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
