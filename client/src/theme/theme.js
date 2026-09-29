import { createTheme } from '@mui/material/styles';
import { focusRing, fontFamily, monoFamily, palette, radius, shadows } from './tokens';

// MUI needs 25 shadow levels; we only use a few distinct ones.
const muiShadows = [
  'none',
  shadows.xs,
  shadows.sm,
  shadows.sm,
  shadows.md,
  ...Array(20).fill(shadows.lg),
];

// Every pressable thing sinks slightly when clicked: the app's signature micro-interaction.
const press = {
  transition:
    'transform 120ms cubic-bezier(0.2, 0, 0, 1), background-color 160ms, border-color 160ms, box-shadow 200ms, color 160ms',
  '&:active': { transform: 'scale(0.97)' },
};

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      ...palette.ink,
      main: palette.ink[900],
      light: palette.ink[700],
      dark: '#000000',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: palette.accent[500],
      light: palette.accent[300],
      dark: palette.accent[700],
      contrastText: '#FFFFFF',
    },
    accent: { ...palette.accent, main: palette.accent[500] },
    next: { main: palette.next.main, contrastText: palette.next.text },
    success: { main: palette.success },
    warning: { main: palette.warning },
    error: { main: palette.error },
    info: { main: palette.info },
    grey: palette.ink,
    background: { default: palette.background, paper: palette.paper },
    divider: palette.divider,
    text: {
      primary: palette.text.primary,
      secondary: palette.text.secondary,
      disabled: palette.text.disabled,
    },
  },

  typography: {
    fontFamily,
    h1: { fontSize: '3.25rem', lineHeight: 1.04, fontWeight: 600, letterSpacing: '-0.045em' },
    h2: { fontSize: '2.75rem', lineHeight: 1.06, fontWeight: 600, letterSpacing: '-0.04em' },
    h3: { fontSize: '2.375rem', lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.035em' },
    h4: { fontSize: '2rem', lineHeight: 1.12, fontWeight: 600, letterSpacing: '-0.035em' },
    h5: { fontSize: '1.375rem', lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.02em' },
    h6: { fontSize: '1rem', lineHeight: 1.4, fontWeight: 600, letterSpacing: '-0.01em' },
    subtitle1: { fontSize: '1rem', lineHeight: 1.5, fontWeight: 500 },
    subtitle2: { fontSize: '0.875rem', lineHeight: 1.45, fontWeight: 600 },
    body1: { fontSize: '0.9375rem', lineHeight: 1.6 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem', lineHeight: 1.35, fontWeight: 500 },
    overline: {
      fontFamily: monoFamily,
      fontSize: '0.6875rem',
      lineHeight: 1.6,
      fontWeight: 500,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    },
    // Codes, rooms, times, IDs: <Typography variant="mono">CSEN 301 · H14 · 08:15</Typography>
    mono: { fontFamily: monoFamily, fontSize: '0.8125rem', fontWeight: 500, letterSpacing: '0' },
    button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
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
      enteringScreen: 240,
      leavingScreen: 160,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: {
          WebkitFontSmoothing: 'antialiased',
          MozOsxFontSmoothing: 'grayscale',
          textRendering: 'optimizeLegibility',
        },
        body: { backgroundColor: palette.background, fontFeatureSettings: '"ss01"' },
        '::selection': { backgroundColor: palette.accent[100] },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [tabindex]:focus-visible':
          { outline: 'none', boxShadow: focusRing },
        '*::-webkit-scrollbar': { width: 10, height: 10 },
        '*::-webkit-scrollbar-thumb': {
          backgroundColor: palette.ink[200],
          borderRadius: 999,
          border: `2px solid ${palette.background}`,
        },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { transitionDuration: '0.01ms !important' },
        },
      },
    },
    MuiTypography: {
      defaultProps: { variantMapping: { mono: 'span' } },
    },
    MuiButtonBase: {
      defaultProps: { disableRipple: true },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          ...press,
          borderRadius: radius.pill,
          paddingInline: 20,
          whiteSpace: 'nowrap',
        },
        sizeSmall: { minHeight: 34, paddingInline: 14, fontSize: '0.8125rem' },
        sizeMedium: { minHeight: 44 },
        sizeLarge: { minHeight: 52, paddingInline: 24, fontSize: '0.9375rem' },
        containedPrimary: {
          overflow: 'hidden',
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background:
              'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.22) 50%, transparent 70%)',
            transform: 'translateX(-110%)',
          },
          '&:hover': { backgroundColor: palette.ink[800], boxShadow: shadows.ink },
          '&:hover::after': {
            transform: 'translateX(110%)',
            transition: 'transform 700ms cubic-bezier(0.2, 0, 0, 1)',
          },
          '@media (prefers-reduced-motion: reduce)': { '&::after': { display: 'none' } },
        },
        outlined: {
          backgroundColor: palette.paper,
          borderColor: palette.ink[200],
          color: palette.text.primary,
          '&:hover': { borderColor: palette.ink[300], backgroundColor: palette.ink[50] },
        },
        text: {
          color: palette.ink[700],
          '&:hover': { backgroundColor: palette.ink[50] },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          ...press,
          borderRadius: 12,
          '&:hover': { backgroundColor: palette.ink[50] },
        },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { rounded: { borderRadius: radius.card } },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: {
          borderRadius: radius.card,
          borderColor: palette.divider,
          boxShadow: shadows.xs,
        },
      },
    },
    MuiCardContent: {
      styleOverrides: { root: { padding: 22, '&:last-child': { paddingBottom: 22 } } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          border: `1px solid ${palette.divider}`,
          boxShadow: shadows.lg,
          marginTop: 6,
        },
        list: { padding: 6 },
      },
    },
    MuiPopover: {
      styleOverrides: {
        paper: { borderRadius: 18, border: `1px solid ${palette.divider}`, boxShadow: shadows.lg },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          minHeight: 40,
          fontSize: '0.875rem',
          '&:hover': { backgroundColor: palette.ink[50] },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: { borderRadius: radius.dialog, boxShadow: shadows.lg },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          '&:not(.MuiBackdrop-invisible)': {
            backgroundColor: 'rgba(11,11,18,0.32)',
            backdropFilter: 'blur(4px)',
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontSize: '1.25rem',
          fontWeight: 600,
          letterSpacing: '-0.02em',
          padding: '24px 28px 8px',
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: { root: { padding: '8px 28px' } },
    },
    MuiDialogActions: {
      styleOverrides: { root: { padding: '16px 28px 24px', gap: 8 } },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          backgroundColor: palette.paper,
          transition: 'box-shadow 160ms cubic-bezier(0.2, 0, 0, 1)',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.ink[300] },
          '&.Mui-focused': { boxShadow: focusRing },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: palette.accent[500],
            borderWidth: 1,
          },
        },
        input: { paddingBlock: 14 },
        inputSizeSmall: { paddingBlock: 9 },
        notchedOutline: { borderColor: palette.ink[200] },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          // Opt-in via `labelAbove` (theme/fieldProps.js)
          '&.label-above': {
            '& .MuiInputLabel-root': {
              position: 'static',
              transform: 'none',
              maxWidth: 'none',
              marginBottom: 8,
              fontSize: '0.8125rem',
              fontWeight: 600,
              lineHeight: 1.4,
              color: palette.text.primary,
              '&.Mui-focused': { color: palette.text.primary },
              '&.Mui-error': { color: palette.error },
              '&.Mui-disabled': { color: palette.text.disabled },
            },
            '& .MuiOutlinedInput-notchedOutline': { top: 0 },
            '& .MuiOutlinedInput-notchedOutline legend': { display: 'none' },
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: { root: { '&.Mui-focused': { color: palette.accent[700] } } },
    },
    MuiFormHelperText: {
      styleOverrides: { root: { marginInline: 4, minHeight: 20 } },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: palette.divider, padding: '15px 20px', fontSize: '0.875rem' },
        head: {
          fontFamily: monoFamily,
          fontSize: '0.6875rem',
          fontWeight: 500,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: palette.text.secondary,
          backgroundColor: palette.paper,
          whiteSpace: 'nowrap',
          paddingBlock: 14,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 140ms',
          '&.MuiTableRow-hover:hover': { backgroundColor: palette.ink[50] },
          '&:last-child td': { borderBottom: 0 },
        },
      },
    },
    MuiTableSortLabel: {
      styleOverrides: {
        root: { '&.Mui-active': { color: palette.text.primary } },
      },
    },
    MuiChip: {
      styleOverrides: { root: { borderRadius: radius.pill, fontWeight: 500 } },
    },
    MuiTooltip: {
      defaultProps: { arrow: true },
      styleOverrides: {
        tooltip: {
          backgroundColor: palette.ink[900],
          fontSize: '0.75rem',
          fontWeight: 500,
          borderRadius: 8,
          padding: '6px 10px',
        },
        arrow: { color: palette.ink[900] },
      },
    },
    MuiListItemButton: {
      styleOverrides: { root: { borderRadius: 12 } },
    },
    MuiLink: {
      defaultProps: { underline: 'hover' },
      styleOverrides: { root: { color: palette.accent.link, fontWeight: 500 } },
    },
    MuiAlert: {
      styleOverrides: { root: { borderRadius: radius.control, alignItems: 'center' } },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: { root: { borderRadius: 8, backgroundColor: palette.ink[100] } },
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
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 999, height: 8, backgroundColor: palette.ink[100] },
        bar: { borderRadius: 999, background: 'linear-gradient(90deg, #6B4BFF, #3B7BF6)' },
      },
    },
  },
});
