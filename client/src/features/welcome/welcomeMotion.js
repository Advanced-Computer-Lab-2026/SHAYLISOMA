// CSS keyframes for the Welcome page (the design's word / rise / pop / bob / grow / pulse).
// Plain CSS animations: many elements loop (bob, pulse), which CSS runs off the main thread.
import { keyframes } from '@emotion/react';

const word = keyframes`
  from { opacity: 0; transform: translateY(18px); filter: blur(8px); }
  to { opacity: 1; transform: none; filter: none; }
`;
const rise = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;
const pop = keyframes`
  0% { transform: scale(.4); opacity: 0; }
  70% { transform: scale(1.12); }
  100% { transform: scale(1); opacity: 1; }
`;
export const bob = keyframes`
  0%, 100% { transform: translateY(0) rotate(var(--r)); }
  50% { transform: translateY(-12px) rotate(var(--r)); }
`;
export const grow = keyframes`
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
`;
export const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(10,132,255,.45); }
  70% { box-shadow: 0 0 0 12px rgba(10,132,255,0); }
  100% { box-shadow: 0 0 0 0 rgba(10,132,255,0); }
`;

const ARRIVE = 'cubic-bezier(.2,.8,.2,1)';
const OVERSHOOT = 'cubic-bezier(.3,1.4,.5,1)';
const reduced = { '@media (prefers-reduced-motion: reduce)': { animation: 'none' } };

/** sx for an entrance: `enter('word', 200)` = rise out of a blur after 200ms */
export function enter(kind, delayMs = 0) {
  const spec = {
    word: [word, '.9s', ARRIVE],
    rise: [rise, '.5s', 'ease'],
    pop: [pop, '.5s', OVERSHOOT],
  }[kind];
  return { animation: `${spec[0]} ${spec[1]} ${spec[2]} ${delayMs}ms both`, ...reduced };
}

/** sx for a looping animation that stops for people who prefer reduced motion */
export const loop = (value) => ({ animation: value, ...reduced });
