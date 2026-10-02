import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';

// Slow drifting colour blobs behind every glass surface (AGENTS.md §7.5: one of the few
// infinite animations). The static colour field itself is the body background (theme.js).
const drift1 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  33% { transform: translate(12vw, 8vh) scale(1.15); }
  66% { transform: translate(-6vw, 14vh) scale(0.9); }
`;
const drift2 = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(-14vw, -10vh) scale(1.2); }
`;
const drift3 = keyframes`
  0%, 100% { transform: translate(0, 0) rotate(0deg); }
  50% { transform: translate(8vw, -12vh) rotate(40deg); }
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

/** Fixed, behind everything (z-index 0). Put page content in a sibling with z-index 1. */
export default function GlassBackdrop({ blobs = BLOBS }) {
  return (
    <Box
      aria-hidden
      sx={{ position: 'fixed', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}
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
