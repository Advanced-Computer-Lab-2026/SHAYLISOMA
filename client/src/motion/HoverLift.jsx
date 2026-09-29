import { shadows } from '../theme/tokens';
import { MotionCard } from './primitives';
import { spring } from './tokens';

// Keeps the spotlight in sync with the cursor without re-rendering React.
const trackCursor = (event) => {
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
};

/**
 * Interactive card: lifts 2px on hover, presses in on click, and a soft light follows the cursor.
 * All other props go to the MUI Card (`component={RouterLink} to="/courses"` works).
 */
export default function HoverLift({ children, sx, onMouseMove, ...props }) {
  return (
    <MotionCard
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.985 }}
      transition={spring.snappy}
      onMouseMove={(event) => {
        trackCursor(event);
        onMouseMove?.(event);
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
