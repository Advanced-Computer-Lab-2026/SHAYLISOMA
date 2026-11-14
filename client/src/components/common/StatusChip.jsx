import Box from '@mui/material/Box';
import { motion, useReducedMotion } from 'motion/react';
import { labelFor } from '../../constants/labels';
import { duration, ease } from '../../motion/tokens';
import { toneFor } from '../../theme/statusTones';

/**
 * <StatusChip status="READY_FOR_STUDENT_REVIEW" />
 * <StatusChip status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
 * A flat tinted pill with a dot. Statuses that wait on someone (in review, pending) pulse their
 * dot. The colour crossfades when the status changes; the label is always shown.
 */
export default function StatusChip({ status, label, size = 'medium', sx }) {
  const tone = toneFor(status);
  const small = size === 'small';
  const reduceMotion = useReducedMotion();
  const fade = { duration: duration.base, ease: ease.standard };

  return (
    <Box
      component={motion.span}
      className="status-chip"
      initial={false}
      animate={{ backgroundColor: tone.bg, color: tone.fg }}
      transition={fade}
      sx={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: small ? 0.75 : 0.875,
        pl: small ? 0.875 : 1,
        pr: small ? 1.125 : 1.375,
        height: small ? 24 : 28,
        borderRadius: 999,
        fontSize: small ? '0.75rem' : '0.8125rem',
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ position: 'relative', width: 8, height: 8, flexShrink: 0 }}
      >
        {tone.live && !reduceMotion && (
          <Box
            component={motion.span}
            animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
            sx={{ position: 'absolute', inset: 0, borderRadius: '50%', bgcolor: tone.solid }}
          />
        )}
        <Box
          component={motion.span}
          initial={false}
          animate={{ backgroundColor: tone.solid }}
          transition={fade}
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
          }}
        />
      </Box>
      {label ?? labelFor(status)}
    </Box>
  );
}
