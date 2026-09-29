import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { FadeIn } from '../../motion';

export default function ErrorState({
  title = "We couldn't load this",
  error,
  message,
  onRetry,
  sx,
}) {
  return (
    <FadeIn sx={{ textAlign: 'center', py: 6, px: 2, ...sx }} role="alert">
      <Box
        sx={{
          width: 56,
          height: 56,
          mx: 'auto',
          mb: 2,
          borderRadius: '16px',
          display: 'grid',
          placeItems: 'center',
          bgcolor: '#FEE2E2',
          color: 'error.main',
        }}
      >
        <ErrorOutlineRounded />
      </Box>
      <Typography variant="h6">{title}</Typography>
      <Typography
        variant="body2"
        sx={{ color: 'text.secondary', mt: 0.5, maxWidth: 420, mx: 'auto' }}
      >
        {message ?? error?.message ?? 'Please try again in a moment.'}
      </Typography>
      {onRetry && (
        <Button
          variant="outlined"
          startIcon={<RefreshRounded />}
          onClick={onRetry}
          sx={{ mt: 2.5 }}
        >
          Try again
        </Button>
      )}
    </FadeIn>
  );
}
