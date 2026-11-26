import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import CloseRounded from '@mui/icons-material/CloseRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import SyncRounded from '@mui/icons-material/SyncRounded';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { Panel, Tile } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { tones } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { calendarApi } from '../api';

const results = {
  connected: [
    'success',
    'Google Calendar connected. Sync your processed schedule when you are ready.',
  ],
  cancelled: ['info', 'Calendar connection cancelled. You can connect again at any time.'],
  error: ['error', 'Google Calendar could not connect. Check your login and try connecting again.'],
};

const resultColor = { success: tones.green.fg, info: 'text.primary', error: tones.red.fg };

// REQ-116
// One slim row above the timetable, so My schedule stays one screen: what the connection is
// doing on the left (the tooltip holds the whole sentence when it is cut), its actions on the right.
export default function CalendarConnectionCard({ processed, version, scheduleId }) {
  const { data, loading, error, reload } = useFetch(calendarApi.status, []);
  const [busy, setBusy] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [search, setSearch] = useSearchParams();
  const toast = useToast();
  const result = results[search.get('calendar')];
  const hasScheduleChanged =
    data?.lastSyncedAt &&
    (String(data.syncedSchedule) !== String(scheduleId) || data.syncedVersion !== version);
  async function run(action) {
    setBusy(action);
    try {
      const response = await calendarApi[action]();
      if (action === 'connect') {
        window.location.assign(response.data.url);
        return;
      }
      toast.success(response.message);
      setConfirmDisconnect(false);
      reload();
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy('');
    }
  }
  const dismissResult = () => {
    const next = new URLSearchParams(search);
    next.delete('calendar');
    setSearch(next, { replace: true });
  };

  // Coming back from Google, the result leads until it is dismissed; then the usual status
  const message = result
    ? result[1]
    : error
      ? error.message || 'Google Calendar status could not be loaded.'
      : [
          !data?.configured
            ? 'Google Calendar is not configured yet. Contact the Administrator to enable it.'
            : data.connected
              ? 'Connected. Sync creates recurring classes in your Advisa calendar, in Cairo time.'
              : 'Connect your Google account to add your processed timetable to Google Calendar.',
          data?.lastSyncedAt &&
            `Last synchronized: ${formatDateTime(data.lastSyncedAt)}${
              hasScheduleChanged ? ' · Schedule changed; sync again.' : '.'
            }`,
          !processed && 'Synchronization becomes available after your schedule is processed.',
        ]
          .filter(Boolean)
          .join(' ');

  // Not configured: nothing can be done here, so it folds into one quiet row that says why when
  // opened (progressive disclosure). Every other state keeps the full row and its actions.
  if (!loading && !error && !result && data && !data.configured) {
    return (
      <Panel aria-label="Google Calendar" sx={{ p: '4px 14px', borderRadius: '18px' }}>
        <Box component="details">
          <Box
            component="summary"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              py: 1,
              cursor: 'pointer',
              fontSize: 13,
              color: 'text.secondary',
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            <EventAvailableRounded sx={{ fontSize: 18 }} />
            <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
              Google Calendar
            </Box>
            · Not available yet
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary', pb: 1.25 }}>
            Google Calendar isn&rsquo;t configured for Advisa yet, so it can&rsquo;t be connected.
            Contact the Administrator to enable it.
            {!processed &&
              ' Once it is available, syncing also needs your schedule to be processed.'}
          </Typography>
        </Box>
      </Panel>
    );
  }

  return (
    <Panel
      aria-label="Google Calendar"
      sx={{
        p: '10px 14px 10px 12px',
        borderRadius: '18px',
        display: 'flex',
        alignItems: 'center',
        flexWrap: { xs: 'wrap', md: 'nowrap' },
        gap: 1.5,
      }}
    >
      <Tile color={data?.connected ? 'red' : 'ink'} icon={EventAvailableRounded} size={34} />
      <Typography sx={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>
        Google Calendar
      </Typography>
      {loading ? (
        <Skeleton aria-label="Loading Google Calendar status" sx={{ flex: 1, height: 22 }} />
      ) : (
        <>
          <Tooltip title={message}>
            <Typography
              role={result || error ? 'alert' : undefined}
              sx={{
                flex: '1 1 240px',
                minWidth: 0,
                fontSize: 13,
                color: result
                  ? resultColor[result[0]]
                  : error
                    ? tones.red.fg
                    : hasScheduleChanged
                      ? tones.orange.fg
                      : 'text.secondary',
                fontWeight: result || hasScheduleChanged ? 600 : 400,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: { xs: 'normal', md: 'nowrap' },
              }}
            >
              {message}
            </Typography>
          </Tooltip>
          {result && (
            <Tooltip title="Dismiss">
              <IconButton size="small" aria-label="Dismiss message" onClick={dismissResult}>
                <CloseRounded sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          )}
          <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
            {error ? (
              <Button variant="outlined" size="small" onClick={reload}>
                Try again
              </Button>
            ) : data?.connected ? (
              <>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<SyncRounded />}
                  loading={busy === 'sync'}
                  disabled={Boolean(busy) || !processed || !data.configured}
                  onClick={() => run('sync')}
                >
                  Sync schedule
                </Button>
                <Button
                  size="small"
                  disabled={Boolean(busy)}
                  onClick={() => setConfirmDisconnect(true)}
                >
                  Disconnect
                </Button>
              </>
            ) : (
              <Button
                variant="contained"
                size="small"
                loading={busy === 'connect'}
                disabled={Boolean(busy) || !data?.configured}
                onClick={() => run('connect')}
              >
                Connect Google Calendar
              </Button>
            )}
          </Box>
        </>
      )}
      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect Google Calendar?"
        message="Your existing Google Calendar events will be kept. Advisa will stop accessing your calendar."
        confirmLabel="Disconnect"
        loading={busy === 'disconnect'}
        onClose={() => !busy && setConfirmDisconnect(false)}
        onConfirm={() => run('disconnect')}
      />
    </Panel>
  );
}
