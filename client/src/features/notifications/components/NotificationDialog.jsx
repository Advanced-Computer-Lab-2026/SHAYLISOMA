import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import { formatDateTime } from '../../../utils/format';
import { notificationAction } from '../notificationLinks';

/**
 * REQ-5: one notification opened in full. Opening never leaves the page by itself; when the
 * notification points somewhere, a "Go to …" button takes the user there.
 */
export default function NotificationDialog({ notification, onClose }) {
  const navigate = useNavigate();
  const link = notification?.link;

  return (
    <Dialog
      open={Boolean(notification)}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="notification-title"
    >
      {notification && (
        <>
          <DialogTitle id="notification-title" sx={{ overflowWrap: 'anywhere' }}>
            {notification.title}
          </DialogTitle>
          <DialogContent>
            <DialogContentText
              sx={{
                color: 'text.primary',
                fontSize: 15,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
              }}
            >
              {notification.message}
            </DialogContentText>
            <Typography
              variant="mono"
              component="p"
              sx={{ fontSize: 12, color: 'text.secondary', mt: 1.5 }}
            >
              {formatDateTime(notification.createdAt)}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose} color="inherit" autoFocus={!link}>
              Close
            </Button>
            {link && (
              <Button
                variant="contained"
                endIcon={<ArrowForwardRounded />}
                onClick={() => {
                  onClose();
                  navigate(link);
                }}
                autoFocus
              >
                {notificationAction(link, notification.type)}
              </Button>
            )}
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
