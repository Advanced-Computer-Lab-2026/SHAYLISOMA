import DoneAllRounded from '@mui/icons-material/DoneAllRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CircularProgress from '@mui/material/CircularProgress';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { announceNotificationsChanged, notificationsApi, onNotificationsChanged } from '../api';
import NotificationDialog from '../components/NotificationDialog';
import NotificationItem from '../components/NotificationItem';

const PAGE_SIZE = 10;

// REQ-5, REQ-117, REQ-119, REQ-120, REQ-121
export default function NotificationsPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = searchParams.get('tab') === 'unread' ? 'unread' : 'all';
  const requestedPage = Number(searchParams.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const setPage = (next) =>
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (next === 1) params.delete('page');
      else params.set('page', String(next));
      return params;
    });
  const [busyId, setBusyId] = useState(null);
  const [opened, setOpened] = useState(null);

  const { data, meta, loading, error, reload } = useFetch(
    () => notificationsApi.list({ status, page, limit: PAGE_SIZE }),
    [status, page],
  );

  // Changes made from the bell (e.g. "Mark all as read") show up here too
  useEffect(() => onNotificationsChanged(reload), [reload]);

  const unreadCount = meta?.unreadCount ?? 0;
  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;

  const changeStatus = (_event, next) => {
    if (!next) return; // keep one option selected
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (next === 'all') params.delete('tab');
      else params.set('tab', next);
      params.delete('page');
      return params;
    });
  };

  const markAsRead = async (notification) => {
    setBusyId(notification._id);
    try {
      await notificationsApi.markAsRead(notification._id);
      // In "Unread", the item disappears; don't leave the user on a page that is now empty
      if (status === 'unread' && data.length === 1 && page > 1) setPage(page - 1);
      announceNotificationsChanged(); // refreshes the bell badge and this list
    } catch (err) {
      toast.error(err);
    } finally {
      setBusyId(null);
    }
  };

  const markAllAsRead = async () => {
    setBusyId('all');
    try {
      const { message } = await notificationsApi.markAllAsRead();
      toast.success(message);
      setPage(1);
      announceNotificationsChanged();
    } catch (err) {
      toast.error(err);
    } finally {
      setBusyId(null);
    }
  };

  // Every notification opens in full; its "Go to …" button (if any) leads to the page
  const open = (notification) => {
    if (!notification.isRead) markAsRead(notification);
    setOpened(notification);
  };

  return (
    <PageLayout
      title="Notifications"
      subtitle="Updates about your account, schedule and requests."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Notifications' }]}
      maxWidth={960}
      actions={
        <Button
          variant="contained"
          startIcon={
            busyId === 'all' ? <CircularProgress size={16} color="inherit" /> : <DoneAllRounded />
          }
          onClick={markAllAsRead}
          disabled={!unreadCount || busyId === 'all'}
        >
          Mark all as read
        </Button>
      }
    >
      <Stack
        direction="row"
        spacing={2}
        sx={{ mb: 2, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <ToggleButtonGroup
          exclusive
          size="small"
          value={status}
          onChange={changeStatus}
          aria-label="Show notifications"
        >
          <ToggleButton value="all">All</ToggleButton>
          <ToggleButton value="unread">Unread ({unreadCount})</ToggleButton>
        </ToggleButtonGroup>
        {meta && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {meta.total} {meta.total === 1 ? 'notification' : 'notifications'}
          </Typography>
        )}
      </Stack>

      {loading && !data && <LoadingState variant="table" rows={5} columns={1} />}

      {error && (
        <Card>
          <ErrorState title="We couldn't load your notifications" error={error} onRetry={reload} />
        </Card>
      )}

      {!error && data?.length === 0 && (
        <Card>
          <EmptyState
            icon={NotificationsNoneRounded}
            title={status === 'unread' ? "You're all caught up" : 'No notifications yet'}
            description={
              status === 'unread'
                ? 'You have no unread notifications.'
                : 'Updates about your schedule and requests will show up here.'
            }
          />
        </Card>
      )}

      {!error && data?.length > 0 && (
        // One screen: the list scrolls inside its card and the pager stays in view
        <Card
          className="page-fill"
          sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity 150ms', overflowY: 'auto' }}
        >
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {data.map((notification, index) => (
              <Box
                component="li"
                key={notification._id}
                sx={{ borderTop: index > 0 ? '1px solid' : 0, borderColor: 'divider' }}
              >
                <NotificationItem
                  notification={notification}
                  onOpen={open}
                  onMarkAsRead={markAsRead}
                  busy={busyId === notification._id}
                />
              </Box>
            ))}
          </Box>
        </Card>
      )}

      <NotificationDialog notification={opened} onClose={() => setOpened(null)} />

      {pageCount > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1.5 }}>
          <Pagination count={pageCount} page={page} onChange={(_event, next) => setPage(next)} />
        </Box>
      )}
    </PageLayout>
  );
}
