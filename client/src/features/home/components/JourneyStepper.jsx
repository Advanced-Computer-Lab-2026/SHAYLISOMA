import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';
import { motion } from 'motion/react';
import { duration, ease } from '../../../motion';
import { gradient, palette } from '../../../theme/tokens';

const pulse = keyframes`
  0% { box-shadow: 0 0 0 0 rgba(10,132,255,.45); }
  70% { box-shadow: 0 0 0 12px rgba(10,132,255,0); }
  100% { box-shadow: 0 0 0 0 rgba(10,132,255,0); }
`;

/**
 * A single record's journey: dots on a track that fills up to the current step.
 * Done = gradient dot, current = blue ring + pulse (the only looping animation here), todo = grey ring.
 *   <JourneyStepper steps={['Draft', 'Student review', 'Approval']} current={1} />
 * `current` past the last index means every step is done. `notes` (optional, one per step) puts a
 * small line such as "Until 29 Oct" under a step's label.
 */
export default function JourneyStepper({ steps, current, notes = [], delay = 0.4 }) {
  const last = steps.length - 1;
  const fill = `${(Math.min(current, last) / last) * 100}%`;

  return (
    <Box
      sx={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`,
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 9,
          height: 2,
          borderRadius: 2,
          bgcolor: 'rgba(0,0,0,.07)',
        }}
      />
      <Box
        component={motion.div}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 1.2, ease: ease.grow, delay: delay + 0.1 }}
        sx={{
          position: 'absolute',
          left: 0,
          top: 9,
          height: 2,
          width: fill,
          borderRadius: 2,
          background: gradient.progress,
          transformOrigin: 'left',
        }}
      />
      {steps.map((label, index) => {
        const done = index < current;
        const isCurrent = index === current;
        const align = index === 0 ? 'flex-start' : index === last ? 'flex-end' : 'center';
        return (
          <Box
            key={label}
            component={motion.div}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: duration.slow,
              ease: ease.standard,
              delay: delay + index * 0.09,
            }}
            sx={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              alignItems: align,
              gap: 1.25,
            }}
          >
            <Box
              aria-hidden
              sx={{
                width: 20,
                height: 20,
                boxSizing: 'border-box',
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: done ? gradient.progress : '#FFFFFF',
                border: isCurrent
                  ? `2px solid ${palette.accent[500]}`
                  : done
                    ? 'none'
                    : '2px solid rgba(0,0,0,.1)',
                animation: isCurrent ? `${pulse} 2s ease-out 1.6s infinite` : 'none',
                '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
              }}
            >
              <Box
                sx={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  bgcolor: done ? '#FFFFFF' : isCurrent ? 'accent.500' : 'transparent',
                }}
              />
            </Box>
            <Box
              component="span"
              aria-current={isCurrent ? 'step' : undefined}
              sx={{
                fontSize: 11,
                // phones: long labels wrap onto two lines instead of running into the next one
                whiteSpace: { xs: 'normal', sm: 'nowrap' },
                maxWidth: { xs: 72, sm: 'none' },
                lineHeight: 1.2,
                fontWeight: isCurrent ? 600 : 400,
                color: index <= current ? 'text.primary' : 'text.disabled',
              }}
            >
              {label}
            </Box>
            {notes[index] && (
              <Box
                component="span"
                sx={{ fontSize: 11, lineHeight: 1.2, mt: -0.75, color: 'text.secondary' }}
              >
                {notes[index]}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
