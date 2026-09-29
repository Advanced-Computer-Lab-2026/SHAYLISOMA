// Motion tokens (AGENTS.md §7.5). Features never write their own transition numbers.

export const duration = {
  fast: 0.15,
  base: 0.22,
  slow: 0.32,
  count: 0.8, // number count-up (AnimatedNumber) — slow enough to read
  hero: 0.6, // login page only
  draw: 0.9, // rail progress lines drawing in
};

export const ease = {
  standard: [0.2, 0, 0, 1], // most UI: quick start, soft landing
  exit: [0.4, 0, 1, 1], // leaving the screen
};

export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 38 }, // indicators, toggles, badges
  soft: { type: 'spring', stiffness: 260, damping: 30 }, // cards, larger surfaces
  gentle: { type: 'spring', stiffness: 170, damping: 26 }, // hero elements, floating cards
};

export const STAGGER = 0.04; // seconds between items
export const STAGGER_LIMIT = 12; // only the first N items animate
