import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';

// The auth pages' background, drawn in code: warm paper with the app's timetable blocks floating
// at different depths (near ones big and blurred, far ones small and sharp), in the course
// colours used on the Welcome and Home pages. Blocks behind the card show through its frosted
// glass. Flat 2D: each block is one solid colour with a hairline edge; depth comes only from
// blur and size (no highlights, gradients or shadows). One of the few infinite animations;
// reduced motion stops it.

const float = keyframes`
  0%, 100% { translate: 0 0; }
  50% { translate: 0 -14px; }
`;

const TONES = {
  red: '#E2001A',
  gold: '#FFC20E',
  rose: '#F5A3AD',
  white: '#FFFFFF',
  cream: '#F1E0C4',
  ink: '#2E2A2B',
};

// [left %, top %, width px, height px, tone, blur px, rotate deg, float seconds]
const BLOCKS = [
  [-4, 58, 300, 420, 'red', 22, -8, 13],
  [30, -10, 150, 200, 'gold', 8, 6, 11],
  [12, 22, 64, 92, 'cream', 0, -10, 9],
  [6, 40, 58, 84, 'white', 0, 8, 10],
  [22, 70, 70, 100, 'white', 2, -4, 12],
  [38, 62, 84, 120, 'ink', 0, 5, 14],
  [57, 18, 82, 118, 'white', 0, -6, 10],
  [70, 12, 64, 92, 'cream', 1, 9, 12],
  [82, 26, 84, 120, 'gold', 0, 7, 9],
  [80, 50, 88, 128, 'red', 0, -7, 11],
  [62, 52, 70, 100, 'rose', 0, 4, 13],
  [44, 86, 74, 104, 'white', 3, -3, 12],
  [90, 78, 260, 220, 'rose', 20, 12, 15],
  [94, 2, 120, 160, 'white', 6, -9, 10],
];

function Block({ left, top, width, height, tone, blur, rotate, seconds }) {
  return (
    <Box
      sx={{
        position: 'absolute',
        left: `${left}%`,
        top: `${top}%`,
        width,
        height,
        rotate: `${rotate}deg`,
        borderRadius: `${Math.round(Math.min(width, height) * 0.16)}px`,
        background: TONES[tone],
        // A hairline edge so the light blocks still read on the warm paper
        border: '1px solid rgba(17,17,17,.06)',
        boxSizing: 'border-box',
        filter: blur ? `blur(${blur}px)` : 'none',
        opacity: tone === 'white' ? 0.9 : 1,
        animation: `${float} ${seconds}s ease-in-out ${-seconds / 3}s infinite`,
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    />
  );
}

export default function AuthScene() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
        background: [
          'radial-gradient(60% 50% at 50% 0%, rgba(255,214,140,.45), rgba(255,214,140,0) 70%)',
          'radial-gradient(50% 40% at 50% 100%, rgba(255,255,255,.9), rgba(255,255,255,0) 70%)',
          'linear-gradient(180deg, #F7EEDF 0%, #FBF5EC 55%, #FFFAF3 100%)',
        ].join(', '),
      }}
    >
      {BLOCKS.map(([left, top, width, height, tone, blur, rotate, seconds], i) => (
        <Block
          key={i}
          left={left}
          top={top}
          width={width}
          height={height}
          tone={tone}
          blur={blur}
          rotate={rotate}
          seconds={seconds}
        />
      ))}
    </Box>
  );
}
