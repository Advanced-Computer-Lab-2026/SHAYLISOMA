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
import { Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { AnimatedNumber } from '../../../motion';
import { displayFamily } from '../../../theme/tokens';
import { formatRelative } from '../../../utils/format';
import { announceNotificationsChanged, notificationsApi, onNotificationsChanged } from '../api';
import NotificationDialog from '../components/NotificationDialog';
import NotificationItem from '../components/NotificationItem';

const PAGE_SIZE = 10;
// The overview shows only the newest unread notification; the list holds every one
const WAITING_SIZE = 1;

// Both cards are solid (no glass gradient): a near-white list and a light lavender overview
const SURFACE = {
  list: { background: '#F8F9FC', backdropFilter: 'none', WebkitBackdropFilter: 'none' },
  overview: {
    background: '#F1EEFA',
    backdropFilter: 'none',
    WebkitBackdropFilter: 'none',
    border: '1px solid rgba(73,104,216,.14)',
    boxShadow: '0 6px 18px rgba(30,40,80,.05)',
  },
};
const INK = '#202431';
const ACCENT_TEXT = '#3F5BC9'; // #4968D8 deepened to keep 4.5:1 for small text on #F1EEFA

// REQ-5, REQ-117, REQ-119, REQ-120, REQ-121
// One screen: the list (every notification, one row each, actions always visible) on the left;
// a compact overview of what is unread on the right, without repeating the list.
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
  const listRef = useRef(null);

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
  const newest = waiting.data?.[0] ?? null;

  const changeStatus = (next) => {
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      if (next === 'all') params.delete('tab');
      else params.set('tab', next);
      params.delete('page');
      return params;
    });
  };

  // "Show unread": filter the list and move focus to it (no new state, just the existing tab)
  const showUnread = () => {
    changeStatus('unread');
    requestAnimationFrame(() => listRef.current?.focus());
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
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' },
          alignItems: 'start',
        }}
      >
        <Panel
          flush
          aria-label="Notifications"
          sx={{
            ...SURFACE.list,
            minHeight: 0,
            opacity: loading && data ? 0.6 : 1,
            transition: 'opacity 150ms',
          }}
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
                  ? 'Nothing unread. Earlier notifications stay under All.'
                  : 'Updates about schedules, requests and your account appear here as they happen.'
              }
              action={
                status === 'unread' ? (
                  <Button variant="outlined" size="small" onClick={() => changeStatus('all')}>
                    Show all notifications
                  </Button>
                ) : undefined
              }
              sx={{ py: 3 }}
            />
          ) : (
            <Box
              component="ul"
              ref={listRef}
              tabIndex={-1}
              aria-label={status === 'unread' ? 'Unread notifications' : 'All notifications'}
              sx={{ listStyle: 'none', m: 0, p: 0, '&:focus': { outline: 'none' } }}
            >
              {data.map((notification, index) => (
                <Box
                  component="li"
                  key={notification._id}
                  sx={{ borderTop: index > 0 ? rowRule : 0 }}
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

        {/* A compact overview: how many are unread, the newest one, and the way to all of them */}
        <Panel
          aria-labelledby="unread-overview-title"
          sx={{ ...SURFACE.overview, alignSelf: 'start', p: '18px 20px', color: INK }}
        >
          <Typography
            id="unread-overview-title"
            component="h2"
            sx={{ fontSize: 13, fontWeight: 500, color: 'text.secondary' }}
          >
            Unread
          </Typography>
          <Box
            sx={{
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 34,
              letterSpacing: '-0.03em',
              lineHeight: 1.15,
              color: INK,
            }}
          >
            {loading && !meta ? '—' : <AnimatedNumber value={unreadCount} />}
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {unreadCount
              ? `${unreadCount === 1 ? 'Notification' : 'Notifications'} you have not opened yet.`
              : 'Nothing new. You are all caught up.'}
          </Typography>

          {newest && (
            <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid rgba(17,17,17,.08)' }}>
              <Typography sx={{ fontSize: 12, fontWeight: 500, color: 'text.secondary' }}>
                Newest
              </Typography>
              <Box
                component="button"
                type="button"
                onClick={() => open(newest)}
                aria-label={`Open the newest unread notification: ${newest.title}`}
                sx={{
                  display: 'block',
                  width: '100%',
                  mt: 0.5,
                  p: 0,
                  border: 0,
                  bgcolor: 'transparent',
                  font: 'inherit',
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderRadius: '8px',
                  color: INK,
                  '&:hover .overview-title': { color: ACCENT_TEXT },
                  '&:focus-visible': {
                    outline: '2px solid',
                    outlineColor: 'accent.500',
                    outlineOffset: 2,
                  },
                }}
              >
                <Typography
                  className="overview-title"
                  component="span"
                  sx={{ display: 'block', fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}
                >
                  {newest.title}
                </Typography>
                <Typography
                  component="span"
                  variant="mono"
                  sx={{ display: 'block', fontSize: 12, color: 'text.secondary', mt: 0.25 }}
                >
                  {formatRelative(newest.createdAt)}
                </Typography>
              </Box>
            </Box>
          )}

          {unreadCount > 0 && (
            <Button
              fullWidth
              variant="outlined"
              onClick={showUnread}
              disabled={status === 'unread'}
              sx={{
                mt: 1.75,
                color: ACCENT_TEXT,
                borderColor: 'rgba(73,104,216,.35)',
                bgcolor: 'rgba(255,255,255,.7)',
                '&:hover': { borderColor: '#4968D8', bgcolor: '#FFFFFF' },
              }}
            >
              {status === 'unread' ? 'Showing unread' : `Show ${unreadCount} unread`}
            </Button>
          )}
        </Panel>
      </Box>

      <NotificationDialog notification={opened} onClose={() => setOpened(null)} />
    </PageLayout>
  );
}
