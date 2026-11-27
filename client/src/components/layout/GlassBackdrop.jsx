import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';

// Slow drifting colour blobs behind every glass surface (AGENTS.md §7.5: one of the few
// infinite animations). The static colour field itself is the body background (theme.js).
const drift1 = keyframes`
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  33% { transform: translate3d(12vw, 8vh, 0) scale(1.15); }
  66% { transform: translate3d(-6vw, 14vh, 0) scale(0.9); }
`;
const drift2 = keyframes`
  0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
  50% { transform: translate3d(-14vw, -10vh, 0) scale(1.2); }
`;
const drift3 = keyframes`
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(8vw, -12vh, 0) rotate(40deg); }
`;

const BLOBS = [
  {
    size: 560,
    color: '80,140,255',
    alpha: 0.42,
    pos: { left: '10%', top: '-12%' },
    anim: drift1,
    secs: 26,
  },
  {
    size: 520,
    color: '180,110,255',
    alpha: 0.36,
    pos: { right: '-6%', top: '22%' },
    anim: drift2,
    secs: 30,
  },
  {
    size: 520,
    color: '40,200,180',
    alpha: 0.32,
    pos: { left: '36%', bottom: '-18%' },
    anim: drift3,
    secs: 34,
  },
  {
    size: 380,
    color: '255,160,100',
    alpha: 0.28,
    pos: { left: '-6%', bottom: '6%' },
    anim: drift2,
    secs: 28,
    reverse: true,
  },
];

// The login page: three softer blobs
const LOGIN_BLOBS = [
  {
    size: 420,
    color: '80,140,255',
    alpha: 0.45,
    pos: { left: '8%', top: '6%' },
    anim: drift1,
    secs: 24,
  },
  {
    size: 380,
    color: '180,110,255',
    alpha: 0.38,
    pos: { right: '6%', top: '30%' },
    anim: drift2,
    secs: 28,
  },
  {
    size: 360,
    color: '40,200,180',
    alpha: 0.32,
    pos: { left: '42%', bottom: '-6%' },
    anim: drift3,
    secs: 32,
  },
];

/**
 * Fixed, behind everything (z-index 0). Put page content in a sibling with z-index 1.
 * `variant`: "app" (four blobs) or "login" (three).
 */
export default function GlassBackdrop({ variant = 'app' }) {
  const blobs = variant === 'login' ? LOGIN_BLOBS : BLOBS;
  return (
    <Box
      aria-hidden
      sx={{
        display: 'var(--advisa-backdrop-display, block)',
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        contain: 'strict',
        transform: 'translateZ(0)',
      }}
    >
      {blobs.map((blob) => (
        <Box
          key={blob.color}
          sx={{
            position: 'absolute',
            ...blob.pos,
            width: blob.size,
            height: blob.size,
            borderRadius: '50%',
            background: `radial-gradient(circle, rgba(${blob.color},${blob.alpha}), rgba(${blob.color},0) 70%)`,
            animation: `${blob.anim} ${blob.secs}s ease-in-out infinite${blob.reverse ? ' reverse' : ''}`,
            willChange: 'transform',
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      ))}
    </Box>
  );
}
