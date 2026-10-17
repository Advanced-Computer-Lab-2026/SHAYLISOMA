// CSS keyframes for the Welcome page (handoff "Advisa Welcome v7"). Plain CSS animations: many
// loop, which CSS runs off the main thread. The theme's reduced-motion rule stops them all.
import { keyframes } from '@emotion/react';

export const word = keyframes`
  from { opacity: 0; transform: translateY(24px); filter: blur(10px); }
  to { opacity: 1; transform: none; filter: none; }
`;
export const rise = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
`;
export const pop = keyframes`
  0% { transform: scale(.4); opacity: 0; }
  70% { transform: scale(1.1); }
  100% { transform: scale(1); opacity: 1; }
`;
export const grow = keyframes`
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
`;
export const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(226,0,26,.45); }
  70% { box-shadow: 0 0 0 12px rgba(226,0,26,0); }
  100% { box-shadow: 0 0 0 0 rgba(226,0,26,0); }
`;
export const pulseGreen = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(31,191,117,.5); }
  70% { box-shadow: 0 0 0 10px rgba(31,191,117,0); }
  100% { box-shadow: 0 0 0 0 rgba(31,191,117,0); }
`;
export const drift = keyframes`
  0%, 100% { transform: translate(0, 0) scale(1); }
  50% { transform: translate(8vw, -6vh) scale(1.15); }
`;
export const spin = keyframes`to { transform: rotate(360deg); }`;
export const spinReverse = keyframes`to { transform: rotate(-360deg); }`;
export const nowLine = keyframes`
  from { top: 4%; }
  to { top: 92%; }
`;
export const swapA = keyframes`
  0%, 18% { left: 6%; }
  48%, 70% { left: 58%; }
  100% { left: 6%; }
`;
export const swapB = keyframes`
  0%, 18% { left: 58%; }
  48%, 70% { left: 6%; }
  100% { left: 58%; }
`;
export const draw = keyframes`
  from { stroke-dashoffset: 400; }
  to { stroke-dashoffset: 0; }
`;
export const caret = keyframes`
  0%, 49% { opacity: 1; }
  50%, 100% { opacity: 0; }
`;
export const glowPulse = keyframes`
  0%, 100% { opacity: .45; transform: scale(.9); }
  50% { opacity: 1; transform: scale(1.08); }
`;

export const ARRIVE = 'cubic-bezier(.2,.8,.2,1)';
export const OVERSHOOT = 'cubic-bezier(.3,1.4,.5,1)';
export const MOVE = 'cubic-bezier(.65,0,.2,1)';

/** sx for an entrance: `enter('word', 200)` = rise out of a blur after 200ms */
export function enter(kind, delayMs = 0) {
  const spec = {
    word: [word, '.9s', ARRIVE],
    rise: [rise, '.5s', 'ease'],
    pop: [pop, '.5s', OVERSHOOT],
  }[kind];
  return { animation: `${spec[0]} ${spec[1]} ${spec[2]} ${delayMs}ms both` };
}

/**
 * sx for a loop that only plays while its card is hovered (`data-play`, see useLandingFx).
 * Touch screens have no hover, so there the loops always run.
 */
export const onHover = (animation) => ({ animation, animationPlayState: 'var(--ps, paused)' });

/** sx for a card that rises in when it scrolls into view (`data-reveal`, see useLandingFx) */
export const revealIn = (delayMs = 0) => ({
  opacity: 0,
  transform: 'translateY(28px)',
  transition: `opacity .7s ${ARRIVE} ${delayMs}ms, transform .7s ${ARRIVE} ${delayMs}ms, translate .45s ${ARRIVE}`,
  '&[data-shown]': { opacity: 1, transform: 'none' },
  '@media (prefers-reduced-motion: reduce)': { opacity: 1, transform: 'none' },
});

/** sx for the cursor spotlight on a `data-spot` card: a radial light that follows the pointer */
export const spotlight = (color, size = 340) => ({
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  opacity: 'var(--so, 0)',
  transition: 'opacity .3s',
  background: `radial-gradient(${size}px circle at var(--mx, 50%) var(--my, 50%), ${color}, transparent 65%)`,
});
