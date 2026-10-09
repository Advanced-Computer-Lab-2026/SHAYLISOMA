import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import NotificationsRounded from '@mui/icons-material/NotificationsRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { motion, useReducedMotion } from 'motion/react';
import { SnackbarContent, SnackbarProvider, closeSnackbar } from 'notistack';
import { forwardRef, useEffect, useRef } from 'react';
import { duration as motionDuration, ease } from '../motion/tokens';
import { glass, palette, tones } from '../theme/tokens';

const KINDS = {
  success: { tone: tones.green, Icon: CheckRounded },
  info: { tone: tones.blue, Icon: NotificationsRounded },
  warning: { tone: tones.orange, Icon: WarningAmberRounded },
  error: { tone: tones.red, Icon: PriorityHighRounded },
};

// The bar under a toast shows the time left. notistack pauses the timer on hover or when the
// window loses focus and then resumes with half the original duration; the bar does the same.
function useCountdown(barRef, hideAfter) {
  const controls = useRef({ pause() {}, resume() {} });
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !hideAfter) return undefined;
    let level = 1;
    let runFor = hideAfter;
    let anim = null;
    const run = (ms) => {
      runFor = ms;
      anim = bar.animate([{ transform: `scaleX(${level})` }, { transform: 'scaleX(0)' }], {
        duration: ms,
        easing: 'linear',
        fill: 'forwards',
      });
    };
    const pause = () => {
      if (!anim) return;
      level *= 1 - Math.min(1, (anim.currentTime ?? 0) / runFor);
      anim.cancel();
      anim = null;
      bar.style.transform = `scaleX(${level})`;
    };
    const resume = () => !anim && run(hideAfter * 0.5);
    controls.current = { pause, resume };
    run(hideAfter);
    window.addEventListener('blur', pause);
    window.addEventListener('focus', resume);
    return () => {
      anim?.cancel();
      window.removeEventListener('blur', pause);
      window.removeEventListener('focus', resume);
    };
  }, [barRef, hideAfter]);
  return controls;
}

// Glass toast (§7.3): status badge, message, dismiss; success hides after 3s, errors stay until closed.
const GlassToast = forwardRef(function GlassToast(
  { id, message, variant, autoHideDuration, persist, style, className },
  ref,
) {
  const { tone, Icon } = KINDS[variant] ?? KINDS.info;
  const reduceMotion = useReducedMotion();
  const barRef = useRef(null);
  const showBar = !persist && Boolean(autoHideDuration) && !reduceMotion;
  const countdown = useCountdown(barRef, showBar ? autoHideDuration : null);

  return (
    <SnackbarContent
      ref={ref}
      role={variant === 'error' ? 'alert' : 'status'}
      style={style}
      className={className}
    >
      <Box
        onMouseEnter={() => countdown.current.pause()}
        onMouseLeave={() => countdown.current.resume()}
        sx={{
          ...glass.sheet,
          background: 'rgba(255,255,255,.86)',
          ...(variant === 'error' && { border: '1px solid rgba(255,69,58,.35)' }),
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          width: { xs: '100%', sm: 'auto' },
          minWidth: { sm: 340 },
          maxWidth: { sm: 460 },
          py: 1.25,
          pl: 1.5,
          pr: 1,
          borderRadius: '18px',
        }}
      >
        <Box
          component={motion.span}
          initial={reduceMotion ? false : { scale: 0.4, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ duration: motionDuration.pop, ease: ease.overshoot, delay: 0.08 }}
          aria-hidden
          sx={{
            flexShrink: 0,
            width: 30,
            height: 30,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            color: '#FFFFFF',
            bgcolor: tone.solid,
            boxShadow: `0 6px 14px ${tone.solid}55, inset 0 1px 1px rgba(255,255,255,.45)`,
          }}
        >
          <Icon sx={{ fontSize: 17 }} />
        </Box>
        <Typography
          sx={{
            flex: 1,
            fontSize: '0.875rem',
            fontWeight: 550,
            lineHeight: 1.4,
            letterSpacing: '-0.005em',
            color: palette.ink[900],
          }}
        >
          {message}
        </Typography>
        <IconButton
          size="small"
          aria-label="Dismiss"
          onClick={() => closeSnackbar(id)}
          sx={{ color: palette.ink[500], '&:hover': { color: palette.ink[900] } }}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
        {showBar && (
          <Box
            ref={barRef}
            aria-hidden
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              height: 3,
              bgcolor: tone.solid,
              opacity: 0.75,
              transformOrigin: 'left',
            }}
          />
        )}
      </Box>
    </SnackbarContent>
  );
});

export default function ToastProvider({ children }) {
  return (
    <SnackbarProvider
      maxSnack={3}
      preventDuplicate
      // bottom centre, away from the page-header buttons at the top right
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      Components={{
        success: GlassToast,
        error: GlassToast,
        warning: GlassToast,
        info: GlassToast,
      }}
    >
      {children}
    </SnackbarProvider>
  );
}
