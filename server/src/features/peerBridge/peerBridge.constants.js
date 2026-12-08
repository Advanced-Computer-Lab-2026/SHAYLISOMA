export const PEER_BRIDGE_SETTINGS_KEY = 'DEFAULT';

// GUC grade points: lower is better. Keep this feature-owned so shared transcript files stay intact.
export const GRADE_POINTS = Object.freeze({
  'A+': 0.7,
  A: 1.0,
  'A-': 1.3,
  'B+': 1.7,
  B: 2.0,
  'B-': 2.3,
  'C+': 2.7,
  C: 3.0,
  'C-': 3.3,
  'D+': 3.7,
  D: 4.0,
  F: 5.0,
});

export const PEER_BRIDGE_GRADES = Object.freeze(Object.keys(GRADE_POINTS));
