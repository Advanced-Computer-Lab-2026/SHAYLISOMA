import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { motion, useReducedMotion } from 'motion/react';
import { FadeIn } from '../../motion';
import StateOrb from './StateOrb';

/**
 * Says what failed and offers a retry. A red-tinted glass orb that wobbles once as it arrives;
 * the retry icon spins when you hover the button.
 */
export default function ErrorState({
  title = "We couldn't load this",
  error,
  message,
  onRetry,
  sx,
}) {
  const reduceMotion = useReducedMotion();
  return (
    <FadeIn variant="word" sx={{ textAlign: 'center', py: 5, px: 2, ...sx }} role="alert">
      <Box
        component={motion.div}
        initial={reduceMotion ? false : { rotate: 0 }}
        animate={reduceMotion ? undefined : { rotate: [0, -7, 6, -4, 2, 0] }}
        transition={{ duration: 0.7, delay: 0.35, ease: 'easeInOut' }}
      >
        <StateOrb icon={ErrorOutlineRounded} tone="error" />
      </Box>
      <Typography variant="h5" component="p">
        {title}
      </Typography>
      <Typography sx={{ color: 'text.secondary', mt: 0.75, maxWidth: 440, mx: 'auto' }}>
        {message ?? error?.message ?? 'Please try again in a moment.'}
      </Typography>
      {onRetry && (
        <Button
          variant="outlined"
          startIcon={<RefreshRounded />}
          onClick={onRetry}
          sx={{
            mt: 2.75,
            '& .MuiButton-startIcon svg': {
              transition: 'transform 500ms cubic-bezier(0.2, 0.8, 0.2, 1)',
            },
            '&:hover .MuiButton-startIcon svg': { transform: 'rotate(-270deg)' },
          }}
        >
          Try again
        </Button>
      )}
    </FadeIn>
  );
}
