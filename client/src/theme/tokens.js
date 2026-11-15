// Design tokens: "GUC Glass" (AGENTS.md §7), from the Claude Design handoff (Advisa Welcome v7 /
// Advisa Glass v5). The ONLY place raw colours, shadows, radii and fonts live. Neutral grey
// page, frosted glass cards, ink (#111) for primary buttons and headlines, GUC red for the
// action accent (links, active nav, badges, focus) and gold as warm punctuation (glows,
// gradient stops). Red → gold is the "live" gradient.
//
// Token NAMES are stable (teammates' pages use 'grey.50', 'accent.700', tones.success,
// glass.card …); only the values change between looks.

export const palette = {
  // Ink & neutrals: text, hairlines, hover fills (theme: grey.*)
  ink: {
    50: '#F6F6F6',
    100: '#EEEEF0',
    200: '#E5E5E7',
    300: '#D1D1D6',
    400: '#A6A6A6',
    500: '#8A8A8A',
    600: '#5E5E5E',
    700: '#3C3C3C',
    800: '#262626',
    900: '#111111',
  },
  // GUC red: the accent (links, active nav, unread, badges, focus). 600 fills (white text
  // passes 4.5:1); 700 is red text on light surfaces; 50–300 are tints.
  accent: {
    50: '#FDECEE',
    100: '#FBD5DA',
    200: '#F5A3AD',
    300: '#EE6D7C',
    500: '#E2001A',
    600: '#E2001A',
    700: '#B8001A',
    link: '#B8001A',
    linkHover: '#7D0011',
  },
  // GUC gold: warm punctuation only (never text on white: too light). 700 is readable text.
  ember: { 50: '#FFF8E1', 100: '#FFEEB3', 300: '#FFD76A', 500: '#FFC20E', 700: '#7A5300' },
  violet: '#E85878', // rose: the fourth subject / status hue
  // "Up next" chip: a soft red pill (kept for older components)
  next: { main: 'rgba(226,0,26,0.10)', text: '#B8001A' },
  background: '#ECECEE',
  paper: '#FFFFFF',
  divider: 'rgba(17,17,17,.08)',
  text: { primary: '#111111', secondary: '#5E5E5E', disabled: '#A6A6A6', muted: '#8A8A8A' },
  success: '#1F7A3A',
  successSolid: '#1FBF75',
  warning: '#A54D00',
  error: '#C4140B',
  errorBorder: '#FF3B30',
  info: '#B8001A',
};

// Red → gold: progress bars, the current step, the avatar ring, one highlighted phrase
export const liveGradient = 'linear-gradient(90deg, #E2001A 0%, #FFB000 100%)';
export const liveTextGradient = 'linear-gradient(90deg, #B8001A 0%, #E2001A 45%, #FFB000 100%)';
export const inkGradient = 'linear-gradient(135deg, #262626 0%, #111111 100%)';

export const gradient = {
  progress: liveGradient,
  ring: 'conic-gradient(from 0deg, #E2001A, #FFB000, #14B8A6, #E2001A)',
  // Glowing edge for featured cards and framed screenshots (border-box trick, see glowEdge)
  edge: 'linear-gradient(120deg, #E2001A 0%, #FFB000 60%, #FFD76A 100%)',
  // Kept for older components: a narrow vertical red → gold streak
  aurora:
    'linear-gradient(180deg, rgba(226,0,26,0) 0%, rgba(226,0,26,.85) 30%, #FFC20E 70%, #FFFFFF 100%)',
  // Warm glow for card corners
  sunburst:
    'radial-gradient(circle, rgba(255,194,14,.45), rgba(255,194,14,.15) 45%, transparent 70%)',
  // The page's neutral field (body background, fixed): soft white light, no colour glows
  page: [
    'radial-gradient(1000px 700px at 15% -10%, #FFFFFF, rgba(255,255,255,0) 60%)',
    'radial-gradient(900px 700px at 100% 100%, #DEDEE2, rgba(222,222,226,0) 60%)',
    'linear-gradient(180deg, #F1F1F3, #E8E8EB)',
  ].join(', '),
};

// Faint dot grid behind glows; use as backgroundImage + backgroundSize
export const dotGrid = {
  backgroundImage: 'radial-gradient(rgba(17,17,17,.07) 1px, transparent 1.2px)',
  backgroundSize: '22px 22px',
};

