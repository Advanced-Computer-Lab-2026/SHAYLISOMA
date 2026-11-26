// Motion tokens (AGENTS.md §7.5). Features never write their own transition numbers.

export const duration = {
  fast: 0.2,
  base: 0.3,
  slow: 0.45, // rise: rows, list items
  sheet: 0.35, // drawers, palette
  pop: 0.6, // avatars, tiles, timetable blocks
  word: 0.8, // cards and headlines arriving
  count: 0.8, // number count-up (AnimatedNumber)
  hero: 0.8, // login only
  draw: 1.0, // progress bars, pipelines, steppers (grow)
};

export const ease = {
  standard: [0.2, 0.8, 0.2, 1], // arrivals ("arrive")
  move: [0.65, 0, 0.2, 1], // things changing place
  grow: [0.6, 0, 0.2, 1], // bars growing
  overshoot: [0.3, 1.4, 0.5, 1], // pops
  exit: [0.4, 0, 1, 1],
};

export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 38 }, // indicators, toggles, badges
  soft: { type: 'spring', stiffness: 260, damping: 30 }, // cards, larger surfaces
  gentle: { type: 'spring', stiffness: 170, damping: 26 }, // hero elements
};

export const STAGGER = 0.06; // seconds between list items (cards: 0.1, steps: 0.09)
export const STAGGER_LIMIT = 12; // only the first N items animate
