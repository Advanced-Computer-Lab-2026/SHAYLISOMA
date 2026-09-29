import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import InfoRounded from '@mui/icons-material/InfoRounded';
import WarningRounded from '@mui/icons-material/WarningRounded';
import IconButton from '@mui/material/IconButton';
import { styled } from '@mui/material/styles';
import { MaterialDesignContent, SnackbarProvider, closeSnackbar } from 'notistack';
import { fontFamily, palette, shadows } from '../theme/tokens';

// Ink toasts with a coloured status icon (§7.3): success hides after 3s, errors stay until closed.
const StyledToast = styled(MaterialDesignContent)(() => ({
  fontFamily,
  fontSize: '0.875rem',
  fontWeight: 500,
  letterSpacing: '-0.005em',
  borderRadius: 16,
  padding: '6px 10px 6px 16px',
  boxShadow: shadows.lg,
  backgroundColor: palette.ink[900],
  color: '#FFFFFF',
  '&.notistack-MuiContent-success, &.notistack-MuiContent-info, &.notistack-MuiContent-warning': {
    backgroundColor: palette.ink[900],
  },
  '&.notistack-MuiContent-error': { backgroundColor: palette.error },
  '& #notistack-snackbar': { gap: 10 },
}));

const iconSx = { fontSize: 20, marginInlineEnd: 0 };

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
      iconVariant={{
        success: <CheckCircleRounded sx={{ ...iconSx, color: '#4ADE80' }} />,
        info: <InfoRounded sx={{ ...iconSx, color: '#A5B4FC' }} />,
        warning: <WarningRounded sx={{ ...iconSx, color: '#FBBF24' }} />,
        error: <ErrorRounded sx={{ ...iconSx, color: '#FFFFFF' }} />,
      }}
      action={(key) => (
        <IconButton
          size="small"
          aria-label="Dismiss"
          onClick={() => closeSnackbar(key)}
          sx={{
            color: 'inherit',
            opacity: 0.8,
            '&:hover': { opacity: 1, bgcolor: 'rgba(255,255,255,0.12)' },
          }}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
      )}
    >
      {children}
    </SnackbarProvider>
  );
}
