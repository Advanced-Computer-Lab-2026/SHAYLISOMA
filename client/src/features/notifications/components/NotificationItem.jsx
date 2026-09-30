import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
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
        bgcolor: isRead ? 'transparent' : 'accent.50',
        transition: 'background-color 200ms',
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
            mt: 0.9,
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: isRead ? 'transparent' : 'accent.main',
          }}
        />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: isRead ? 500 : 700 }}>
            {!isRead && (
              <Box component="span" sx={visuallyHidden}>
                Unread:{' '}
              </Box>
            )}
            {title}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
            {message}
          </Typography>
          <Tooltip title={formatDateTime(createdAt)}>
            <Typography
              variant="mono"
              component="p"
              sx={{ fontSize: 11, color: 'text.secondary', mt: 0.75 }}
            >
              {formatRelative(createdAt)}
            </Typography>
          </Tooltip>
        </Box>
      </ButtonBase>

      {!isRead && (
        <Button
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
