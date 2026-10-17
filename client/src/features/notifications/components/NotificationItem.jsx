import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { tones } from '../../../theme/tokens';
import { formatDateTime, formatRelative } from '../../../utils/format';

/**
 * REQ-5: one notification. Unread ones have a dot and a bold title.
 * Clicking the row opens it (`onOpen`); "Mark as read" only marks it (`onMarkAsRead`).
 */
export default function NotificationItem({ notification, onOpen, onMarkAsRead, busy, compact }) {
  const { title, message, isRead, createdAt } = notification;

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
        px: compact ? 2 : 2.5,
        py: compact ? 1.5 : 2,
        transition: 'background-color 200ms',
        '&:hover': { bgcolor: 'rgba(255,255,255,.45)' },
      }}
    >
      {/* A div, not a <button>: a button may not contain paragraphs */}
      <ButtonBase
        component="div"
        role="button"
        onClick={() => onOpen(notification)}
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'flex-start', // ButtonBase centers its content by default
          gap: 1.5,
          textAlign: 'left',
          borderRadius: 2,
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 8,
            height: 8,
            mt: compact ? 0.9 : 1,
            borderRadius: '50%',
            flexShrink: 0,
            // Unread: a glowing red bead, like StatusChip's dot
            ...(!isRead && {
              bgcolor: tones.blue.solid,
              backgroundImage:
                'radial-gradient(circle at 35% 30%, rgba(255,255,255,.85), rgba(255,255,255,0) 55%)',
              boxShadow: `0 0 0 2px rgba(255,255,255,.7), 0 0 8px ${tones.blue.glow}`,
            }),
          }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: compact ? 14 : 15, fontWeight: isRead ? 500 : 600 }}>
            {!isRead && (
              <Box component="span" sx={visuallyHidden}>
                Unread:{' '}
              </Box>
            )}
            {title}
          </Typography>
          <Typography sx={{ fontSize: compact ? 13 : 14, color: 'text.secondary', mt: 0.25 }}>
            {message}
          </Typography>
          <Tooltip title={formatDateTime(createdAt)}>
            <Typography
              variant="mono"
              component="p"
              sx={{ fontSize: compact ? 11 : 12, color: 'text.secondary', mt: 0.75 }}
            >
              {formatRelative(createdAt)}
            </Typography>
          </Tooltip>
        </Box>
      </ButtonBase>

      {!isRead && (
        <Button
          variant="outlined"
          size="small"
          onClick={() => onMarkAsRead(notification)}
          disabled={busy}
          startIcon={busy ? <CircularProgress size={14} color="inherit" /> : null}
          sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          Mark as read
        </Button>
      )}
    </Box>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
};
