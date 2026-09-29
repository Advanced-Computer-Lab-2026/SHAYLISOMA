// Design tokens: "Grid & Rail, monochrome edition" (AGENTS.md §7).
// The ONLY place raw colours, shadows, radii and fonts live. Every text/background pair
// used here was checked against WCAG AA (≥ 4.5:1; the gradient only on text ≥ 24px).

export const palette = {
  // Ink: primary actions, active navigation, headings
  ink: {
    50: '#F4F4F7',
    100: '#EBEBF0',
    200: '#DCDCE4',
    300: '#C6C6D2',
    400: '#8A8AA0',
    500: '#6B6B80',
    600: '#4A4A5E',
    700: '#2A2A3A',
    800: '#1C1C28',
    900: '#0B0B12',
  },
  // Accent: the "live" colour. Current step, today, highlights. Use sparingly.
  accent: {
    50: '#F3F0FF',
    100: '#E7E1FF',
    200: '#CFC4FF',
    300: '#AE9BFF',
    500: '#6B4BFF',
    600: '#5534F0',
    700: '#4B32D6',
    link: '#3D3DB8',
  },
  // Next: the single "do this next" accent (Up next chips, key highlights)
  next: { main: '#D4F56A', text: '#1A2104' },
  background: '#F3F3F6',
  paper: '#FFFFFF',
  divider: '#E6E6EC',
  text: { primary: '#111118', secondary: '#4A4A5E', disabled: '#8A8AA0', muted: '#6B6B80' },
  success: '#15803D',
  warning: '#B45309',
  error: '#B91C1C',
  info: '#1D4ED8',
};

export const liveGradient = 'linear-gradient(135deg, #7C5CFF 0%, #3B82F6 100%)';
export const liveTextGradient = 'linear-gradient(90deg, #6B4BFF 0%, #3B7BF6 100%)';
export const inkGradient = 'linear-gradient(160deg, #23233A 0%, #0B0B12 60%)';

// Soft status pills (§7.4): tinted background, dark text of the same hue, strong dot.
export const tones = {
  neutral: { bg: '#F1F1F5', fg: '#3A3A4C', dot: '#6B6B80' },
  info: { bg: '#DBEAFE', fg: '#1E40AF', dot: '#2563EB' },
  warning: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706' },
  success: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A' },
  error: { bg: '#FEE2E2', fg: '#991B1B', dot: '#DC2626' },
  special: { bg: '#EDE9FE', fg: '#5B21B6', dot: '#7C3AED' },
};

// Timetable blocks (SlotBlock / weekly schedule)
export const slotTones = {
  LECTURE: { bg: '#E0E7FF', fg: '#312E81', dot: '#4F46E5' },
  TUTORIAL: { bg: '#CCFBF1', fg: '#134E4A', dot: '#0F766E' },
  LAB: { bg: '#EDE9FE', fg: '#4C1D95', dot: '#7C3AED' },
};

export const shadows = {
  xs: '0 1px 2px rgba(17,17,24,.04)',
  sm: '0 1px 3px rgba(17,17,24,.06), 0 1px 2px rgba(17,17,24,.03)',
  md: '0 12px 28px -12px rgba(17,17,24,.16)',
  lg: '0 28px 64px -24px rgba(17,17,24,.28)',
  glow: '0 0 0 6px rgba(124,92,255,.16)',
  ink: '0 12px 24px -12px rgba(11,11,18,.7)',
};

export const radius = { control: 14, card: 22, dialog: 26, pill: 999 };

export const focusRing = '0 0 0 3px rgba(107,75,255,.28)';

export const layout = {
  railWidth: 88,
  topBarHeight: 76,
  contentMaxWidth: 1320,
};

export const fontFamily =
  "'Geist Variable', 'Geist', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
export const monoFamily =
  "'Geist Mono Variable', 'Geist Mono', ui-monospace, 'SFMono-Regular', Consolas, monospace";
