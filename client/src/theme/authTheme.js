import { createTheme } from '@mui/material/styles';
import { palette } from './tokens';
import { theme } from './theme';

// The auth pages' form panel is dark smoked glass over a photo, so everything inside it (fields,
// links, the OTP boxes, the password checklist) uses this dark variant of the app theme.
const field = 'rgba(255,255,255,.06)';
const line = 'rgba(255,255,255,.12)';

export const authTheme = createTheme(theme, {
  palette: {
    mode: 'dark',
    primary: { main: '#FFFFFF', light: '#FFFFFF', dark: '#E8E8E8', contrastText: '#111111' },
    accent: { ...palette.accent, 50: 'rgba(226,0,26,.16)', 100: 'rgba(226,0,26,.24)', 200: 'rgba(226,0,26,.5)' },
    grey: { ...palette.ink, 100: 'rgba(255,255,255,.08)', 200: line, 300: 'rgba(255,255,255,.18)', 400: 'rgba(255,255,255,.3)' },
    text: { primary: '#F5F1EF', secondary: 'rgba(245,241,239,.62)', disabled: 'rgba(245,241,239,.38)' },
    background: { default: '#120E0E', paper: field },
    divider: line,
    success: { main: '#3DDC97' },
    error: { main: '#FF6B7A' },
  },
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: field,
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.28)' },
          '&.Mui-focused': { boxShadow: '0 0 0 4px rgba(255,255,255,.08)' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.55)' },
          '&.Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: '#FF6B7A' },
          '&.Mui-error.Mui-focused': { boxShadow: '0 0 0 4px rgba(255,107,122,.16)' },
          '&.Mui-disabled': { opacity: 0.6 },
        },
        input: {
          '&::placeholder': { color: 'rgba(245,241,239,.42)', opacity: 1 },
          // Browser autofill paints a light box; keep it dark
          '&:-webkit-autofill': {
            WebkitBoxShadow: '0 0 0 100px #2A2322 inset',
            WebkitTextFillColor: '#F5F1EF',
            caretColor: '#F5F1EF',
          },
        },
        notchedOutline: { borderColor: line },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: 'rgba(245,241,239,.62)',
          '&.Mui-focused': { color: 'rgba(245,241,239,.62)' },
          '&.Mui-error': { color: '#FF6B7A' },
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        containedPrimary: {
          backgroundImage: 'none',
          backgroundColor: '#FFFFFF',
          color: '#111111',
          boxShadow: '0 10px 30px rgba(0,0,0,.35)',
          '&:hover': { backgroundColor: '#F2F2F2', boxShadow: '0 12px 34px rgba(0,0,0,.45)' },
          '&.Mui-disabled': { backgroundColor: '#FFFFFF', color: '#111111', opacity: 0.5 },
        },
        text: { color: '#FFC20E', '&:hover': { backgroundColor: 'rgba(255,194,14,.08)' } },
      },
    },
    MuiIconButton: {
      styleOverrides: { root: { color: 'rgba(245,241,239,.62)', '&:hover': { backgroundColor: 'rgba(255,255,255,.08)' } } },
    },
    MuiLink: {
      styleOverrides: { root: { color: '#FFC20E', '&:hover': { color: '#FFE07A' } } },
    },
  },
});
