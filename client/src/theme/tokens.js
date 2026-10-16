// Design tokens: "Aurora" (AGENTS.md §7), a light take on Huly's style. The ONLY place raw
// colours, shadows, radii and fonts live. Calm linen and white surfaces with hairline borders
// carry the interface; Electric Iris is the action colour, Ember is warm punctuation (dots,
// glows, gradient stops), and the iris→ember aurora appears once per page.
//
// Token NAMES are stable (teammates' pages use 'grey.50', 'accent.700', tones.success,
// glass.card …); only the values changed from the previous "Liquid Glass" look.

export const palette = {
  // Ink & neutrals: text, hairlines, hover fills (theme: grey.*)
  ink: {
    50: '#F6F6F8',
    100: '#EEEEF1',
    200: '#E5E5E7',
    300: '#D1D1D6',
    400: '#A9A9AA',
    500: '#95979E',
    600: '#6B6C6D',
    700: '#303236',
    800: '#17181B',
    900: '#050506',
  },
  // Electric Iris: the action colour (buttons, focus, links, active nav, unread)
  // 600 fills buttons (white text passes 4.5:1); 500 is the bright brand tone for glows
  accent: {
    50: '#EEF3FC',
    100: '#DCE6F8',
    200: '#B9CDF1',
    300: '#8FB0E7',
    500: '#5683DA',
    600: '#4A72C4',
    700: '#3B5DA6',
    link: '#3B5DA6',
    linkHover: '#2C4A88',
  },
  // Ember Pulse: warm punctuation only (never text on white: too light)
  ember: { 50: '#FFF1EC', 100: '#FFE0D5', 300: '#FFB59C', 500: '#FF8964', 700: '#B4532F' },
  violet: '#8B6CE0', // aurora haze only
  // "Up next" chip: a soft iris pill (kept for older components)
  next: { main: 'rgba(86,131,218,0.12)', text: '#3B5DA6' },
  background: '#F6F6F8',
  paper: '#FFFFFF',
  divider: '#E5E5E7',
  text: { primary: '#050506', secondary: '#4A4B50', disabled: '#A9A9AA', muted: '#6B6C6D' },
  success: '#1B6E3E',
  successSolid: '#22A05A',
  warning: '#A3462A',
  error: '#C4251C',
  errorBorder: '#E5484D',
  info: '#3B5DA6',
};

// Iris → ember: progress bars, the current step, the avatar ring, one highlighted phrase
export const liveGradient = 'linear-gradient(90deg, #5683DA 0%, #FF8964 100%)';
export const liveTextGradient = 'linear-gradient(90deg, #4A72C4 0%, #E0683F 100%)';
export const inkGradient = 'linear-gradient(160deg, #303236 0%, #050506 60%)';

export const gradient = {
  progress: liveGradient,
  ring: 'conic-gradient(from 0deg, #5683DA, #FF8964, #FFDA9F, #5683DA)',
  // Glowing edge for featured cards and framed screenshots (border-box trick, see glowEdge)
  edge: 'linear-gradient(120deg, #5683DA 0%, #8B6CE0 45%, #FF8964 100%)',
  // The aurora beam: once per page (hero only), a narrow vertical streak
  aurora:
    'linear-gradient(180deg, rgba(86,131,218,0) 0%, rgba(86,131,218,.85) 30%, #FF8964 70%, #FFFFFF 100%)',
  // Warm sunburst for card-corner glows
  sunburst: 'radial-gradient(circle, rgba(255,170,129,.55), rgba(255,218,159,.25) 45%, transparent 70%)',
  // The page's calm field (body background, fixed): linen with a faint iris/ember haze up top
  page: [
    'radial-gradient(900px 480px at 82% -12%, rgba(86,131,218,.12), transparent 62%)',
    'radial-gradient(640px 380px at 100% 0%, rgba(255,137,100,.10), transparent 60%)',
  ].join(', '),
};

// Faint dot grid behind glows (Huly's texture); use as backgroundImage + backgroundSize
export const dotGrid = {
  backgroundImage: 'radial-gradient(rgba(5,5,6,.07) 1px, transparent 1.2px)',
  backgroundSize: '22px 22px',
};

// Status pills: Huly tag style, the hue at ~12% behind its own dark text (StatusChip only)
export const tones = {
  green: { bg: 'rgba(34,160,90,.12)', fg: '#1B6E3E', solid: '#22A05A' },
  blue: { bg: 'rgba(86,131,218,.13)', fg: '#3B5DA6', solid: '#5683DA' },
  orange: { bg: 'rgba(255,137,100,.17)', fg: '#A3462A', solid: '#FF8964' },
  red: { bg: 'rgba(229,72,77,.12)', fg: '#B42318', solid: '#E5484D' },
  gray: { bg: 'rgba(107,108,109,.12)', fg: '#4A4B50', solid: 'rgba(107,108,109,.45)' },
};
// Older names, so existing components keep working
tones.neutral = tones.gray;
tones.info = tones.blue;
tones.warning = tones.orange;
tones.success = tones.green;
tones.error = tones.red;
tones.special = tones.blue;

