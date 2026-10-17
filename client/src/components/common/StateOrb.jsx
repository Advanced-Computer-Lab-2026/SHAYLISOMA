import Box from '@mui/material/Box';
import { motion, useReducedMotion } from 'motion/react';
import { liquid } from '../../theme/tokens';

const TINTS = {
  // [orb tint, ring colour, the two orbiting beads]
  neutral: ['rgba(255,255,255,.0)', 'rgba(17,17,17,.08)', ['#E2001A', '#FFC20E']],
  error: ['rgba(255,59,48,.16)', 'rgba(255,59,48,.22)', ['#FF453A', '#FF9F0A']],
};

/**
 * The glass orb that heads empty and error states: a floating liquid-glass bubble holding the
 * icon, glass rings rippling out behind it and two small beads orbiting it.
 *   <StateOrb icon={InboxRounded} />   <StateOrb icon={ErrorOutlineRounded} tone="error" />
 */
export default function StateOrb({ icon: Icon, tone = 'neutral', size = 76 }) {
  const reduceMotion = useReducedMotion();
  const [tint, ring, beads] = TINTS[tone] ?? TINTS.neutral;
  const still = reduceMotion ? { animate: undefined } : {};

  return (
    <Box
      aria-hidden
      sx={{ position: 'relative', width: size * 2, height: size * 1.7, mx: 'auto', mb: 1.5 }}
    >
      {/* Rings rippling out */}
      {!reduceMotion &&
        [0, 1.4].map((delay) => (
          <Box
            key={delay}
            component={motion.span}
            animate={{ scale: [0.85, 1.6], opacity: [0.7, 0] }}
            transition={{ duration: 2.8, delay, repeat: Infinity, ease: 'easeOut' }}
            sx={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: size,
              height: size,
              ml: `${-size / 2}px`,
              mt: `${-size / 2}px`,
              borderRadius: '50%',
              border: `1.5px solid ${ring}`,
            }}
          />
        ))}
      {/* Orbiting beads */}
      {beads.map((color, index) => (
        <Box
          key={color}
          component={motion.span}
          animate={{ rotate: index ? -360 : 360 }}
          transition={{ duration: index ? 9 : 6.5, repeat: Infinity, ease: 'linear' }}
          {...still}
          sx={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            width: size * (index ? 1.55 : 1.3),
            height: size * (index ? 1.1 : 1.3),
            ml: `${(-size * (index ? 1.55 : 1.3)) / 2}px`,
            mt: `${(-size * (index ? 1.1 : 1.3)) / 2}px`,
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              top: -5,
              left: '50%',
              width: index ? 9 : 11,
              height: index ? 9 : 11,
              borderRadius: '50%',
              backgroundImage: `${liquid.gloss}, linear-gradient(180deg, ${color}, ${color})`,
              boxShadow: `${liquid.glossInset}, 0 0 10px ${color}`,
            }}
          />
        </Box>
      ))}
      {/* The orb */}
      <Box
        component={motion.div}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        {...still}
        sx={{
          ...liquid.card,
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: size,
          height: size,
          ml: `${-size / 2}px`,
          mt: `${-size / 2}px`,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          backgroundColor: tint,
          color: tone === 'error' ? 'error.main' : 'text.primary',
          '& svg': { fontSize: size * 0.4, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.12))' },
        }}
      >
        {Icon && <Icon />}
      </Box>
    </Box>
  );
}
