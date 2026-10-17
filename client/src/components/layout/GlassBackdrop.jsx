import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';

// Soft white highlights and faint GUC colour drifting over the neutral page (AGENTS.md §7.5: one of the few
// infinite animations). They give the frosted glass something to blur.
const drift1 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(12vw, 8vh) scale(1.15); }
  66% { transform: translate(-6vw, 14vh) scale(.9); }
`;
const drift2 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-14vw, -10vh) scale(1.2); }
`;
const drift3 = keyframes`
  0%, 100% { transform: translate(0, 0) rotate(0); }
  50% { transform: translate(8vw, -12vh) rotate(40deg); }
`;

const WHITE = 'radial-gradient(circle, rgba(255,255,255,.95), rgba(255,255,255,0) 70%)';
// Faint GUC colour for the liquid glass to bend and tint (red, gold, rose)
const glow = (rgb, alpha) => `radial-gradient(circle, rgba(${rgb},${alpha}), rgba(${rgb},0) 68%)`;
const RED = glow('226,0,26', 0.16);
const GOLD = glow('255,194,14', 0.26);
const ROSE = glow('245,163,173', 0.34);

// [size, position, animation, background]
const LIGHTS = {
  app: [
    [560, { left: '10%', top: '-12%' }, `${drift1} 26s ease-in-out infinite`],
    [520, { right: '-6%', top: '22%' }, `${drift2} 30s ease-in-out infinite`],
    [520, { left: '36%', bottom: '-18%' }, `${drift3} 34s ease-in-out infinite`],
    [380, { left: '-6%', bottom: '6%' }, `${drift2} 28s ease-in-out infinite reverse`],
    [620, { right: '-12%', top: '-18%' }, `${drift3} 38s ease-in-out infinite`, GOLD],
    [540, { left: '18%', top: '38%' }, `${drift1} 42s ease-in-out infinite reverse`, ROSE],
    [460, { right: '14%', bottom: '-14%' }, `${drift2} 36s ease-in-out infinite`, RED],
  ],
  login: [
    [420, { left: '8%', top: '6%' }, `${drift1} 24s ease-in-out infinite`],
    [380, { right: '6%', top: '30%' }, `${drift2} 28s ease-in-out infinite`],
    [360, { left: '42%', bottom: '-6%' }, `${drift3} 32s ease-in-out infinite`],
  ],
};

/**
 * Fixed, behind everything (z-index 0). Put page content in a sibling with z-index 1.
 * `variant`: "app" or "login" (adds a faint ink shadow behind the form so the glass reads).
 * The file keeps its old name so existing imports still work.
 */
export default function GlassBackdrop({ variant = 'app' }) {
  const lights = LIGHTS[variant] ?? LIGHTS.app;
  return (
    <Box
      aria-hidden
      sx={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}
    >
      {variant === 'login' && (
        <Box
          sx={{
            position: 'absolute',
            width: 520,
            height: 520,
            left: '30%',
            top: '20%',
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(17,17,17,.07), rgba(17,17,17,0) 70%)',
            animation: `${drift2} 30s ease-in-out infinite`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      )}
      {lights.map(([size, position, animation, background = WHITE], i) => (
        <Box
          key={i}
          sx={{
            position: 'absolute',
            width: size,
            height: size,
            ...position,
            borderRadius: '50%',
            background,
            animation,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      ))}
    </Box>
  );
}