// Status pills: the hue at ~12% behind its own dark text (StatusChip only).
// "blue" is the name of the in-review tone; in this palette it is GUC red.
// `glow` is the solid hue at low alpha (status dot halos, coloured shadows); `live` tones pulse.
export const tones = {
  green: {
    bg: 'rgba(52,199,89,.14)',
    fg: '#1F7A3A',
    solid: '#30D158',
    glow: 'rgba(48,209,88,.45)',
  },
  blue: {
    bg: 'rgba(226,0,26,.12)',
    fg: '#B8001A',
    solid: '#E2001A',
    glow: 'rgba(226,0,26,.40)',
    live: true,
  },
  orange: {
    bg: 'rgba(255,149,0,.15)',
    fg: '#A54D00',
    solid: '#FF9F0A',
    glow: 'rgba(255,159,10,.50)',
    live: true,
  },
  red: { bg: 'rgba(255,59,48,.12)', fg: '#C4140B', solid: '#FF453A', glow: 'rgba(255,69,58,.45)' },
  gray: {
    bg: 'rgba(118,118,128,.13)',
    fg: '#4A4A50',
    solid: '#9A9AA2',
    glow: 'rgba(118,118,128,.30)',
  },
};
// `dot` is the solid hue (status dots, rail markers)
Object.values(tones).forEach((tone) => {
  tone.dot = tone.solid;
});
// Older names, so existing components keep working
tones.neutral = tones.gray;
tones.info = tones.blue;
tones.warning = tones.orange;
tones.success = tones.green;
tones.error = tones.red;
tones.special = tones.blue;

// Timetable blocks are tinted by SUBJECT (prefix of the course code)
export const subjects = {
  CSEN: { bg: 'rgba(226,0,26,.14)', fg: '#B8001A', solid: '#E2001A' },
  DMET: { bg: 'rgba(255,194,14,.20)', fg: '#7A5300', solid: '#FFC20E' },
  MATH: { bg: 'rgba(20,190,170,.16)', fg: '#0B6E62', solid: '#10A38C' },
  OTHER: { bg: 'rgba(232,88,120,.14)', fg: '#A12D4A', solid: '#E85878' },
};
export const subjectFor = (code = '') => subjects[String(code).split(' ')[0]] ?? subjects.OTHER;

// Timetables colour every session by its TYPE, solid, the same everywhere (Home "This week",
// My schedule, the Welcome page): lecture red, tutorial rose, lab gold
export const sessionTones = {
  LECTURE: { bg: '#E2001A', fg: '#FFFFFF', dot: '#FFFFFF' },
  TUTORIAL: { bg: '#F5A3AD', fg: '#7D0011', dot: '#B8001A' },
  LAB: { bg: '#FFC20E', fg: '#5A3D00', dot: '#7A5300' },
};
export const sessionTone = (type) => sessionTones[type] ?? sessionTones.LECTURE;
// Older name for SlotBlock
export const slotTones = sessionTones;

export const shadows = {
  xs: '0 1px 2px rgba(20,20,20,.04)',
  sm: '0 4px 14px rgba(30,40,80,.06)',
  md: '0 10px 30px rgba(30,40,80,.08)',
  lg: '0 30px 60px rgba(30,40,80,.16)',
  glow: '0 0 0 4px rgba(226,0,26,.15)',
  ink: '0 8px 20px rgba(0,0,0,.18)', // primary (ink) button
  ember: '0 12px 32px rgba(255,194,14,.45), 0 0 40px rgba(255,194,14,.25)', // gold halo
};

export const radius = {
  pill: 9999, // buttons, tags, chips, search
  hero: 28,
  card: 24,
  dialog: 24,
  rail: 22,
  sheet: 20,
  tile: 14,
  control: 14,
  nav: 10,
  block: 10,
};

// The glass recipe (handoff README). Cards, the rail, page sections.
const glassFill = {
  background:
    'linear-gradient(135deg, rgba(255,255,255,.58), rgba(255,255,255,.18) 50%, rgba(255,255,255,.40))',
  backdropFilter: 'blur(30px) saturate(240%) brightness(1.04)',
  WebkitBackdropFilter: 'blur(30px) saturate(240%) brightness(1.04)',
  border: '1px solid #FFFFFF',
};
export const glassInset =
  'inset 0 1px 0 rgba(255,255,255,.95), inset 1px 0 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(255,255,255,.3), inset 0 0 28px rgba(255,255,255,.28)';
