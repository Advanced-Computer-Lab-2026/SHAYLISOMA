import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { labelFor } from '../../constants/labels';
import { duration, ease } from '../../motion/tokens';
import { tones } from '../../theme/tokens';

// AGENTS.md §7.4 — one mapping for the whole app. Add new statuses here, not in features.
const TONE_BY_STATUS = {
  // neutral
  NOT_STARTED: 'neutral',
  DRAFT: 'neutral',
  WITHDRAWN: 'neutral',
  SWAP_WITHDRAWN: 'neutral',
  EXPIRED: 'neutral',
  SWAP_EXPIRED: 'neutral',
  CANCELLED: 'neutral',
  UNPUBLISHED: 'neutral',
  // info
  READY_FOR_STUDENT_REVIEW: 'info',
  SWAP_REQUEST_OPEN: 'info',
  OPEN: 'info',
  IN_PROGRESS: 'info',
  // warning
  PENDING: 'warning',
  CHANGE_REQUEST_PENDING: 'warning',
  PENDING_APPROVAL: 'warning',
  AWAITING_PAYMENT_CHOICE: 'warning',
  DEFERRED_TO_NEXT_INSTALLMENT: 'warning',
  // success
  SCHEDULE_ASSIGNED: 'success',
  READY_TO_PROCESS: 'success',
  PROCESSED: 'success',
  SWAP_COMPLETED: 'success',
  COMPLETED: 'success',
  APPROVED: 'success',
  ACCEPTED: 'success',
  PAID: 'success',
  PASSED: 'success',
  PUBLISHED: 'success',
  ACTIVE: 'success',
  GOOD_STANDING: 'success',
  // error
  REJECTED: 'error',
  FAILED: 'error',
  UNATTENDED: 'error',
  INACTIVE: 'error',
  PROBATION: 'error',
  // special
  REOPENED: 'special',
  REFUNDED: 'special',
};

const toneFor = (status) => TONE_BY_STATUS[status] ?? 'neutral';

/**
 * <StatusChip status="READY_FOR_STUDENT_REVIEW" />
 * <StatusChip status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
 * Colour crossfades when the status changes. The label is always shown (never colour alone).
 */
export default function StatusChip({ status, label, size = 'medium', sx }) {
  const tone = tones[toneFor(status)];
  const small = size === 'small';

  return (
    <Box
      component={motion.span}
      initial={false}
      animate={{ backgroundColor: tone.bg, color: tone.fg }}
      transition={{ duration: duration.slow, ease: ease.standard }}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: small ? 1 : 1.25,
        height: small ? 22 : 26,
        borderRadius: 999,
        fontSize: small ? '0.75rem' : '0.8125rem',
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: 'nowrap',
        ...sx,
      }}
    >
      <Box
        component={motion.span}
        initial={false}
        animate={{ backgroundColor: tone.dot }}
        sx={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0 }}
      />
      {label ?? labelFor(status)}
    </Box>
  );
}
