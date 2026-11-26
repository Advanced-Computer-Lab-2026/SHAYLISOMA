import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { labelFor } from '../../constants/labels';
import { duration, ease } from '../../motion/tokens';
import { toneFor } from '../../theme/statusTones';

/**
 * <StatusChip status="READY_FOR_STUDENT_REVIEW" />
 * <StatusChip status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
 * A soft pill; the colour crossfades when the status changes. The label is always shown.
 */
export default function StatusChip({ status, label, size = 'medium', sx }) {
  const tone = toneFor(status);
  const small = size === 'small';

  return (
    <Box
      component={motion.span}
      initial={false}
      animate={{ backgroundColor: tone.bg, color: tone.fg }}
      transition={{ duration: duration.base, ease: ease.standard }}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        px: small ? 1.125 : 1.375,
        height: small ? 22 : 26,
        borderRadius: 999,
        fontSize: '0.75rem',
        fontWeight: 500,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      {label ?? labelFor(status)}
    </Box>
  );
}
