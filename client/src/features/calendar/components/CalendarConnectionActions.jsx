import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import CircularProgress from '@mui/material/CircularProgress';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import SyncRounded from '@mui/icons-material/SyncRounded';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { glass, radius, tones } from '../../../theme/tokens';
import googleCalendarIcon from '../../../assets/google-calendar.png';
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

const dialogPaper = {
  sx: {
    ...glass.sheet,
    background: (theme) => theme.palette.background.paper,
    borderColor: 'divider',
    borderRadius: `${radius.dialog}px`,
    p: { xs: 1, sm: 1.5 },
  },
};
const dialogTitle = { display: 'flex', alignItems: 'center', gap: 1.5, fontWeight: 600, pb: 1 };
const dialogActions = { px: 3, pb: 2.5, pt: 1.5, gap: 1 };

// REQ-116
export default function CalendarConnectionActions({ processed, version, scheduleId }) {
  const { data, loading, error, reload } = useFetch(calendarApi.status, []);
  const [showDetails, setShowDetails] = useState(false);
  const [busy, setBusy] = useState('');
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [search, setSearch] = useSearchParams();
  const toast = useToast();
  const shownResult = useRef(null);
  const resultKey = search.get('calendar');
  const result = Object.hasOwn(results, resultKey) ? results[resultKey] : null;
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
  // OAuth returns to this route; report the result once without adding text to the toolbar.
  useEffect(() => {
    if (!result || shownResult.current === resultKey) return;
    shownResult.current = resultKey;
    toast[result[0]](result[1]);
    const next = new URLSearchParams(search);
    next.delete('calendar');
    setSearch(next, { replace: true });
  }, [result, resultKey, search, setSearch, toast]);

  const canConnect = !loading && !error && data?.configured && !data.connected;
  const canSync = !loading && !error && data?.configured && data.connected && processed;
  const connectsDirectly = canConnect && processed === true;
  const message = loading
    ? 'Checking Google Calendar availability…'
    : error
      ? error.message || 'Google Calendar status could not be loaded.'
      : !data?.configured
        ? 'Google Calendar is unavailable. Contact your administrator to enable it.'
        : data.connected
          ? 'Connected. Sync adds recurring classes to your Advisa calendar in Cairo time.'
          : 'Connect your Google account to add your processed timetable to Google Calendar.';

  return (
    <>
      {/* REQ-116: the two actions share one liquid-glass control, as in layout view 3. */}
      <Box
        sx={{
          ...glass.pill,
          display: 'inline-flex',
          alignItems: 'center',
          p: 0.25,
          borderRadius: 999,
        }}
      >
        <Tooltip title={data?.connected ? 'Google Calendar connected' : 'Google Calendar'}>
          <span>
            <IconButton
              aria-label={data?.connected ? 'Google Calendar connected' : 'Google Calendar'}
              disabled={Boolean(busy)}
              onClick={() => (connectsDirectly ? run('connect') : setShowDetails(true))}
              sx={{ position: 'relative', width: 36, height: 36, color: 'text.primary' }}
            >
              {busy === 'connect' ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                <Box
                  component="img"
                  src={googleCalendarIcon}
                  alt=""
                  sx={{ width: 24, height: 24 }}
                />
              )}
              {data?.connected && (
                <Box
                  component="span"
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    top: 1,
                    right: 1,
                    width: 9,
                    height: 9,
                    borderRadius: '50%',
                    bgcolor: tones.green.solid,
                    border: '2px solid',
                    borderColor: 'background.paper',
                  }}
                />
              )}
            </IconButton>
          </span>
        </Tooltip>
        {canSync && (
          <>
            <Box aria-hidden sx={{ width: '1px', height: 20, bgcolor: 'divider', mx: 0.5 }} />
            <Button
              variant="text"
              startIcon={
                busy === 'sync' ? <CircularProgress size={16} color="inherit" /> : <SyncRounded />
              }
              disabled={Boolean(busy)}
              onClick={() => run('sync')}
              sx={{ minHeight: 36, px: 1.5, color: 'accent.700', fontWeight: 600 }}
            >
              {busy === 'sync' ? 'Syncing…' : 'Sync'}
            </Button>
          </>
        )}
      </Box>
      <Dialog
        open={showDetails}
        onClose={() => setShowDetails(false)}
        aria-labelledby="calendar-details-title"
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: dialogPaper }}
      >
        <DialogTitle id="calendar-details-title" sx={dialogTitle}>
          <Box component="img" src={googleCalendarIcon} alt="" sx={{ width: 30, height: 30 }} />
          Google Calendar
        </DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <Typography
            role={error ? 'alert' : 'status'}
            variant="body1"
            sx={{ color: 'text.secondary', lineHeight: 1.6 }}
          >
            {message}
          </Typography>
          {processed === false && (
            <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
              You can sync once your schedule is processed.
            </Typography>
          )}
          {data?.connected && data.lastSyncedAt && !error && (
            <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
              Last synced: {formatDateTime(data.lastSyncedAt)}.
              {hasScheduleChanged && processed && ' Your schedule has changed. Sync it again.'}
            </Typography>
          )}
        </DialogContent>
        <DialogActions sx={dialogActions}>
          {error && <Button onClick={reload}>Retry</Button>}
          {canConnect && (
            <Button loading={busy === 'connect'} onClick={() => run('connect')}>
              Connect
            </Button>
          )}
          {data?.connected && !error && (
            <Button
              variant="outlined"
              disabled={Boolean(busy)}
              onClick={() => {
                setShowDetails(false);
                setConfirmDisconnect(true);
              }}
            >
              Disconnect
            </Button>
          )}
          <Button variant="contained" onClick={() => setShowDetails(false)}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={confirmDisconnect}
        onClose={() => !busy && setConfirmDisconnect(false)}
        aria-labelledby="calendar-disconnect-title"
        aria-describedby="calendar-disconnect-description"
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: dialogPaper }}
      >
        <DialogTitle id="calendar-disconnect-title" sx={dialogTitle}>
          <Box component="img" src={googleCalendarIcon} alt="" sx={{ width: 30, height: 30 }} />
          Disconnect Google Calendar?
        </DialogTitle>
        <DialogContent sx={{ pt: '8px !important' }}>
          <Typography
            id="calendar-disconnect-description"
            variant="body1"
            sx={{ color: 'text.secondary', lineHeight: 1.6 }}
          >
            Your existing Google Calendar events will be kept. Advisa will stop accessing your
            calendar.
          </Typography>
        </DialogContent>
        <DialogActions sx={dialogActions}>
          <Button
            variant="outlined"
            disabled={busy === 'disconnect'}
            onClick={() => setConfirmDisconnect(false)}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={busy === 'disconnect'}
            startIcon={
              busy === 'disconnect' ? <CircularProgress size={16} color="inherit" /> : null
            }
            onClick={() => run('disconnect')}
            autoFocus
          >
            Disconnect
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
