import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import DoneRounded from '@mui/icons-material/DoneRounded';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { palette, tones } from '../../../theme/tokens';
import { linkLabel } from '../notificationLinks';
import { formatDateTime, formatRelative, formatShortDateTime } from '../../../utils/format';

/**
 * REQ-5: one notification. Unread ones have a dot and a bold title.
 * Clicking the row opens it (`onOpen`); "Mark as read" only marks it (`onMarkAsRead`).
 */
export default function NotificationItem({
  notification,
  onOpen,
  onMarkAsRead,
  onGo,
  busy,
  compact,
}) {
  const { title, message, isRead, createdAt } = notification;
  if (!compact)
    return (
      <PageRow
        notification={notification}
        onOpen={onOpen}
        onMarkAsRead={onMarkAsRead}
        onGo={onGo}
        busy={busy}
      />
    );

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
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
};

// Within a day, "2 hours ago"; older, "12 Oct, 14:30"
const when = (date) =>
  Date.now() - new Date(date).getTime() < 86_400_000
    ? formatRelative(date)
    : formatShortDateTime(date);

/**
 * The Notifications page row (docs/approved-designs/Notifications): a dot (red when unread), the
 * title over the message, the time, then the one action: "Go to …" when the notification points
 * somewhere (solid while unread), and a tick to mark it read. The row fills its share of the list.
 */
function PageRow({ notification, onOpen, onMarkAsRead, onGo, busy }) {
  const { title, message, isRead, createdAt, link } = notification;
  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        px: { xs: 1.5, sm: '22px' },
        py: 1.25,
        bgcolor: isRead ? 'transparent' : 'rgba(10,132,255,.05)',
        transition: 'background-color 200ms',
        '&:hover': { bgcolor: isRead ? 'rgba(255,255,255,.55)' : 'rgba(10,132,255,.08)' },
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
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: 1.75,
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
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: isRead ? palette.ink[300] : palette.accent[600],
          }}
        />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            sx={{
              fontSize: 15,
              fontWeight: 600,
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
        </Box>
        <Tooltip title={formatDateTime(createdAt)}>
          <Typography
            component="span"
            sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0, whiteSpace: 'nowrap' }}
          >
            {when(createdAt)}
          </Typography>
        </Tooltip>
      </ButtonBase>
      {!isRead && (
        <Tooltip title="Mark as read">
          <span>
            <IconButton
              aria-label={`Mark ${title} as read`}
              onClick={() => onMarkAsRead(notification)}
              disabled={busy}
              size="small"
            >
              {busy ? <CircularProgress size={16} color="inherit" /> : <DoneRounded />}
            </IconButton>
          </span>
        </Tooltip>
      )}
      {link && onGo && (
        <Button
          variant={isRead ? 'outlined' : 'contained'}
          size="small"
          onClick={() => onGo(notification)}
          sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          {linkLabel(link)}
        </Button>
      )}
    </Box>
  );
}
