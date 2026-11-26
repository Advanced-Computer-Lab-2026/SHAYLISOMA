import Box from '@mui/material/Box';
import { keyframes } from '@emotion/react';
import { labelFor } from '../../constants/labels';
import { toneFor } from '../../theme/statusTones';

const livePulse = keyframes`
  from { transform: scale(1); opacity: 0.55; }
  to { transform: scale(2.6); opacity: 0; }
`;

/**
 * <StatusChip status="READY_FOR_STUDENT_REVIEW" />
 * <StatusChip status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
 * A flat tinted pill with a dot. Statuses that wait on someone (in review, pending) pulse their
 * dot. The colour crossfades when the status changes; the label is always shown.
 */
export default function StatusChip({ status, label, size = 'medium', sx }) {
  const tone = toneFor(status);
  const small = size === 'small';

  return (
    <Box
      component="span"
      className="status-chip"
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
        bgcolor: tone.bg,
        color: tone.fg,
        transition:
          'background-color 250ms cubic-bezier(0.2, 0.8, 0.2, 1), color 250ms cubic-bezier(0.2, 0.8, 0.2, 1)',
        ...sx,
      }}
    >
      <Box
        component="span"
        aria-hidden
        sx={{ position: 'relative', width: 8, height: 8, flexShrink: 0 }}
      >
        {tone.live && (
          <Box
            component="span"
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              bgcolor: tone.solid,
              animation: `${livePulse} 1.8s ease-out infinite`,
              '@media (prefers-reduced-motion: reduce)': { display: 'none' },
            }}
          />
        )}
        <Box
          component="span"
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            bgcolor: tone.solid,
            transition: 'background-color 250ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          }}
        />
      </Box>
      {label ?? labelFor(status)}
    </Box>
  );
}
