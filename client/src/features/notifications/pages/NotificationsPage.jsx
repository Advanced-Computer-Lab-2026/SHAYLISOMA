import DoneAllRounded from '@mui/icons-material/DoneAllRounded';
import NotificationsNoneRounded from '@mui/icons-material/NotificationsNoneRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Pager } from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { AnimatedNumber } from '../../../motion';
import { displayFamily, palette } from '../../../theme/tokens';
import { announceNotificationsChanged, notificationsApi, onNotificationsChanged } from '../api';
import NotificationDialog from '../components/NotificationDialog';
import NotificationItem from '../components/NotificationItem';
import { linkLabel } from '../notificationLinks';

const PAGE_SIZE = 10;
const WAITING_SIZE = 5;

// REQ-5, REQ-117, REQ-119, REQ-120, REQ-121
// One screen (docs/approved-designs/Notifications): the list with one action per row on the
// left; what is waiting on you (black) on the right.
export default function NotificationsPage() {
  const toast = useToast();
  const navigate = useNavigate();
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
  // REQ-5: requests already on their way. busyId only disables the buttons after the next render,
  // so a fast double click would send the same request twice; this lock stops it at once
  const inFlight = useRef(new Set());
  const [opened, setOpened] = useState(null);

  const { data, meta, loading, error, reload } = useFetch(
    () => notificationsApi.list({ status, page, limit: PAGE_SIZE }),
    [status, page],
  );
  // The unread ones that lead somewhere: the "waiting on you" card
  const waiting = useFetch(
    () => notificationsApi.list({ status: 'unread', page: 1, limit: WAITING_SIZE }),
    [],
  );

  // Changes made from the bell (e.g. "Mark all as read") show up here too
  useEffect(() => onNotificationsChanged(reload), [reload]);
  useEffect(() => onNotificationsChanged(waiting.reload), [waiting.reload]);

  const unreadCount = meta?.unreadCount ?? 0;
  const pageCount = meta ? Math.ceil(meta.total / meta.limit) : 0;
  const actionable = (waiting.data ?? []).filter((notification) => notification.link);

  const changeStatus = (next) => {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (next === 'all') params.delete('tab');
      else params.set('tab', next);
      params.delete('page');
      return params;
    });
  };

  const markAsRead = async (notification) => {
    if (inFlight.current.has(notification._id)) return;
    inFlight.current.add(notification._id);
    setBusyId(notification._id);
    try {
      await notificationsApi.markAsRead(notification._id);
      // In "Unread", the item disappears; don't leave the user on a page that is now empty
      if (status === 'unread' && data.length === 1 && page > 1) setPage(page - 1);
      announceNotificationsChanged(); // refreshes the bell badge and this list
    } catch (err) {
      toast.error(err);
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
      toast.success(message);
      setPage(1);
      announceNotificationsChanged();
    } catch (err) {
      toast.error(err);
    } finally {
      inFlight.current.delete('all');
      setBusyId(null);
    }
  };

  // Every notification opens in full; its "Go to …" button (if any) leads to the page
  const open = (notification) => {
    if (!notification.isRead) markAsRead(notification);
    setOpened(notification);
  };

  // A row's action: mark it read (it has been acted on) and go where it points
  const go = (notification) => {
    if (!notification.isRead) markAsRead(notification);
    navigate(notification.link);
  };

  return (
    <PageLayout
      title="Notifications"
      subtitle="Updates about your account, schedule and requests."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Notifications' }]}
      actions={
        <Button
          variant="outlined"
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
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Panel
          flush
          sx={{ minHeight: 0, opacity: loading && data ? 0.6 : 1, transition: 'opacity 150ms' }}
        >
          <PanelBar
            end={meta && `${meta.total} ${meta.total === 1 ? 'notification' : 'notifications'}`}
          >
            <PillTabs
              label="Show notifications"
              value={status}
              onChange={changeStatus}
              items={[
                { value: 'all', label: 'All', count: status === 'all' ? meta?.total : undefined },
                { value: 'unread', label: 'Unread', count: unreadCount },
              ]}
            />
          </PanelBar>

          {loading && !data ? (
            <LoadingState variant="table" rows={5} columns={1} />
          ) : error ? (
            <ErrorState
              title="We couldn't load your notifications"
              error={error}
              onRetry={reload}
              sx={{ m: 2 }}
            />
          ) : !data?.length ? (
            <EmptyState
              icon={NotificationsNoneRounded}
              title={status === 'unread' ? "You're all caught up" : 'No notifications yet'}
              description={
                status === 'unread'
                  ? 'You have no unread notifications.'
                  : 'Updates about your schedule and requests will show up here.'
              }
              sx={{ py: 4 }}
            />
          ) : (
            // The rows share the card's height (up to 100px each); the list scrolls past that
            <Box
              component="ul"
              sx={{
                listStyle: 'none',
                m: 0,
                p: 0,
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {data.map((notification, index) => (
                <Box
                  component="li"
                  key={notification._id}
                  sx={{
                    flex: '1 0 auto',
                    minHeight: 64,
                    maxHeight: 100,
                    borderTop: index > 0 ? rowRule : 0,
                  }}
                >
                  <NotificationItem
                    notification={notification}
                    onOpen={open}
                    onMarkAsRead={markAsRead}
                    onGo={go}
                    busy={busyId === notification._id}
                  />
                </Box>
              ))}
            </Box>
          )}

          {meta && data?.length > 0 && (
            <Box
              sx={{
                mt: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                px: '22px',
                py: 1.25,
                borderTop: rowRule,
                fontSize: 14,
                color: 'text.secondary',
              }}
            >
              <span>
                Showing {(page - 1) * meta.limit + 1}–{Math.min(page * meta.limit, meta.total)} of{' '}
                {meta.total}
              </span>
              {pageCount > 1 && <Pager page={page} pages={pageCount} onChange={setPage} />}
            </Box>
          )}
        </Panel>

        {/* What only the user can do right now: unread notifications that lead somewhere */}
        <InkPanel
          aria-label="Waiting on you"
          sx={{
            alignSelf: 'start',
            maxHeight: { lg: '100%' },
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
          }}
        >
          <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.7)' }}>
            Waiting on you
          </Typography>
          <Box
            sx={{
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: 40,
              letterSpacing: '-0.04em',
              lineHeight: 1.15,
            }}
          >
            <AnimatedNumber value={unreadCount} />
          </Box>
          <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.7)', mb: 1 }}>
            {unreadCount
              ? `Unread ${unreadCount === 1 ? 'notification' : 'notifications'}; the newest that need you are below`
              : 'Nothing new. You are all caught up.'}
          </Typography>
          <Box sx={{ minHeight: 0, overflowY: 'auto' }}>
            {actionable.map((notification) => (
              <Box
                key={notification._id}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 1.5,
                  py: 1,
                  borderTop: '1px solid rgba(255,255,255,.1)',
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 500 }} noWrap>
                    {notification.title}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.6)' }}>
                    {linkLabel(notification.link)}
                  </Typography>
                </Box>
                <Box
                  component="button"
                  type="button"
                  onClick={() => go(notification)}
                  aria-label={`Open ${notification.title}`}
                  sx={{
                    flexShrink: 0,
                    border: 0,
                    cursor: 'pointer',
                    font: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    px: 2,
                    height: 32,
                    borderRadius: 999,
                    bgcolor: palette.ember[500],
                    color: palette.ink[900],
                    '&:hover': { bgcolor: palette.ember[300] },
                    '&:focus-visible': { outline: '2px solid #FFFFFF', outlineOffset: 2 },
                  }}
                >
                  Open
                </Box>
              </Box>
            ))}
          </Box>
        </InkPanel>
      </Box>

      <NotificationDialog notification={opened} onClose={() => setOpened(null)} />
    </PageLayout>
  );
}
