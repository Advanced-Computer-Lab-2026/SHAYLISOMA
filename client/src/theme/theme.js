import { createTheme } from '@mui/material/styles';
import {
  displayFamily,
  focusRing,
  fontFamily,
  glass,
  gradient,
  liquid,
  monoFamily,
  palette,
  radius,
  shadows,
} from './tokens';

// MUI needs 25 shadow levels; surfaces rely on hairline borders, so these stay faint.
const muiShadows = [
  'none',
  shadows.xs,
  shadows.sm,
  shadows.sm,
  shadows.md,
  ...Array(20).fill(shadows.lg),
];

// Hover lifts 1px, press sinks to 0.97: the app's signature micro-interaction
const press = {
  transition:
    'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), background-color 200ms, border-color 200ms, box-shadow 200ms, color 200ms, opacity 200ms',
  '&:hover': { transform: 'translateY(-1px)' },
  '&:active': { transform: 'scale(0.97)' },
  '@media (prefers-reduced-motion: reduce)': {
    '&:hover, &:active': { transform: 'none' },
  },
};

// Liquid buttons: a glossy bead of colour with a rim of light, a shine that sweeps across on
// hover, and a coloured glow underneath. `fill` is the base gradient, `glow` the hover halo.
const shine = {
  content: '""',
  position: 'absolute',
  top: 0,
  bottom: 0,
  left: '-60%',
  width: '45%',
  pointerEvents: 'none',
  background:
    'linear-gradient(105deg, rgba(255,255,255,0) 0%, rgba(255,255,255,.45) 50%, rgba(255,255,255,0) 100%)',
  transform: 'skewX(-20deg)',
  transition: 'left 650ms cubic-bezier(0.2, 0.8, 0.2, 1)',
};
const liquidButton = (fill, glow, rest = '0 8px 18px -8px rgba(0,0,0,.45)') => ({
  position: 'relative',
  overflow: 'hidden',
  isolation: 'isolate',
  color: '#FFFFFF',
  backgroundColor: 'transparent',
  backgroundImage: `${liquid.gloss}, ${fill}`,
  border: '1px solid rgba(255,255,255,.18)',
  boxShadow: `${liquid.glossInset}, ${rest}`,
  '&::before': liquid.rim(0.7),
  '&::after': shine,
  '&:hover': {
    backgroundColor: 'transparent',
    boxShadow: `${liquid.glossInset}, ${glow}`,
  },
  '&:hover::after': { left: '120%' },
  '&.Mui-disabled': { color: '#FFFFFF', opacity: 0.42 },
  '@media (prefers-reduced-motion: reduce)': { '&::after': { display: 'none' } },
});

// Display headings: Sora, tight tracking that tightens with size
const display = (size, lineHeight, tracking) => ({
  fontFamily: displayFamily,
  fontSize: size,
  lineHeight,
  fontWeight: 600,
  letterSpacing: tracking,
});

