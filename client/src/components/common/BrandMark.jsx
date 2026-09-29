import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { APP_NAME } from '../../constants/app';
import { inkGradient, liveGradient } from '../../theme/tokens';

const CELLS = 6;
const LIVE_CELL = 1; // top-middle: "the slot that's yours"
const overlay = { position: 'absolute', inset: 0, borderRadius: 'inherit' };

/**
 * The Advisa mark: an ink tile holding a 3×2 timetable grid with one live cell.
 * `animated` lights the cells up one by one, then settles on the live cell (login, loaders).
 * `pulse`: change the number (e.g. on every keystroke) and the next cell flashes.
 * `celebrate`: every cell turns live, in sequence (successful login).
 */
export default function BrandMark({
  size = 40,
  showName = true,
  animated = false,
  pulse,
  celebrate = false,
  sx,
}) {
  const gap = Math.max(2, Math.round(size * 0.075));
  const pad = Math.round(size * 0.22);
  const [flash, setFlash] = useState(null);
  const lastPulse = useRef(pulse);

  useEffect(() => {
    if (pulse === undefined || pulse === lastPulse.current) return;
    lastPulse.current = pulse;
    setFlash((previous) => ({
      cell: ((previous?.cell ?? LIVE_CELL) + 1) % CELLS,
      key: (previous?.key ?? 0) + 1,
    }));
  }, [pulse]);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, ...sx }}>
      <Box
        aria-hidden
        sx={{
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: `${Math.round(size * 0.3)}px`,
          background: inkGradient,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: `${gap}px`,
          padding: `${pad}px`,
          boxSizing: 'border-box',
          boxShadow: '0 10px 22px -10px rgba(11,11,18,.65), inset 0 1px 0 rgba(255,255,255,.16)',
        }}
      >
        {Array.from({ length: CELLS }, (_, index) => {
          const live = index === LIVE_CELL;
          return (
            <Box
              key={index}
              component={motion.span}
              initial={animated ? { opacity: 0, scale: 0.4 } : false}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                delay: animated ? 0.15 + index * 0.07 : 0,
                type: 'spring',
                stiffness: 420,
                damping: 24,
              }}
              sx={{
                position: 'relative',
                overflow: 'hidden',
                borderRadius: `${Math.max(2, Math.round(size * 0.05))}px`,
                background: live ? liveGradient : 'rgba(255,255,255,.22)',
                boxShadow: live ? `0 0 ${Math.round(size * 0.18)}px rgba(124,92,255,.85)` : 'none',
              }}
            >
              <AnimatePresence>
                {flash?.cell === index && (
                  <motion.span
                    key={flash.key}
                    initial={{ opacity: 0.95 }}
                    animate={{ opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7, ease: 'easeOut' }}
                    style={{ ...overlay, background: 'rgba(255,255,255,.95)' }}
                  />
                )}
              </AnimatePresence>
              <motion.span
                initial={false}
                animate={{ opacity: celebrate ? 1 : 0 }}
                transition={{ duration: 0.25, delay: celebrate ? index * 0.05 : 0 }}
                style={{ ...overlay, background: liveGradient }}
              />
            </Box>
          );
        })}
      </Box>
      {showName && (
        <Typography
          component="span"
          sx={{ fontSize: Math.max(18, size * 0.5), fontWeight: 700, letterSpacing: '-0.04em' }}
        >
          {APP_NAME}
        </Typography>
      )}
    </Box>
  );
}
