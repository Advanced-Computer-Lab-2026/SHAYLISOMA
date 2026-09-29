import { createTheme } from '@mui/material/styles';
import { fontFamily, focusRing, palette, radius, shadows } from './tokens';

// MUI needs 25 shadow levels; we only use 4 distinct ones.
const muiShadows = [
  'none',
  shadows.xs,
  shadows.sm,
  shadows.sm,
  shadows.md,
  ...Array(20).fill(shadows.lg),
];

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      ...palette.primary,
      main: palette.primary[700],
      light: palette.primary[500],
      dark: palette.primary[800],
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: palette.secondary.main,
      light: palette.secondary.light,
      dark: palette.secondary.dark,
      contrastText: '#FFFFFF',
    },
    success: { main: palette.success },
    warning: { main: palette.warning },
    error: { main: palette.error },
    info: { main: palette.info },
    grey: palette.neutral,
    background: { default: palette.background, paper: palette.paper },
    divider: palette.divider,
    text: palette.text,
  },

  typography: {
    fontFamily,
    h4: { fontSize: '1.75rem', lineHeight: 36 / 28, fontWeight: 700, letterSpacing: '-0.02em' },
    h5: { fontSize: '1.375rem', lineHeight: 30 / 22, fontWeight: 600, letterSpacing: '-0.01em' },
    h6: { fontSize: '1.125rem', lineHeight: 26 / 18, fontWeight: 600 },
    subtitle1: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 500 },
    subtitle2: { fontSize: '0.875rem', lineHeight: 20 / 14, fontWeight: 600 },
    body1: { fontSize: '0.9375rem', lineHeight: 24 / 15 },
    body2: { fontSize: '0.875rem', lineHeight: 20 / 14 },
    caption: { fontSize: '0.75rem', lineHeight: 16 / 12, fontWeight: 500 },
    overline: {
      fontSize: '0.75rem',
      lineHeight: 20 / 12,
      fontWeight: 600,
      letterSpacing: '0.06em',
    },
    button: { textTransform: 'none', fontWeight: 600 },
  },

  shape: { borderRadius: radius.control },
  shadows: muiShadows,

  // Same timing as client/src/motion/tokens.js so MUI's own menus/dialogs match our motion
  transitions: {
    easing: {
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      easeOut: 'cubic-bezier(0.2, 0, 0, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    },
    duration: {
      shortest: 120,
      shorter: 150,
      short: 200,
      standard: 220,
      complex: 320,
      enteringScreen: 220,
      leavingScreen: 150,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: { WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
        body: { backgroundColor: palette.background },
        '::selection': { backgroundColor: palette.primary[100] },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [tabindex]:focus-visible':
          { outline: 'none', boxShadow: focusRing, borderRadius: radius.control },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: radius.control, paddingInline: 16, whiteSpace: 'nowrap' },
        sizeSmall: { minHeight: 32, paddingInline: 12 },
        sizeMedium: { minHeight: 40 },
        sizeLarge: { minHeight: 48, fontSize: '0.9375rem' },
        containedPrimary: { '&:hover': { backgroundColor: palette.primary[800] } },
        outlined: {
          borderColor: palette.neutral[300],
          '&:hover': { borderColor: palette.neutral[400] },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { borderRadius: radius.control } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { rounded: { borderRadius: radius.card } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: { borderRadius: radius.card, borderColor: palette.divider, boxShadow: shadows.xs },
      },
    },
    MuiCardContent: {
      styleOverrides: { root: { padding: 20, '&:last-child': { paddingBottom: 20 } } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { border: `1px solid ${palette.divider}`, boxShadow: shadows.lg, marginTop: 4 },
      },
    },
    MuiPopover: {
      styleOverrides: { paper: { border: `1px solid ${palette.divider}`, boxShadow: shadows.lg } },
    },
    MuiMenuItem: {
      styleOverrides: { root: { borderRadius: 6, marginInline: 6, fontSize: '0.875rem' } },
    },
    MuiDialog: {
      styleOverrides: { paper: { borderRadius: radius.card, boxShadow: shadows.lg } },
    },
    MuiDialogTitle: {
      styleOverrides: { root: { fontSize: '1.125rem', fontWeight: 600, padding: '20px 24px 8px' } },
    },
    MuiDialogActions: {
      styleOverrides: { root: { padding: '12px 24px 20px', gap: 8 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          backgroundColor: palette.paper,
          transition: 'box-shadow 150ms cubic-bezier(0.2, 0, 0, 1)',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.neutral[400] },
          '&.Mui-focused': { boxShadow: focusRing },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: palette.primary[500],
            borderWidth: 1,
          },
        },
        notchedOutline: { borderColor: palette.neutral[300] },
      },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { marginInline: 2, minHeight: 20 } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: palette.divider, padding: '14px 16px' },
        head: {
          fontWeight: 600,
          fontSize: '0.8125rem',
          color: palette.text.secondary,
          backgroundColor: palette.neutral[50],
          whiteSpace: 'nowrap',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.MuiTableRow-hover:hover': { backgroundColor: palette.primary[50] },
          '&:last-child td': { borderBottom: 0 },
        },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: radius.pill, fontWeight: 500 } },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: {
        tooltip: { backgroundColor: palette.neutral[900], fontSize: '0.75rem', borderRadius: 6 },
        arrow: { color: palette.neutral[900] },
      },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: radius.control } },
    },
    MuiLink: {
      defaultProps: { underline: 'hover' },
      styleOverrides: { root: { color: palette.primary[500], fontWeight: 500 } },
    },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: radius.control, alignItems: 'center' } },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: { root: { borderRadius: 6 } },
    },
    MuiAppBar: {
      defaultProps: { elevation: 0, color: 'inherit' },
    },
    MuiDrawer: {
      styleOverrides: { paper: { borderRight: `1px solid ${palette.divider}` } },
    },
    MuiBadge: {
      styleOverrides: { badge: { fontWeight: 600 } },
    },
  },
});
