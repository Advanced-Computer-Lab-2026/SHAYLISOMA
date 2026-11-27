import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import { ThemeProvider } from '@mui/material/styles';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { BrowserRouter, useLocation } from 'react-router-dom';
import ToastProvider from './components/ToastProvider';
import AuthProvider from './context/AuthProvider';
import { ROLES } from './constants/enums';
import { useAuth } from './hooks/useAuth';
import { MotionProvider } from './motion';
import AppRoutes from './routes/AppRoutes';
import { theme } from './theme/theme';
import { palette } from './theme/tokens';

function StaffAppearance() {
  const { user } = useAuth();
  const location = useLocation();

  // REQ-123: the Administrator and Coordinator share this history screen. The Administrator
  // appearance override would otherwise remove its liquid backdrop and dark weekly card.
  const useAdminAppearance =
    user?.role === ROLES.ADMIN && location.pathname !== '/schedule-history';
  if (!useAdminAppearance && user?.role !== ROLES.COORDINATOR) return null;

  return (
    <GlobalStyles
      styles={{
        body: {
          '--advisa-page-gradients': 'none',
          '--advisa-backdrop-display': 'none',
          '--advisa-progress-fill': palette.accent[600],
          '--advisa-decoration-fill': palette.paper,
          '--advisa-ink-card-bg': palette.paper,
          '--advisa-ink-card-fg': palette.text.primary,
          '--advisa-ink-card-muted': palette.text.secondary,
          '--advisa-ink-card-rule': palette.divider,
          '--advisa-ink-card-tint': palette.ink[100],
          '--advisa-ink-card-error': palette.error,
          '--advisa-ink-card-success': palette.success,
          '--advisa-ink-card-accent': palette.ember[700],
        },
      }}
    />
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDayjs} adapterLocale="en-gb">
        <MotionProvider>
          <ToastProvider>
            <BrowserRouter>
              <AuthProvider>
                <StaffAppearance />
                <AppRoutes />
              </AuthProvider>
            </BrowserRouter>
          </ToastProvider>
        </MotionProvider>
      </LocalizationProvider>
    </ThemeProvider>
  );
}
