import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { APP_NAME } from '../../constants/app';
import { ease } from '../../motion/tokens';
import { palette } from '../../theme/tokens';

// The GUC-coloured cells, the same as the Welcome page's logo
const CELL_COLORS = ['#FFFFFF', '#FFC20E', '#E2001A', '#FFFFFF'];

/**
 * The Advisa mark: an ink tile with a 2×2 grid of white, gold, red and white cells.
 * - `animated`: pops in (login, loaders)
 * - `pulse`: a number that changes on every keystroke; cell `pulse % 4` pops
 * - `state`: 'idle' | 'busy' (turns 45°) | 'done' (turns 90°, every cell lit)
 */
export default function BrandMark({
  size = 40,
  showName = true,
  animated = false,
  pulse,
  state = 'idle',
  celebrate = false,
  sx,
}) {
  const phase = celebrate ? 'done' : state;
  const typing = typeof pulse === 'number' && pulse > 0 && phase === 'idle';
  const pad = Math.round(size * 0.25);
  const gap = Math.max(2, Math.round(size * 0.075));

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, ...sx }}>
      <Box
        aria-hidden
        component={motion.div}
        initial={animated ? { scale: 0.4, opacity: 0 } : false}
        animate={{
          scale: phase === 'done' ? 1.08 : 1,
          opacity: 1,
          rotate: phase === 'done' ? 90 : phase === 'busy' ? 45 : 0,
        }}
        transition={{ duration: 0.6, ease: ease.overshoot }}
        sx={{
          width: size,
          height: size,
          flexShrink: 0,
          borderRadius: `${Math.round(size * 0.29)}px`,
          bgcolor: palette.ink[900],
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: `${gap}px`,
          p: `${pad}px`,
          boxSizing: 'border-box',
          boxShadow: size >= 32 ? '0 8px 20px rgba(0,0,0,.18)' : 'none',
        }}
      >
        {CELL_COLORS.map((color, index) => (
          <Box
            key={index}
            component={motion.span}
            animate={{ scale: typing && pulse % 4 === index ? 1.25 : 1 }}
            transition={{ duration: 0.25 }}
            sx={{ bgcolor: color, borderRadius: `${Math.max(1, Math.round(size * 0.05))}px` }}
          />
        ))}
      </Box>
      {showName && (
        <Typography
          component="span"
          sx={{ fontSize: Math.max(15, size * 0.6), fontWeight: 600, letterSpacing: '-0.02em' }}
        >
          {APP_NAME}
        </Typography>
      )}
    </Box>
  );
}