export const glass = {
  card: { ...glassFill, boxShadow: `${glassInset}, 0 14px 40px rgba(20,20,20,.08)` },
  // Search box, filter selects, small floating controls
  pill: {
    background: 'linear-gradient(140deg, rgba(255,255,255,.7), rgba(255,255,255,.35))',
    backdropFilter: 'blur(24px) saturate(200%)',
    WebkitBackdropFilter: 'blur(24px) saturate(200%)',
    border: '1px solid rgba(255,255,255,.65)',
    boxShadow: 'inset 0 1px 1px rgba(255,255,255,.9), 0 4px 14px rgba(30,40,80,.06)',
  },
  // A tile inside a card
  tile: {
    background: 'rgba(255,255,255,.5)',
    border: '1px solid rgba(255,255,255,.9)',
    boxShadow: 'none',
  },
  // Drawers, ⌘K, dialogs, menus: frosted and floating
  sheet: {
    background: 'rgba(255,255,255,.82)',
    backdropFilter: 'blur(40px) saturate(180%)',
    WebkitBackdropFilter: 'blur(40px) saturate(180%)',
    border: '1px solid rgba(255,255,255,.85)',
    boxShadow: `${glassInset}, 0 30px 60px rgba(30,40,80,.18)`,
  },
  scrim: 'rgba(20,20,30,.15)',
};

// Liquid glass, FLAT (2D): the app's surfaces (cards, the side rail, tables, states) and
// controls. A see-through white tint over a blur, with a hairline edge. No gloss, bevel, rim
// light, inner shadow or drop shadow: depth comes only from the blur and the tint. Spread into
// sx; `liquid.card` sets position: relative, so put your own `position` after the spread.
const liquidBlur = 'blur(20px) saturate(180%)';
const hairline = '1px solid rgba(17,17,17,.07)';
// Kept so older call sites still work; they now add nothing
export const liquidInset = '0 0 0 0 transparent';
export const liquid = {
  card: {
    position: 'relative',
    background: 'rgba(255,255,255,.58)',
    backdropFilter: liquidBlur,
    WebkitBackdropFilter: liquidBlur,
    border: hairline,
    boxShadow: 'none',
  },
  // A tile inside a card: a little whiter than the card
  tile: {
    position: 'relative',
    background: 'rgba(255,255,255,.66)',
    backdropFilter: 'blur(12px) saturate(160%)',
    WebkitBackdropFilter: 'blur(12px) saturate(160%)',
    border: hairline,
    boxShadow: 'none',
  },
  // A track or well (progress tracks, rail lines, empty timetable cells): a faint grey tint
  groove: {
    background: 'rgba(17,17,17,.05)',
    border: '1px solid rgba(17,17,17,.05)',
    boxShadow: 'none',
  },
  // Formerly gloss over coloured fills; now flat (a transparent layer, no inset shadow)
  gloss: 'linear-gradient(transparent, transparent)',
  glossInset: '0 0 0 0 transparent',
  // Formerly a gradient rim; renders nothing now
  rim: () => ({ content: 'none' }),
};

// Featured card / framed screenshot: a glowing red → gold edge (sx spread)
export const glowEdge = {
  border: '1px solid #FFFFFF',
  background: 'linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,255,255,.6))',
  boxShadow:
    '0 -1px 0 #FFFFFF, 0 -18px 60px rgba(226,0,26,.38), 12px -8px 50px rgba(255,194,14,.28), 0 50px 100px rgba(20,20,20,.20)',
};

export const focusRing = '0 0 0 4px rgba(226,0,26,.15)';

export const layout = {
  railWidth: 232,
  railCollapsedWidth: 68, // icons only: the page gets the rest of the width
  shellGap: 20, // padding around and between the rail and the page
  contentMaxWidth: 1320,
  // A full screen's height. Laptops shrink the whole app with CSS zoom (see theme/uiZoom.js)
  // and zoom shrinks 100vh with it, so divide the zoom back out.
  screenHeight: 'calc(100vh / var(--ui-zoom, 1))',
};

export const fontFamily =
  "'Geist Variable', 'Geist', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
// Display face for headlines (20px and up), -0.04 to -0.06em tracking
export const displayFamily = "'Sora Variable', 'Sora', " + fontFamily;
export const monoFamily =
  "'Geist Mono Variable', 'Geist Mono', ui-monospace, Menlo, Consolas, monospace";
