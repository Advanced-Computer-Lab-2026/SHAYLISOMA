import CheckRounded from '@mui/icons-material/CheckRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion, useReducedMotion } from 'motion/react';
import { duration, ease } from '../../motion';
import { liveGradient, palette, shadows, tones } from '../../theme/tokens';

/**
 * The rail: progress through ordered steps (AGENTS.md §7, "Grid & Rail").
 * Use it for a schedule's workflow, a request's life cycle, or semester milestones.
 *
 *   <Rail steps={[
 *     { label: 'Draft', caption: '24 SEP', state: 'done' },
 *     { label: 'Ready for review', caption: 'NOW', state: 'current' },
 *     { label: 'Pending approval', state: 'upcoming' },
 *     { label: 'Processed', state: 'upcoming' },
 *   ]} />
 *
 * state: 'done' | 'current' | 'upcoming' | 'deadline'
 */
export default function Rail({ steps, sx }) {
  const reduceMotion = useReducedMotion();
  const count = steps.length;
  const currentIndex = steps.findIndex((step) => step.state === 'current');
  const lastDone = steps.map((step) => step.state).lastIndexOf('done');
  const reached = currentIndex >= 0 ? currentIndex : lastDone;
  const progress = count > 1 && reached > 0 ? reached / (count - 1) : 0;
  const inset = `${100 / (count * 2)}%`;

  return (
    <Box
      component="ol"
      sx={{
        position: 'relative',
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`,
        ...sx,
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: inset,
          right: inset,
          top: 10,
          height: 2,
          borderRadius: 2,
          bgcolor: 'grey.100',
        }}
      />
      <Box aria-hidden sx={{ position: 'absolute', left: inset, right: inset, top: 10, height: 2 }}>
        <Box
          component={motion.div}
          initial={reduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: duration.draw, ease: ease.standard, delay: 0.15 }}
          sx={{
            height: '100%',
            width: `${progress * 100}%`,
            borderRadius: 2,
            transformOrigin: 'left center',
            background: `linear-gradient(90deg, ${palette.ink[900]}, ${palette.accent[500]})`,
          }}
        />
      </Box>

      {steps.map((step, index) => (
        <Box
          component="li"
          key={step.label}
          aria-current={step.state === 'current' ? 'step' : undefined}
          sx={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1,
            textAlign: 'center',
          }}
        >
          <Node
            state={step.state}
            delay={0.15 + (index / Math.max(1, count - 1)) * duration.draw}
          />
          <Typography
            variant="body2"
            sx={{
              fontWeight: step.state === 'upcoming' ? 500 : 600,
              color: step.state === 'upcoming' ? 'text.secondary' : 'text.primary',
              lineHeight: 1.3,
            }}
          >
            {step.label}
          </Typography>
          {step.caption && (
            <Typography
              variant="mono"
              sx={{
                fontSize: '0.6875rem',
                letterSpacing: '0.04em',
                color:
                  step.state === 'current'
                    ? 'accent.700'
                    : step.state === 'deadline'
                      ? tones.warning.fg
                      : 'text.secondary',
              }}
            >
              {step.caption}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

function Node({ state, delay }) {
  const reduceMotion = useReducedMotion();
  const pop = reduceMotion
    ? {}
    : {
        initial: { scale: 0 },
        animate: { scale: 1 },
        transition: { delay, type: 'spring', stiffness: 420, damping: 22 },
      };

  if (state === 'done') {
    return (
      <Box
        component={motion.span}
        {...pop}
        sx={{
          width: 22,
          height: 22,
          borderRadius: '50%',
          bgcolor: 'primary.main',
          color: '#fff',
          display: 'grid',
          placeItems: 'center',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <CheckRounded sx={{ fontSize: 14 }} />
      </Box>
    );
  }

  if (state === 'current') {
    return (
      <Box
        component={motion.span}
        {...pop}
        sx={{ width: 22, height: 22, position: 'relative', zIndex: 1 }}
      >
        {!reduceMotion && (
          <Box
            component={motion.span}
            aria-hidden
            animate={{ scale: [1, 2.1], opacity: [0.45, 0] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
            sx={{ position: 'absolute', inset: 0, borderRadius: '50%', background: liveGradient }}
          />
        )}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: liveGradient,
            boxShadow: shadows.glow,
          }}
        />
      </Box>
    );
  }

  return (
    <Box
      component={motion.span}
      {...pop}
      sx={{
        width: 22,
        height: 22,
        borderRadius: '50%',
        bgcolor: 'background.paper',
        border:
          state === 'deadline' ? `3px solid ${tones.warning.dot}` : `2px solid ${palette.ink[300]}`,
        boxSizing: 'border-box',
        position: 'relative',
        zIndex: 1,
      }}
    />
  );
}