export const theme = createTheme({
  palette: {
    mode: 'light',
    // Ink: filled buttons are near-black pills; GUC red (accent) marks links, focus and state
    primary: {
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
    ember: { ...palette.ember, main: palette.ember[500] },
    next: { main: palette.next.main, contrastText: palette.next.text },
    success: { main: palette.success, contrastText: '#FFFFFF' },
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
    fontSize: 14,
    h1: display('3rem', 1.0, '-0.05em'), // 48 hero
    h2: display('2.25rem', 1.05, '-0.045em'), // 36 numbers
    h3: display('1.875rem', 1.1, '-0.04em'), // 30 hero card
    h4: display('1.75rem', 1.15, '-0.035em'), // 28 page title
    h5: { fontSize: '1.25rem', lineHeight: 1.3, fontWeight: 600, letterSpacing: '-0.02em' }, // 20
    h6: { fontSize: '0.9375rem', lineHeight: 1.4, fontWeight: 600, letterSpacing: '-0.01em' }, // 15 card title
    subtitle1: { fontSize: '0.9375rem', lineHeight: 1.5, fontWeight: 500 },
    subtitle2: { fontSize: '0.8125rem', lineHeight: 1.45, fontWeight: 600 },
    body1: { fontSize: '0.875rem', lineHeight: 1.5, letterSpacing: '-0.01em' }, // 14
    body2: { fontSize: '0.8125rem', lineHeight: 1.5 }, // 13
    caption: { fontSize: '0.75rem', lineHeight: 1.38, fontWeight: 400 },
    // Labels and eyebrows: 12/500 grey, sentence case
    overline: {
      fontSize: '0.75rem',
      lineHeight: 1.5,
      fontWeight: 500,
      letterSpacing: 0,
      textTransform: 'none',
    },
    // IDs, emails, times, money: <Typography variant="mono">49-8812</Typography>
    mono: { fontFamily: monoFamily, fontSize: '0.75rem', fontWeight: 400, letterSpacing: 0 },
    button: { textTransform: 'none', fontWeight: 500, letterSpacing: '-0.01em' },
  },

  shape: { borderRadius: radius.control },
  shadows: muiShadows,

  transitions: {
    easing: {
      easeInOut: 'cubic-bezier(0.65, 0, 0.2, 1)',
      easeOut: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    },
    duration: {
      shortest: 150,
      shorter: 200,
      short: 250,
      standard: 300,
      complex: 350,
      enteringScreen: 350,
      leavingScreen: 220,
    },
  },

  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: { WebkitFontSmoothing: 'antialiased', MozOsxFontSmoothing: 'grayscale' },
        body: {
          backgroundColor: palette.background,
          backgroundImage: gradient.page,
          backgroundAttachment: 'fixed',
          color: palette.text.primary,
          fontFeatureSettings: '"ss01", "cv11"', // Geist stylistic set
        },
        a: { color: palette.accent.link },
        '::selection': { backgroundColor: palette.accent[100] },
        'a:focus-visible, button:focus-visible, [role="button"]:focus-visible, [tabindex]:focus-visible':
          { outline: 'none', boxShadow: focusRing },
        '*::-webkit-scrollbar': { width: 10, height: 10 },
        '*::-webkit-scrollbar-thumb': {
          backgroundColor: 'rgba(17,17,17,.14)',
          borderRadius: 999,
          border: '2px solid transparent',
          backgroundClip: 'padding-box',
        },
        '*::-webkit-scrollbar-track': { background: 'transparent' },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': {
            animationDuration: '0.01ms !important',
            animationIterationCount: '1 !important',
            transitionDuration: '0.01ms !important',
            // Entrances blur in; for reduce-motion users they only fade
            filter: 'none !important',
          },
        },
      },
    },
    MuiTypography: { defaultProps: { variantMapping: { mono: 'span' } } },
    MuiButtonBase: { defaultProps: { disableRipple: true } },

    // Pill-first: every button is a pill; the filled one is ink with a soft drop
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          ...press,
          borderRadius: radius.pill,
          paddingInline: 18,
          whiteSpace: 'nowrap',
          fontSize: '0.875rem',
        },
        sizeSmall: { minHeight: 34, paddingInline: 15, fontSize: '0.8125rem' },
        sizeMedium: { minHeight: 42, fontWeight: 600 },
        sizeLarge: { minHeight: 50, paddingInline: 26, fontSize: '0.9375rem', fontWeight: 600 },
        startIcon: { position: 'relative', zIndex: 1 },
        endIcon: { position: 'relative', zIndex: 1 },
        // MUI 9 only applies per-variant keys (contained / outlined / text), so colours are
        // `variants` inside them. Contained: an ink bead; hover warms the halo to red → gold.
        contained: {
          ...liquidButton(
            'linear-gradient(180deg, #34343A 0%, #16161A 52%, #050506 100%)',
            '0 12px 26px -10px rgba(226,0,26,.55), 0 6px 18px -6px rgba(255,176,0,.40), 0 2px 4px rgba(0,0,0,.25)',
          ),
          variants: [
            {
              props: { color: 'secondary' },
              style: liquidButton(
                'linear-gradient(180deg, #FF3347 0%, #E2001A 55%, #A80014 100%)',
                '0 12px 26px -8px rgba(226,0,26,.6)',
                '0 8px 18px -8px rgba(226,0,26,.55)',
              ),
            },
            {
              props: { color: 'error' },
              style: liquidButton(
                'linear-gradient(180deg, #FF5A4E 0%, #E0261B 55%, #A8130B 100%)',
                '0 12px 26px -8px rgba(255,59,48,.6)',
                '0 8px 18px -8px rgba(255,59,48,.5)',
              ),
            },
            {
              props: { color: 'success' },
              style: liquidButton(
                'linear-gradient(180deg, #3EDB8C 0%, #1FBF75 55%, #128A52 100%)',
                '0 12px 26px -8px rgba(31,191,117,.6)',
                '0 8px 18px -8px rgba(31,191,117,.5)',
              ),
            },
          ],
        },
        // Clear glass pill: see-through, rim-lit, a red rim glow on hover
        outlined: {
          position: 'relative',
          isolation: 'isolate',
          color: palette.text.primary,
          background:
            'linear-gradient(180deg, rgba(255,255,255,.85), rgba(255,255,255,.38) 60%, rgba(255,255,255,.55))',
          backdropFilter: 'blur(14px) saturate(190%)',
          WebkitBackdropFilter: 'blur(14px) saturate(190%)',
          border: '1px solid rgba(255,255,255,.75)',
          boxShadow:
            'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(17,17,17,.10), 0 0 0 1px rgba(17,17,17,.06), 0 6px 16px -8px rgba(20,20,30,.22)',
          '&:hover': {
            border: '1px solid rgba(255,255,255,.9)',
            background:
              'linear-gradient(180deg, #FFFFFF, rgba(255,255,255,.6) 60%, rgba(255,255,255,.75))',
            boxShadow:
              'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(17,17,17,.10), 0 0 0 1px rgba(226,0,26,.22), 0 10px 22px -10px rgba(226,0,26,.35)',
          },
          variants: [
            {
              props: { color: 'error' },
              style: {
                color: palette.error,
                '&:hover': {
                  boxShadow:
                    'inset 0 1px 0 #FFFFFF, 0 0 0 1px rgba(255,59,48,.35), 0 10px 22px -10px rgba(255,59,48,.4)',
                },
              },
            },
          ],
        },
        // Text button: red, a glass pill fades in behind it on hover
        text: {
          color: palette.accent.link,
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,.55)',
            boxShadow: 'inset 0 1px 0 #FFFFFF, 0 0 0 1px rgba(226,0,26,.14)',
          },
          variants: [{ props: { color: 'inherit' }, style: { color: 'inherit' } }],
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          transition: 'transform 200ms, background-color 200ms',
          '&:hover': {
            backgroundColor: 'rgba(255,255,255,.6)',
            boxShadow:
              'inset 0 1px 0 #FFFFFF, 0 0 0 1px rgba(17,17,17,.06), 0 4px 10px -4px rgba(20,20,30,.2)',
          },
          '&:active': { transform: 'scale(0.94)' },
        },
      },
    },

    // Surfaces: Paper = frosted floating sheet (menus, dialogs, drawers); Card = glass card
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { ...glass.sheet, color: palette.text.primary },
        rounded: { borderRadius: radius.sheet },
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: {
        root: { ...liquid.card, borderRadius: radius.card },
      },
    },
    MuiCardContent: {
      styleOverrides: { root: { padding: 24, '&:last-child': { paddingBottom: 24 } } },
    },
    MuiMenu: {
      styleOverrides: {
        paper: { borderRadius: 14, marginTop: 6 },
        // The menu itself is placed unzoomed (theme/uiZoom.js); its items match the zoomed page
        list: { padding: 6, zoom: 'var(--ui-zoom, 1)' },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          minHeight: 38,
          fontSize: '0.875rem',
          '&:hover': { backgroundColor: palette.ink[50] },
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: 'rgba(226,0,26,.08)',
            color: palette.accent[700],
          },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        // Dialogs render outside #root, so they take the laptop zoom themselves (theme/uiZoom.js)
        root: { zoom: 'var(--ui-zoom, 1)' },
        paper: { borderRadius: radius.dialog },
      },
    },
    MuiBackdrop: {
      styleOverrides: {
        root: {
          '&:not(.MuiBackdrop-invisible)': {
            backgroundColor: glass.scrim,
            backdropFilter: 'blur(2px)',
          },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontFamily: displayFamily,
          fontSize: '1.25rem',
          fontWeight: 600,
          letterSpacing: '-0.03em',
          padding: '24px 24px 8px',
        },
      },
    },
    MuiDialogContent: { styleOverrides: { root: { padding: '8px 24px' } } },
    MuiDialogActions: { styleOverrides: { root: { padding: '16px 24px 24px', gap: 8 } } },
    MuiDrawer: {
      styleOverrides: { paper: { borderRadius: 0, borderLeft: 'none', borderTop: 'none' } },
    },

    // Inputs: 42px tall, white, hairline border, red focus ring. Labels sit ABOVE the box.
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.control,
          backgroundColor: '#FFFFFF',
          transition: 'box-shadow 200ms, background-color 200ms',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: palette.ink[400] },
          '&.Mui-focused': { boxShadow: focusRing },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: palette.accent[500],
            borderWidth: 1,
          },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: palette.errorBorder },
          '&.Mui-error.Mui-focused': { boxShadow: '0 0 0 4px rgba(255,59,48,.14)' },
        },
        input: { paddingBlock: 11.5, fontSize: '0.875rem' },
        inputSizeSmall: { paddingBlock: 8, fontSize: '0.875rem' },
        notchedOutline: {
          borderColor: palette.ink[300],
          top: 0,
          '& legend': { display: 'none' },
        },
      },
    },
    MuiInputLabel: {
      defaultProps: { shrink: true },
      styleOverrides: {
        root: {
          position: 'static',
          transform: 'none',
          maxWidth: 'none',
          marginBottom: 6,
          fontSize: '0.75rem',
          fontWeight: 500,
          lineHeight: 1.4,
          color: palette.text.secondary,
          '&.Mui-focused': { color: palette.text.secondary },
          '&.Mui-error': { color: palette.error },
          '&.Mui-disabled': { color: palette.text.disabled },
        },
      },
    },
    MuiFormHelperText: {
      styleOverrides: {
        root: { marginInline: 2, marginTop: 6, minHeight: 18, fontSize: '0.75rem' },
      },
    },
    MuiFormLabel: { styleOverrides: { asterisk: { color: palette.error } } },

    // Segmented control (All / Unread …): a pill track with a white pill for the choice
    MuiToggleButtonGroup: {
      styleOverrides: {
        root: {
          padding: 3,
          gap: 0,
          borderRadius: radius.pill,
          ...liquid.groove,
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          border: 'none !important',
          borderRadius: `${radius.pill}px !important`,
          minHeight: 32,
          paddingInline: 14,
          textTransform: 'none',
          fontSize: '0.8125rem',
          fontWeight: 500,
          color: palette.text.secondary,
          transition: 'background-color 200ms, box-shadow 200ms, color 200ms',
          '&:hover': { backgroundColor: 'rgba(255,255,255,.7)', color: palette.text.primary },
          '&.Mui-selected, &.Mui-selected:hover': {
            backgroundColor: 'transparent',
            backgroundImage: 'linear-gradient(180deg, #FFFFFF, rgba(255,255,255,.72))',
            color: palette.text.primary,
            fontWeight: 600,
            boxShadow:
              'inset 0 1px 0 #FFFFFF, inset 0 -3px 6px -3px rgba(17,17,17,.10), 0 2px 8px -2px rgba(20,20,30,.22)',
          },
        },
      },
    },

    // Tables: sentence-case grey headers, hairline rows, white hover, red wash when selected
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderColor: 'rgba(17,17,17,.06)',
          padding: '15px 22px',
          fontSize: '0.9375rem',
          // Pages render cells with body2 / mono; lists read larger everywhere
          '& .MuiTypography-body2': { fontSize: '0.9375rem' },
          '& .MuiTypography-mono': { fontSize: '0.8125rem' },
        },
        head: {
          fontSize: '0.8125rem',
          fontWeight: 600,
          color: palette.text.secondary,
          backgroundColor: 'transparent',
          whiteSpace: 'nowrap',
          paddingBlock: 12,
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          transition: 'background-color 200ms',
          '&.MuiTableRow-hover:hover': {
            backgroundColor: 'rgba(255,255,255,.55)',
            boxShadow: 'inset 3px 0 0 #E2001A',
          },
          '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: 'rgba(226,0,26,.08)' },
          '&:last-child td': { borderBottom: 0 },
        },
      },
    },
    MuiTableSortLabel: {
      styleOverrides: { root: { '&.Mui-active': { color: palette.text.primary } } },
    },
    MuiTablePagination: {
      styleOverrides: { root: { color: palette.text.secondary, fontSize: '0.8125rem' } },
    },

    // Tags: 11–12px medium text on a soft tint
    MuiChip: {
      styleOverrides: {
        root: { borderRadius: radius.pill, height: 26, fontSize: '0.75rem', fontWeight: 500 },
        filled: { backgroundColor: palette.ink[100], color: palette.text.secondary },
        outlined: { background: '#FFFFFF', border: `1px solid ${palette.ink[200]}` },
      },
    },
    MuiTooltip: {
      defaultProps: { arrow: false },
      styleOverrides: {
        tooltip: {
          backgroundColor: palette.ink[800],
          fontSize: '0.75rem',
          fontWeight: 500,
          borderRadius: 8,
          padding: '6px 10px',
          zoom: 'var(--ui-zoom, 1)',
        },
      },
    },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 8 } } },
    MuiLink: {
      defaultProps: { underline: 'hover' },
      styleOverrides: {
        root: {
          color: palette.accent.link,
          fontWeight: 500,
          '&:hover': { color: palette.accent.linkHover },
        },
      },
    },
    // Alerts: a tinted glass strip (MUI 9 only applies the `standard` key, so severities are variants)
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: radius.tile,
          alignItems: 'center',
          fontSize: '0.875rem',
          border: '1px solid transparent',
        },
        standard: {
          backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,.15))',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.9)',
          variants: [
            ['error', 'rgba(255,59,48,.10)', 'rgba(255,59,48,.22)', palette.error],
            ['success', 'rgba(52,199,89,.10)', 'rgba(52,199,89,.24)', palette.success],
            ['info', 'rgba(226,0,26,.07)', 'rgba(226,0,26,.18)', palette.accent[700]],
            ['warning', 'rgba(255,149,0,.12)', 'rgba(255,149,0,.30)', palette.warning],
          ].map(([severity, backgroundColor, borderColor, color]) => ({
            props: { severity },
            style: { backgroundColor, borderColor, color },
          })),
        },
      },
    },
    MuiSkeleton: {
      defaultProps: { animation: 'wave' },
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: 'rgba(17,17,17,.07)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,.7), inset 0 -1px 0 rgba(255,255,255,.4)',
        },
        wave: {
          '&::after': {
            background:
              'linear-gradient(90deg, transparent, rgba(255,255,255,.85), rgba(255,194,14,.10), transparent)',
          },
        },
      },
    },
    MuiAppBar: { defaultProps: { elevation: 0, color: 'transparent' } },
    MuiBadge: {
      styleOverrides: {
        badge: { fontWeight: 600, backgroundColor: palette.accent[600], color: '#FFFFFF' },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 999, height: 10, ...liquid.groove },
        bar: {
          borderRadius: 999,
          backgroundImage: `${liquid.gloss}, ${gradient.progress}`,
          boxShadow: '0 0 10px rgba(255,140,0,.45)',
        },
      },
    },
    MuiDivider: { styleOverrides: { root: { borderColor: palette.ink[100] } } },
    MuiPagination: { defaultProps: { shape: 'circular' } },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          fontWeight: 500,
          fontSize: '0.875rem',
          minWidth: 36,
          height: 36,
          transition: 'transform 200ms, box-shadow 200ms, background 200ms',
        },
        page: {
          '&:hover': { ...liquid.tile, transform: 'translateY(-1px)' },
          '&.Mui-selected, &.Mui-selected:hover': {
            color: '#FFFFFF',
            backgroundColor: 'transparent',
            backgroundImage: `${liquid.gloss}, linear-gradient(180deg, #34343A, #111114)`,
            boxShadow: `${liquid.glossInset}, 0 8px 16px -8px rgba(226,0,26,.5)`,
          },
        },
      },
    },
    MuiFab: {
      styleOverrides: {
        root: { boxShadow: shadows.ink, '&:hover': { boxShadow: '0 12px 26px rgba(0,0,0,.22)' } },
      },
    },
  },
});
