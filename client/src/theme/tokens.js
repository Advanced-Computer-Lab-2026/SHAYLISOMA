// Design tokens (AGENTS.md §7.1). The ONLY place raw colours, shadows and radii live.
// Every text/background pair used here passes WCAG AA (≥ 4.5:1).

export const palette = {
  primary: {
    50: '#EEF3F9',
    100: '#D6E2F0',
    200: '#ADC4E0',
    300: '#7FA2CC',
    400: '#5A82BF',
    500: '#2F5F99',
    600: '#24497A',
    700: '#1E3A5F',
    800: '#162B47',
    900: '#0E1C2F',
  },
  secondary: { light: '#14B8A6', main: '#0F766E', dark: '#115E59', soft: '#CCFBF1' },
  neutral: {
    50: '#F9FAFB',
    100: '#F3F4F6',
    200: '#E5E7EB',
    300: '#D1D5DB',
    400: '#9CA3AF',
    500: '#6B7280',
    600: '#4B5563',
    700: '#374151',
    800: '#1F2937',
    900: '#111827',
  },
  background: '#F6F8FB',
  paper: '#FFFFFF',
  divider: '#E5E7EB',
  text: { primary: '#111827', secondary: '#4B5563', disabled: '#9CA3AF' },
  success: '#15803D',
  warning: '#B45309',
  error: '#B91C1C',
  info: '#1D4ED8',
};

export const brandGradient = 'linear-gradient(135deg, #1E3A5F 0%, #2F5F99 55%, #0F766E 100%)';

// Soft pills for statuses (§7.4): tinted background, dark text of the same hue, strong dot.
export const tones = {
  neutral: { bg: '#F3F4F6', fg: '#374151', dot: '#6B7280' },
  info: { bg: '#DBEAFE', fg: '#1E40AF', dot: '#2563EB' },
  warning: { bg: '#FEF3C7', fg: '#92400E', dot: '#D97706' },
  success: { bg: '#DCFCE7', fg: '#166534', dot: '#16A34A' },
  error: { bg: '#FEE2E2', fg: '#991B1B', dot: '#DC2626' },
  special: { bg: '#EDE9FE', fg: '#5B21B6', dot: '#7C3AED' },
};

// Weekly schedule blocks (Person 7/8 use these via WeeklySchedule)
export const slotTones = {
  LECTURE: { bg: '#D6E2F0', fg: '#162B47', border: '#1E3A5F' },
  TUTORIAL: { bg: '#CCFBF1', fg: '#115E59', border: '#0F766E' },
  LAB: { bg: '#EDE9FE', fg: '#5B21B6', border: '#7C3AED' },
};

export const shadows = {
  xs: '0 1px 2px rgba(16,24,40,.05)',
  sm: '0 1px 3px rgba(16,24,40,.08), 0 1px 2px rgba(16,24,40,.04)',
  md: '0 6px 16px -4px rgba(16,24,40,.10)',
  lg: '0 16px 40px -8px rgba(16,24,40,.18)',
};

export const radius = { control: 8, card: 12, pill: 999 };

export const focusRing = '0 0 0 3px rgba(47,95,153,.35)';

export const layout = {
  sidebarWidth: 256,
  topBarHeight: 64,
  contentMaxWidth: 1280,
};

export const fontFamily =
  "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
