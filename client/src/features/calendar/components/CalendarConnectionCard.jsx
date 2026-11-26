import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import SyncRounded from '@mui/icons-material/SyncRounded';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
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

// REQ-116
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
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h6">Google Calendar</Typography>
          {result && (
            <Alert
              severity={result[0]}
              onClose={() => {
                const next = new URLSearchParams(search);
                next.delete('calendar');
                setSearch(next, { replace: true });
              }}
            >
              {result[1]}
            </Alert>
          )}
          {loading ? (
            <LoadingState rows={1} />
          ) : error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            <>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {!data?.configured
                  ? 'Google Calendar is not configured yet. Contact the Administrator to enable it.'
                  : data.connected
                    ? 'Connected. Sync creates recurring classes in your Advisa calendar, in Cairo time.'
                    : 'Connect your Google account to add your processed timetable to Google Calendar.'}
              </Typography>
              {data?.lastSyncedAt && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Last synchronized: {formatDateTime(data.lastSyncedAt)}
                  {hasScheduleChanged ? ' · Schedule changed; sync again.' : ''}
                </Typography>
              )}
              {!processed && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Synchronization becomes available after your schedule is processed.
                </Typography>
              )}
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {data?.connected ? (
                  <>
                    <Button
                      variant="contained"
                      startIcon={<SyncRounded />}
                      loading={busy === 'sync'}
                      disabled={Boolean(busy) || !processed || !data.configured}
                      onClick={() => run('sync')}
                    >
                      Sync schedule
                    </Button>
                    <Button disabled={Boolean(busy)} onClick={() => setConfirmDisconnect(true)}>
                      Disconnect
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="contained"
                    loading={busy === 'connect'}
                    disabled={Boolean(busy) || !data?.configured}
                    onClick={() => run('connect')}
                  >
                    Connect Google Calendar
                  </Button>
                )}
              </Stack>
            </>
          )}
        </Stack>
      </CardContent>
      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect Google Calendar?"
        message="Your existing Google Calendar events will be kept. Advisa will stop accessing your calendar."
        confirmLabel="Disconnect"
        loading={busy === 'disconnect'}
        onClose={() => !busy && setConfirmDisconnect(false)}
        onConfirm={() => run('disconnect')}
      />
    </Card>
  );
}
