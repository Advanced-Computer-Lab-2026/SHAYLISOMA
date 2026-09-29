import CloseRounded from '@mui/icons-material/CloseRounded';
import IconButton from '@mui/material/IconButton';
import { styled } from '@mui/material/styles';
import { MaterialDesignContent, SnackbarProvider, closeSnackbar } from 'notistack';
import { fontFamily, palette, shadows } from '../theme/tokens';

// Toasts styled with our tokens (§7.3): success 3s, errors stay until closed.
const StyledToast = styled(MaterialDesignContent)(() => ({
  fontFamily,
  fontSize: '0.875rem',
  fontWeight: 500,
  borderRadius: 10,
  boxShadow: shadows.lg,
  '&.notistack-MuiContent-success': { backgroundColor: palette.success },
  '&.notistack-MuiContent-error': { backgroundColor: palette.error },
  '&.notistack-MuiContent-warning': { backgroundColor: palette.warning },
  '&.notistack-MuiContent-info': { backgroundColor: palette.primary[700] },
}));

export default function ToastProvider({ children }) {
  return (
    <SnackbarProvider
      maxSnack={3}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      Components={{
        success: StyledToast,
        error: StyledToast,
        warning: StyledToast,
        info: StyledToast,
      }}
      action={(key) => (
        <IconButton
          size="small"
          aria-label="Dismiss"
          onClick={() => closeSnackbar(key)}
          sx={{ color: 'inherit' }}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
      )}
    >
      {children}
    </SnackbarProvider>
  );
}
