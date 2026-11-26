import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { Fragment, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import NotificationBell from '../../../components/layout/NotificationBell';
import { useToast } from '../../../hooks/useToast';
import { announceNotificationsChanged, notificationsApi } from '../api';
import { useUnreadCount } from '../useUnreadCount';
import NotificationItem from './NotificationItem';
import NotificationDialog from './NotificationDialog';

const PREVIEW_SIZE = 5;

/** REQ-5: the top-bar bell — live unread badge and the latest notifications in a popover. */
export default function NotificationCenter() {
  const count = useUnreadCount();
  const navigate = useNavigate();
  const toast = useToast();
  const [state, setState] = useState({ items: null, loading: false, error: null });
  const [busyId, setBusyId] = useState(null);
  // REQ-5: requests already on their way. busyId only disables the buttons after the next render,
  // so a fast double click would send the same request twice; this lock stops it at once
  const inFlight = useRef(new Set());
  const [opened, setOpened] = useState(null);

  const load = async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await notificationsApi.list({ limit: PREVIEW_SIZE });
      setState({ items: data, loading: false, error: null });
    } catch (error) {
      setState({ items: null, loading: false, error });
    }
  };

  const markAsRead = async (notification) => {
    if (inFlight.current.has(notification._id)) return;
    inFlight.current.add(notification._id);
    setBusyId(notification._id);
    try {
      await notificationsApi.markAsRead(notification._id);
      setState((prev) => ({
        ...prev,
        items: prev.items?.map((n) => (n._id === notification._id ? { ...n, isRead: true } : n)),
      }));
      announceNotificationsChanged();
    } catch (error) {
      toast.error(error);
    } finally {
      inFlight.current.delete(notification._id);
      setBusyId(null);
    }
  };

  const markAllAsRead = async () => {
    if (inFlight.current.has('all')) return;
    inFlight.current.add('all');
    setBusyId('all');
    try {
      const { message } = await notificationsApi.markAllAsRead();
      setState((prev) => ({ ...prev, items: prev.items?.map((n) => ({ ...n, isRead: true })) }));
      announceNotificationsChanged();
      toast.success(message);
    } catch (error) {
      toast.error(error);
    } finally {
      inFlight.current.delete('all');
      setBusyId(null);
    }
  };

  return (
    <>
      <NotificationBell count={count} onOpen={load}>
        {({ close }) => {
          const open = (notification) => {
            close();
            if (!notification.isRead) markAsRead(notification);
            setOpened(notification);
          };

          return (
            <Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  px: 2,
                  py: 1.5,
                }}
              >
                <Typography variant="h6">Notifications</Typography>
                <Button size="small" onClick={markAllAsRead} disabled={!count || busyId === 'all'}>
                  Mark all as read
                </Button>
              </Box>
              <Divider />

              {state.loading && !state.items && (
                <Box sx={{ p: 2 }}>
                  {[0, 1, 2].map((i) => (
                    <Box key={i} sx={{ mb: 1.5 }}>
                      <Skeleton width="50%" />
                      <Skeleton width="90%" />
                    </Box>
                  ))}
                </Box>
              )}
              {state.error && (
                <ErrorState
                  title="We couldn't load your notifications"
                  error={state.error}
                  onRetry={load}
                  sx={{ py: 3 }}
                />
              )}
              {state.items?.length === 0 && (
                <EmptyState
                  icon={NotificationsNoneRounded}
                  title="No notifications yet"
                  description="New notifications will show up here."
                  sx={{ py: 4 }}
                />
              )}
              {state.items?.length > 0 && (
                <Box sx={{ maxHeight: 400, overflowY: 'auto' }}>
                  {state.items.map((notification, index) => (
                    <Fragment key={notification._id}>
                      {index > 0 && <Divider />}
                      <NotificationItem
                        compact
                        notification={notification}
                        onOpen={open}
                        onMarkAsRead={markAsRead}
                        busy={busyId === notification._id}
                      />
                    </Fragment>
                  ))}
                </Box>
              )}

              <Divider />
              <Box sx={{ p: 1 }}>
                <Button
                  fullWidth
                  onClick={() => {
                    close();
                    navigate('/notifications');
                  }}
                >
                  View all notifications
                </Button>
              </Box>
            </Box>
          );
        }}
      </NotificationBell>
      <NotificationDialog notification={opened} onClose={() => setOpened(null)} />
    </>
  );
}
