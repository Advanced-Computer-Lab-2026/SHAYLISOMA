import { createTheme } from '@mui/material/styles';
import { theme } from './theme';

// The auth card (login, forgot, reset): soft grey fields with no outline until focus, and
// buttons with the same 12px corners.
export const authTheme = createTheme(theme, {
  components: {
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundColor: '#F2F0EF',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(17,17,17,.10)' },
          '&.Mui-focused': {
            backgroundColor: '#FFFFFF',
            boxShadow: '0 0 0 4px rgba(226,0,26,.10)',
          },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(226,0,26,.45)' },
        },
        input: { paddingBlock: 12, '&::placeholder': { color: '#8A8A8A', opacity: 1 } },
        notchedOutline: { borderColor: 'transparent' },
        adornedStart: { paddingLeft: 12 },
      },
    },
    // Buttons match the inputs' 12px corners instead of the app's pills
    MuiButton: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiInputAdornment: {
      styleOverrides: { root: { color: '#8A8A8A', '& .MuiSvgIcon-root': { fontSize: 17 } } },
    },
  },
});
