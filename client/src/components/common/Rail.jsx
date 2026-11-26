import CheckRounded from '@mui/icons-material/CheckRounded';
import FlagRounded from '@mui/icons-material/FlagRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { keyframes } from '@emotion/react';
import { motion, useReducedMotion } from 'motion/react';
import { duration, ease } from '../../motion';
import { liquid, tones } from '../../theme/tokens';

const BEAD = 26; // node diameter
const TUBE = 10; // track thickness

// The liquid in the tube flows slowly toward the current step
const flow = keyframes`
  from { background-position: 0 0, 0 0; }
  to { background-position: 0 0, 200px 0; }
`;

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
 * A flat track filled red → gold up to the current step; every step is a flat circle.
 */
export default function Rail({ steps, sx }) {
  const reduceMotion = useReducedMotion();
  const count = steps.length;
  const currentIndex = steps.findIndex((step) => step.state === 'current');
  const lastDone = steps.map((step) => step.state).lastIndexOf('done');
  const reached = currentIndex >= 0 ? currentIndex : lastDone;
  const progress = count > 1 && reached > 0 ? reached / (count - 1) : 0;
  const inset = `${100 / (count * 2)}%`;
  const tube = {
    position: 'absolute',
    left: inset,
    right: inset,
    top: (BEAD - TUBE) / 2,
    height: TUBE,
  };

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
      <Box aria-hidden sx={{ ...tube, ...liquid.groove, borderRadius: 999 }} />
      <Box aria-hidden sx={{ ...tube, p: '2px' }}>
        <Box
          component={motion.div}
          initial={reduceMotion ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: duration.draw, ease: ease.standard, delay: 0.15 }}
          sx={{
            height: '100%',
            width: `${progress * 100}%`,
            borderRadius: 999,
            transformOrigin: 'left center',
            backgroundImage:
              'repeating-linear-gradient(90deg, #1D1D1F 0px, #0A84FF 70px, #7D5CF6 130px, #0A84FF 170px, #1D1D1F 200px)',
            animation: `${flow} 6s linear infinite`,
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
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
            sx={{
              fontSize: '0.875rem',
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
                letterSpacing: '0.06em',
                px: 0.875,
                py: 0.25,
                borderRadius: 999,
                ...(step.state === 'current' && liquid.tile),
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

const bead = {
  width: BEAD,
  height: BEAD,
  borderRadius: '50%',
  display: 'grid',
  placeItems: 'center',
  position: 'relative',
  zIndex: 1,
  boxSizing: 'border-box',
};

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
          ...bead,
          color: '#FFFFFF',
          bgcolor: 'grey.900',
        }}
      >
        <CheckRounded sx={{ fontSize: 15 }} />
      </Box>
    );
  }

  if (state === 'current') {
    return (
      <Box component={motion.span} {...pop} sx={bead}>
        {!reduceMotion &&
          [0, 0.9].map((offset) => (
            <Box
              key={offset}
              component={motion.span}
              aria-hidden
              animate={{ scale: [1, 2.3], opacity: [0.5, 0] }}
              transition={{ duration: 1.8, delay: offset, repeat: Infinity, ease: 'easeOut' }}
              sx={{
                position: 'absolute',
                inset: 0,
                borderRadius: '50%',
                border: '2px solid rgba(10,132,255,.55)',
              }}
            />
          ))}
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #0A84FF, #FF7A00 60%, #A78BFA)',
          }}
        />
        <Box
          sx={{
            position: 'relative',
            width: 8,
            height: 8,
            borderRadius: '50%',
            bgcolor: '#FFFFFF',
          }}
        />
      </Box>
    );
  }

  return (
    <Box component={motion.span} {...pop} sx={{ ...bead, ...liquid.tile }}>
      {state === 'deadline' ? (
        <FlagRounded sx={{ fontSize: 14, color: tones.warning.solid }} />
      ) : (
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'grey.300' }} />
      )}
    </Box>
  );
}
