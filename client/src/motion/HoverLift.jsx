import { MotionCard } from './primitives';
import { spring } from './tokens';

/**
 * Interactive flat liquid-glass card (2D: no tilt, lift or shadow). On hover the glass brightens,
 * a soft glare follows the cursor and the edge turns faintly red; a press dips it to 0.98.
 * All props go to the MUI Card (`component={RouterLink} to="/courses"` works). `tilt` is accepted
 * and ignored, so older call sites keep working.
 */
// eslint-disable-next-line no-unused-vars
export default function HoverLift({ children, sx, tilt, onMouseMove, ...props }) {
  return (
    <MotionCard
      whileTap={{ scale: 0.98 }}
      transition={spring.snappy}
      onMouseMove={(event) => {
        // The glare follows the cursor through CSS vars: no React re-renders
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
        event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
        onMouseMove?.(event);
      }}
      sx={{
        position: 'relative',
        cursor: 'pointer',
        isolation: 'isolate',
        transition: 'background-color 220ms, border-color 220ms',
        '&::before': {
          content: '""',
          position: 'absolute',
          inset: 0,
          zIndex: -1,
          pointerEvents: 'none',
          opacity: 0,
          transition: 'opacity 260ms',
          background:
            'radial-gradient(260px circle at var(--spot-x, 50%) var(--spot-y, 50%), rgba(255,255,255,.7), rgba(255,255,255,0) 65%)',
        },
        '&:hover': { backgroundColor: 'rgba(255,255,255,.72)', borderColor: 'rgba(10,132,255,.28)' },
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
