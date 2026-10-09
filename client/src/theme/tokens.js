// Design tokens: "Liquid Glass" (AGENTS.md §7). The ONLY place raw colours, shadows, radii and
// fonts live. Calm, glassy surfaces over a soft colour field: ink and greys carry the interface,
// blue is the only action colour, status tones are for state only.
//
// Token NAMES are stable (teammates' pages use 'grey.50', 'accent.700', tones.success …);
// only the values changed from the previous "Grid & Rail" look.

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
  violet: '#7D5CF6', // gradient partner only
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
export const liveGradient = 'linear-gradient(90deg, #0A84FF 0%, #7D5CF6 100%)';
export const liveTextGradient = 'linear-gradient(90deg, #0A84FF 0%, #7D5CF6 100%)';
export const inkGradient = 'linear-gradient(160deg, #3A3A3C 0%, #1D1D1F 60%)';

export const gradient = {
  progress: liveGradient,
  ring: 'conic-gradient(from 0deg, #0A84FF, #7D5CF6, #14B8A6, #0A84FF)',
  // The page's colour field (body background, fixed)
  page: [
    'radial-gradient(700px 520px at 6% 0%, rgba(90,150,255,.42), transparent 62%)',
    'radial-gradient(640px 520px at 100% 8%, rgba(190,120,255,.34), transparent 62%)',
    'radial-gradient(760px 600px at 70% 110%, rgba(60,210,190,.30), transparent 62%)',
    'radial-gradient(520px 420px at 0% 100%, rgba(255,170,110,.26), transparent 62%)',
  ].join(', '),
};

// Status pills: soft background + dark text of the same hue (StatusChip is the only user)
export const tones = {
  green: { bg: 'rgba(52,199,89,.14)', fg: '#1F7A3A', solid: '#30D158' },
  blue: { bg: 'rgba(10,132,255,.12)', fg: '#0058B8', solid: '#0A84FF' },
  orange: { bg: 'rgba(255,149,0,.15)', fg: '#A54D00', solid: '#FF9F0A' },
  red: { bg: 'rgba(255,59,48,.12)', fg: '#C4140B', solid: '#FF453A' },
  gray: { bg: 'rgba(118,118,128,.13)', fg: '#4A4A50', solid: 'rgba(118,118,128,.45)' },
};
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

// Kept for SlotBlock (Lecture / Tutorial / Lab when no course code is known)
export const slotTones = {
  LECTURE: { bg: subjects.CSEN.bg, fg: subjects.CSEN.fg, dot: subjects.CSEN.solid },
  TUTORIAL: { bg: subjects.DMET.bg, fg: subjects.DMET.fg, dot: subjects.DMET.solid },
  LAB: { bg: subjects.MATH.bg, fg: subjects.MATH.fg, dot: subjects.MATH.solid },
};

export const shadows = {
  xs: '0 1px 2px rgba(30,40,80,.04)',
  sm: '0 4px 14px rgba(30,40,80,.06)',
  md: '0 14px 34px rgba(30,40,80,.10)',
  lg: '0 30px 60px rgba(30,40,80,.18)',
  glow: '0 0 0 4px rgba(10,132,255,.15)',
  ink: '0 8px 20px rgba(0,0,0,.16)',
};

export const radius = {
  pill: 999,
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
const rim =
  'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28)';
export const glass = {
  // Cards, the rail, page sections
  card: {
    background:
      'linear-gradient(140deg, rgba(255,255,255,.52), rgba(255,255,255,.14) 55%, rgba(255,255,255,.30))',
    backdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
    WebkitBackdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
    border: '1px solid rgba(255,255,255,.65)',
    boxShadow: `${rim}, 0 10px 30px rgba(30,40,80,.06)`,
  },
  // Search box, filter selects, small floating controls
  pill: {
    background: 'linear-gradient(140deg, rgba(255,255,255,.7), rgba(255,255,255,.35))',
    backdropFilter: 'blur(24px) saturate(200%)',
    WebkitBackdropFilter: 'blur(24px) saturate(200%)',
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
    backdropFilter: 'blur(40px) saturate(180%)',
    WebkitBackdropFilter: 'blur(40px) saturate(180%)',
    border: '1px solid rgba(255,255,255,.85)',
    boxShadow: `${rim}, 0 30px 60px rgba(30,40,80,.18)`,
  },
  scrim: 'rgba(20,20,30,.14)',
};

export const focusRing = '0 0 0 4px rgba(10,132,255,.15)';

export const layout = {
  railWidth: 220,
  shellGap: 16, // padding around and between the rail and the page
  contentMaxWidth: 1320,
  // A full screen's height. Laptops shrink the whole app with CSS zoom (see uiZoom in theme.js)
  // and zoom shrinks 100vh with it, so divide the zoom back out.
  screenHeight: 'calc(100vh / var(--ui-zoom, 1))',
};

export const fontFamily =
  "'Geist Variable', 'Geist', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', 'Segoe UI', Arial, sans-serif";
export const monoFamily =
  "'Geist Mono Variable', 'Geist Mono', ui-monospace, Menlo, Consolas, monospace";
