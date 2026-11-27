// Design tokens: "Liquid Glass" (AGENTS.md §7). The ONLY place raw colours, shadows, radii and
// fonts live. Calm, glassy surfaces over a soft colour field: ink and greys carry the interface,
// blue is the only action colour, the blue → violet gradient marks progress, status tones are
// for state only.
//
// Token NAMES are stable (pages use 'grey.50', 'accent.700', tones.success, glass.card,
// liquid.card, sessionTone() …); only the values change between looks.

export const palette = {
  // Ink & neutrals: text, primary buttons, hover fills (theme: primary.* and grey.*)
  ink: {
    50: '#F5F5F7',
    100: '#EDEDF0',
    200: '#E2E2E6',
    300: '#D1D1D6',
    400: '#A1A1A6',
    500: '#86868B',
    600: '#6E6E73',
    700: '#3A3A3C',
    800: '#2C2C2E',
    900: '#1D1D1F',
  },
  // Accent: blue, the only action colour (focus, links, unread, current step)
  accent: {
    50: '#EBF4FF',
    100: '#D6E9FF',
    200: '#ADD3FF',
    300: '#7DBAFF',
    500: '#0A84FF',
    600: '#0A6FD8',
    700: '#0058B8',
    link: '#0066CC',
    linkHover: '#004499',
  },
  // Violet: the gradient partner, and the highlight on dark (ink) cards. Named "ember" because
  // pages built in the warm look read it by that name; 700 is readable text on light.
  ember: { 50: '#F3EEFF', 100: '#E4DAFF', 300: '#C4B2FD', 500: '#A78BFA', 700: '#5B2FB8' },
  violet: '#7D5CF6',
  // "Up next" chip: a soft blue pill (kept for older components)
  next: { main: 'rgba(10,132,255,0.12)', text: '#0058B8' },
  background: '#ECEEF6',
  paper: '#FFFFFF',
  divider: 'rgba(0,0,0,0.06)',
  text: { primary: '#1D1D1F', secondary: '#6E6E73', disabled: '#A1A1A6', muted: '#86868B' },
  success: '#1F7A3A',
  successSolid: '#28A745',
  warning: '#A54D00',
  error: '#D70015',
  errorBorder: '#FF453A',
  info: '#0058B8',
};

// Progress / "current" gradient: bars, completed steps, the avatar ring, one highlighted phrase
export const liveGradient =
  'var(--advisa-progress-fill, linear-gradient(90deg, #0A84FF 0%, #7D5CF6 100%))';
export const liveTextGradient = 'linear-gradient(90deg, #0A84FF 0%, #7D5CF6 100%)';
export const inkGradient = 'linear-gradient(160deg, #3A3A3C 0%, #1D1D1F 60%)';

export const gradient = {
  progress: liveGradient,
  ring: 'var(--advisa-progress-fill, conic-gradient(from 0deg, #0A84FF, #7D5CF6, #14B8A6, #0A84FF))',
  // The one main-action card on a page: blue deepening into violet
  hero: 'linear-gradient(135deg, #0A84FF 0%, #5B5BE6 55%, #5B2FB8 100%)',
  // Edge for featured cards and framed screenshots (border-box trick, see glowEdge)
  edge: 'linear-gradient(120deg, #0A84FF 0%, #7D5CF6 60%, #14B8A6 100%)',
  // Kept for older components: a narrow vertical blue → violet streak
  aurora:
    'linear-gradient(180deg, rgba(10,132,255,0) 0%, rgba(10,132,255,.85) 30%, #7D5CF6 70%, #FFFFFF 100%)',
  // Soft glow for card corners
  sunburst:
    'radial-gradient(circle, rgba(125,92,246,.35), rgba(125,92,246,.12) 45%, transparent 70%)',
  // The page's colour field (body background, fixed)
  page: [
    'radial-gradient(700px 520px at 6% 0%, rgba(90,150,255,.42), transparent 62%)',
    'radial-gradient(640px 520px at 100% 8%, rgba(190,120,255,.34), transparent 62%)',
    'radial-gradient(760px 600px at 70% 110%, rgba(60,210,190,.30), transparent 62%)',
    'radial-gradient(520px 420px at 0% 100%, rgba(255,170,110,.26), transparent 62%)',
  ].join(', '),
};

// Faint dot grid behind glows; use as backgroundImage + backgroundSize
export const dotGrid = {
  backgroundImage: 'radial-gradient(rgba(17,17,17,.07) 1px, transparent 1.2px)',
  backgroundSize: '22px 22px',
};

