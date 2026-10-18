import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import DoneRounded from '@mui/icons-material/DoneRounded';
import IconButton from '@mui/material/IconButton';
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
        px: { xs: 1.5, sm: compact ? 2 : 3 },
        py: 1.25,
        bgcolor: isRead ? 'transparent' : tones.blue.bg,
        transition: 'background-color 200ms',
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      {/* A div, not a <button>: a button may not contain paragraphs */}
      <ButtonBase
        component="div"
        role="button"
        aria-label={`Open ${isRead ? '' : 'unread notification: '}${title}`}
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
          '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'accent.500' },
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
            bgcolor: isRead ? 'transparent' : tones.blue.solid,
          }}
        />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: isRead ? 500 : 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {!isRead && (
              <Box component="span" sx={visuallyHidden}>
                Unread:{' '}
              </Box>
            )}
            {title}
          </Typography>
          <Typography
            sx={{
              fontSize: 13,
              color: 'text.secondary',
              mt: 0.25,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              overflowWrap: 'anywhere',
            }}
          >
            {message}
          </Typography>
          <Tooltip title={formatDateTime(createdAt)}>
            <Typography
              variant="mono"
              component="p"
              sx={{ fontSize: 12, color: 'text.secondary', mt: 0.5 }}
            >
              {formatRelative(createdAt)}
            </Typography>
          </Tooltip>
        </Box>
      </ButtonBase>

      {!isRead && (
        <Box sx={{ flexShrink: 0 }}>
          <Tooltip title="Mark as read">
            <span>
              <IconButton
                aria-label={`Mark ${title} as read`}
                onClick={() => onMarkAsRead(notification)}
                disabled={busy}
                sx={{
                  display: { xs: 'inline-flex', sm: compact ? 'inline-flex' : 'none' },
                  width: 44,
                  height: 44,
                }}
              >
                {busy ? <CircularProgress size={18} color="inherit" /> : <DoneRounded />}
              </IconButton>
            </span>
          </Tooltip>
          <Button
            variant="outlined"
            size="small"
            onClick={() => onMarkAsRead(notification)}
            disabled={busy}
            startIcon={busy ? <CircularProgress size={14} color="inherit" /> : null}
            aria-label={`Mark ${title} as read`}
            sx={{
              display: { xs: 'none', sm: compact ? 'none' : 'inline-flex' },
              whiteSpace: 'nowrap',
            }}
          >
            Mark as read
          </Button>
        </Box>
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