// Timetable blocks are tinted by SUBJECT (prefix of the course code): soft pastels in the
// iris/ember family so a week stays easy to scan
export const subjects = {
  CSEN: { bg: 'rgba(86,131,218,.14)', fg: '#2F4F93', solid: '#5683DA' },
  DMET: { bg: 'rgba(139,108,224,.14)', fg: '#4F37A3', solid: '#8B6CE0' },
  MATH: { bg: 'rgba(38,166,154,.14)', fg: '#15625A', solid: '#26A69A' },
  OTHER: { bg: 'rgba(255,137,100,.16)', fg: '#963E21', solid: '#FF8964' },
};
export const subjectFor = (code = '') => subjects[String(code).split(' ')[0]] ?? subjects.OTHER;

// Kept for SlotBlock (Lecture / Tutorial / Lab when no course code is known)
export const slotTones = {
  LECTURE: { bg: subjects.CSEN.bg, fg: subjects.CSEN.fg, dot: subjects.CSEN.solid },
  TUTORIAL: { bg: subjects.DMET.bg, fg: subjects.DMET.fg, dot: subjects.DMET.solid },
  LAB: { bg: subjects.MATH.bg, fg: subjects.MATH.fg, dot: subjects.MATH.solid },
};

// Borders do most of the elevation work; shadows stay faint
export const shadows = {
  xs: '0 1px 2px rgba(16,24,40,.04)',
  sm: '0 4px 6px rgba(16,24,40,.05)',
  md: '0 4px 16px rgba(16,24,40,.08)',
  lg: '0 6px 25px rgba(16,24,40,.12)',
  glow: '0 0 0 4px rgba(86,131,218,.18)',
  ink: '0 6px 18px rgba(74,114,196,.28)', // primary button: an iris glow, not a grey drop
  ember: '0 0 24px rgba(255,137,100,.45)', // the hero call-to-action's warm halo
};

export const radius = {
  pill: 9999, // buttons, tags, chips, search: pill-first
  hero: 24,
  card: 12,
  dialog: 16,
  rail: 20,
  sheet: 14,
  tile: 10,
  control: 10,
  nav: 9999,
  block: 8,
};

// Surface recipes. The names are from the glass era; they are now solid light surfaces with
// hairline borders (Huly prefers borders and contrast to drop shadows).
const hairline = '1px solid #E5E5E7';
export const glass = {
  // Cards, the rail, page sections
  card: { background: '#FFFFFF', border: hairline, boxShadow: shadows.xs },
  // Search box, filter selects, small floating controls
  pill: { background: '#FFFFFF', border: hairline, boxShadow: shadows.xs },
  // A tile inside a card
  tile: { background: '#F6F6F8', border: '1px solid #EEEEF1', boxShadow: 'none' },
  // Drawers, ⌘K, dialogs, menus: they float, so they keep a soft shadow
  sheet: { background: '#FFFFFF', border: hairline, boxShadow: shadows.lg },
  scrim: 'rgba(9,10,12,.32)',
};

// Featured card / framed screenshot: a glowing iris→ember edge (sx spread)
export const glowEdge = {
  border: '1px solid transparent',
  background: `linear-gradient(#FFFFFF, #FFFFFF) padding-box, ${gradient.edge} border-box`,
  boxShadow: '0 10px 40px -12px rgba(86,131,218,.45), 0 10px 40px -18px rgba(255,137,100,.55)',
};

export const focusRing = '0 0 0 4px rgba(86,131,218,.22)';

export const layout = {
  railWidth: 228,
  shellGap: 16, // padding around and between the rail and the page
  contentMaxWidth: 1320,
  // A full screen's height. Laptops shrink the whole app with CSS zoom (see theme/uiZoom.js)
  // and zoom shrinks 100vh with it, so divide the zoom back out.
  screenHeight: 'calc(100vh / var(--ui-zoom, 1))',
};

export const fontFamily =
  "'Inter Variable', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";
// Display face for page titles and heroes only (28px and up), tight tracking
export const displayFamily = "'Sora Variable', 'Sora', " + fontFamily;
export const monoFamily =
  "'Geist Mono Variable', 'Geist Mono', ui-monospace, Menlo, Consolas, monospace";
