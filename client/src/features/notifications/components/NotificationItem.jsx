import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import CircularProgress from '@mui/material/CircularProgress';
import DoneRounded from '@mui/icons-material/DoneRounded';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { tones } from '../../../theme/tokens';
import { linkLabel, notificationAction } from '../notificationLinks';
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

// The unread marker on the page rows (the bell keeps its own look)
const UNREAD_DOT = '#4968D8';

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
 * The Notifications page row: title, then the message (wrapping in full), then the time. Unread
 * rows carry a small accent dot, a bolder title and a faint wash; read rows are plain. Actions sit
 * on the right (below on phones), always visible and always the same style: "Mark as read" as a
 * quiet text button while unread, and "Go to …" as an outlined pill when the notification points
 * somewhere. Clicking the text opens the notification in full.
 */
function PageRow({ notification, onOpen, onMarkAsRead, onGo, busy }) {
  const { title, message, isRead, createdAt, link } = notification;
  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: { xs: 'wrap', sm: 'nowrap' },
        alignItems: 'flex-start',
        columnGap: 1.5,
        rowGap: 1,
        px: { xs: 1.75, sm: '22px' },
        py: 1.5,
        bgcolor: isRead ? 'transparent' : 'rgba(73,104,216,.05)',
        transition: 'background-color 200ms',
        '&:hover': { bgcolor: isRead ? 'rgba(17,17,17,.025)' : 'rgba(73,104,216,.08)' },
      }}
    >
      {/* A div, not a <button>: a button may not contain paragraphs */}
      <ButtonBase
        component="div"
        role="button"
        aria-label={`Open ${isRead ? '' : 'unread notification: '}${title}`}
        onClick={() => onOpen(notification)}
        sx={{
          flex: '1 1 260px',
          minWidth: 0,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'flex-start',
          gap: 1.5,
          textAlign: 'left',
          borderRadius: '10px',
          '&.Mui-focusVisible': {
            outline: '2px solid',
            outlineColor: 'accent.500',
            outlineOffset: 2,
          },
        }}
      >
        {/* the unread marker: a small dot (plus the hidden "Unread:" for screen readers) */}
        <Box
          aria-hidden
          sx={{
            width: 8,
            height: 8,
            mt: '7px',
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: isRead ? 'transparent' : UNREAD_DOT,
          }}
        />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            sx={{
              fontSize: 14.5,
              lineHeight: 1.35,
              fontWeight: isRead ? 500 : 600,
              color: 'text.primary',
              overflowWrap: 'anywhere',
            }}
          >
            {!isRead && (
              <Box component="span" sx={visuallyHidden}>
                Unread:{' '}
              </Box>
            )}
            {title}
          </Typography>
          {message && (
            <Typography
              sx={{
                fontSize: 13,
                lineHeight: 1.45,
                color: 'text.secondary',
                mt: 0.25,
                overflowWrap: 'anywhere',
              }}
            >
              {message}
            </Typography>
          )}
          <Tooltip title={formatDateTime(createdAt)}>
            <Typography
              component="span"
              variant="mono"
              sx={{ display: 'inline-block', fontSize: 12, color: 'text.secondary', mt: 0.5 }}
            >
              {when(createdAt)}
            </Typography>
          </Tooltip>
        </Box>
      </ButtonBase>

      {(!isRead || (link && onGo)) && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexShrink: 0,
            // phones: the actions line up under the text, after the dot
            pl: { xs: 2.5, sm: 0 },
          }}
        >
          {!isRead && (
            <Button
              size="small"
              onClick={() => onMarkAsRead(notification)}
              disabled={busy}
              startIcon={busy ? <CircularProgress size={14} color="inherit" /> : <DoneRounded />}
              aria-label={`Mark ${title} as read`}
              sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}
            >
              Mark as read
            </Button>
          )}
          {link && onGo && (
            <Button
              variant="outlined"
              size="small"
              onClick={() => onGo(notification)}
              sx={{ whiteSpace: 'nowrap' }}
            >
              {notification.type?.startsWith('DELEGATOR_')
                ? notificationAction(link, notification.type)
                : linkLabel(link)}
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}