// Status pills: the hue at ~12% behind its own dark text (StatusChip only).
// `glow` is the solid hue at low alpha (status dot halos, coloured shadows); `live` tones pulse.
export const tones = {
  green: {
    bg: 'rgba(52,199,89,.14)',
    fg: '#1F7A3A',
    solid: '#30D158',
    glow: 'rgba(48,209,88,.45)',
  },
  blue: {
    bg: 'rgba(10,132,255,.12)',
    fg: '#0058B8',
    solid: '#0A84FF',
    glow: 'rgba(10,132,255,.40)',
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
  CSEN: { bg: 'rgba(10,132,255,.16)', fg: '#0050A8', solid: '#0A84FF' },
  DMET: { bg: 'rgba(150,90,250,.17)', fg: '#5B2FB8', solid: '#8E5CF7' },
  MATH: { bg: 'rgba(20,190,170,.18)', fg: '#0B6E62', solid: '#14B8A6' },
  OTHER: { bg: 'rgba(255,149,0,.16)', fg: '#9A4A00', solid: '#FF9F0A' },
};
export const subjectFor = (code = '') => subjects[String(code).split(' ')[0]] ?? subjects.OTHER;

// Timetables colour every session by its TYPE, the same everywhere (Home "This week",
// My schedule, the Welcome page): lecture blue, tutorial violet, lab teal
export const sessionTones = {
  LECTURE: { bg: '#0A84FF', fg: '#FFFFFF', dot: '#FFFFFF' },
  TUTORIAL: { bg: '#CDBEFC', fg: '#3F1F99', dot: '#5B2FB8' },
  LAB: { bg: '#9BE6DA', fg: '#0B5A50', dot: '#0B6E62' },
};
export const sessionTone = (type) => sessionTones[type] ?? sessionTones.LECTURE;
// Older name for SlotBlock
export const slotTones = sessionTones;

export const shadows = {
  xs: '0 1px 2px rgba(30,40,80,.04)',
  sm: '0 4px 14px rgba(30,40,80,.06)',
  md: '0 14px 34px rgba(30,40,80,.10)',
  lg: '0 30px 60px rgba(30,40,80,.18)',
  glow: '0 0 0 4px rgba(10,132,255,.15)',
  ink: '0 8px 20px rgba(0,0,0,.16)', // primary (ink) button
  ember: '0 12px 32px rgba(125,92,246,.35), 0 0 40px rgba(125,92,246,.20)', // violet halo
};

export const radius = {
  pill: 999, // buttons, tags, chips, search
  hero: 28,
  card: 24,
  dialog: 24,
  rail: 22,
  sheet: 20,
  tile: 14,
  control: 12,
  nav: 10,
  block: 9,
};

// Glass recipes. Never nest more than two glass levels.
export const glassInset =
  'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28)';
export const glass = {
  // Cards, the rail, page sections
  card: {
    background:
      'var(--advisa-decoration-fill, linear-gradient(140deg, rgba(255,255,255,.58), rgba(255,255,255,.18) 55%, rgba(255,255,255,.34)))',
    backdropFilter: 'blur(12px) saturate(160%)',
    WebkitBackdropFilter: 'blur(12px) saturate(160%)',
    border: '1px solid rgba(255,255,255,.65)',
    boxShadow: `${glassInset}, 0 10px 30px rgba(30,40,80,.06)`,
  },
  // Search box, filter selects, small floating controls
  pill: {
    background:
      'var(--advisa-decoration-fill, linear-gradient(140deg, rgba(255,255,255,.7), rgba(255,255,255,.35)))',
    backdropFilter: 'blur(12px) saturate(160%)',
    WebkitBackdropFilter: 'blur(12px) saturate(160%)',
    border: '1px solid rgba(255,255,255,.8)',
    boxShadow: 'inset 0 1px 1px rgba(255,255,255,.9), 0 4px 14px rgba(30,40,80,.06)',
  },
  // A tile inside a card
  tile: {
    background: 'rgba(255,255,255,.55)',
    border: '1px solid rgba(255,255,255,.9)',
    boxShadow: 'inset 0 1px 1px rgba(255,255,255,.95)',
  },
  // Drawers, ⌘K, dialogs, menus: denser, with a deep shadow so it reads above cards
  sheet: {
    background: 'rgba(255,255,255,.76)',
    backdropFilter: 'blur(20px) saturate(160%)',
    WebkitBackdropFilter: 'blur(20px) saturate(160%)',
    border: '1px solid rgba(255,255,255,.85)',
    boxShadow: `${glassInset}, 0 30px 60px rgba(30,40,80,.18)`,
  },
  scrim: 'rgba(20,20,30,.14)',
};

// `liquid` is the name the redesigned pages use for their surfaces. It is the same Liquid Glass
// as `glass` above (frosted, bright rim, soft shadow). `liquid.card` sets position: relative, so
// put your own `position` after the spread.
export const liquidInset = glassInset;
export const liquid = {
  card: { position: 'relative', ...glass.card },
  // A tile inside a card
  tile: { position: 'relative', ...glass.tile },
  // A track or well (progress tracks, rail lines, empty timetable cells): a faint grey tint
  groove: {
    background: 'rgba(60,60,80,.06)',
    border: '1px solid rgba(255,255,255,.5)',
    boxShadow: 'none',
  },
  gloss:
    'var(--advisa-decoration-fill, linear-gradient(180deg, rgba(255,255,255,.28), rgba(255,255,255,0) 55%))',
  glossInset: 'inset 0 1px 0 rgba(255,255,255,.5)',
  rim: () => ({ content: 'none' }),
};

// Featured card / framed screenshot: a soft blue → violet glow at the edge (sx spread)
export const glowEdge = {
  border: '1px solid #FFFFFF',
  background:
    'var(--advisa-decoration-fill, linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,255,255,.6)))',
  boxShadow:
    '0 -1px 0 #FFFFFF, 0 -18px 60px rgba(10,132,255,.28), 12px -8px 50px rgba(125,92,246,.22), 0 50px 100px rgba(30,40,80,.18)',
};

export const focusRing = '0 0 0 4px rgba(10,132,255,.15)';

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
// Headlines use the same face as the text: Geist for everything (AGENTS.md §7.1). Kept as its
// own name because pages ask for it.
export const displayFamily = fontFamily;
export const monoFamily =
  "'Geist Mono Variable', 'Geist Mono', ui-monospace, Menlo, Consolas, monospace";
