import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';
import SessionFeedback from './SessionFeedback';

const FILTERS = ['ALL', 'PENDING', 'ACCEPTED', 'DECLINED', 'COMPLETED', 'CANCELLED'];

export default function MyTutoringSessionsPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.myTutoringSessions, []);
  const [filter, setFilter] = useState('ALL');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [slots, setSlots] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const sessions = useMemo(
    () => (filter === 'ALL' ? (data ?? []) : (data ?? []).filter((item) => item.status === filter)),
    [data, filter],
  );

  const cancel = async () => {
    setBusy(true);
    setActionError('');
    try {
      await peerBridgeApi.cancelTutoringSession(cancelTarget._id);
      setCancelTarget(null);
      setNotice('Session cancelled.');
      await reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const openReschedule = async (item) => {
    setActionError('');
    setSlots([]);
    setRescheduleTarget(item);
    try {
      const response = await peerBridgeApi.tutorMatches(String(item.course._id), item.duration);
      const match = response.data.matches.find(
        (entry) => String(entry.tutor._id) === String(item.tutor._id),
      );
      setSlots(match?.availableSlots ?? []);
    } catch (failure) {
      setActionError(failure.message);
    }
  };

  const reschedule = async (slot) => {
    setBusy(true);
    setActionError('');
    try {
      await peerBridgeApi.rescheduleTutoringSession(rescheduleTarget._id, {
        startsAt: slot.startsAt,
        duration: rescheduleTarget.duration,
      });
      setRescheduleTarget(null);
      setNotice('New time requested. It is pending tutor approval.');
      await reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout
      title="My tutoring sessions"
      subtitle="Track your requests and manage booked times."
      maxWidth={1000}
    >
      {notice && (
        <Alert severity="success" role="status" onClose={() => setNotice('')}>
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert severity="error" role="alert">
          {actionError}
        </Alert>
      )}
      {loading ? (
        <LoadingState variant="cards" count={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <TextField
            select
            label="Show sessions"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            sx={{ maxWidth: 250 }}
          >
            {FILTERS.map((value) => (
              <MenuItem key={value} value={value}>
                {value === 'ALL' ? 'All statuses' : value}
              </MenuItem>
            ))}
          </TextField>
          {sessions.length ? (
            sessions.map((item) => (
              <Card key={item._id}>
                <CardContent>
                  <Stack spacing={1}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      flexWrap="wrap"
                      gap={1}
                    >
                      <Typography variant="h6">
                        {item.course?.code} · {item.course?.name}
                      </Typography>
                      <StatusChip status={item.status} label={item.status} />
                    </Stack>
                    <Typography>Tutor: {item.tutor?.fullName}</Typography>
                    <Typography>
                      {formatDateTime(item.startsAt)} – {formatDateTime(item.endsAt)} ·{' '}
                      {item.duration} minutes
                    </Typography>
                    <Typography>
                      {item.mode === 'ONLINE'
                        ? `Online · ${item.meetingLink}`
                        : `In person · ${item.location}`}
                    </Typography>
                    {item.note && <Typography color="text.secondary">Note: {item.note}</Typography>}
                    {item.declineReason && (
                      <Typography color="text.secondary">
                        Tutor's reason: {item.declineReason}
                      </Typography>
                    )}
                    {item.cancelReason && (
                      <Typography color="text.secondary">
                        Cancellation reason: {item.cancelReason}
                      </Typography>
                    )}
                    <SessionFeedback session={item} onSubmitted={reload} />
                    {['PENDING', 'ACCEPTED'].includes(item.status) && (
                      <Box display="flex" gap={1} flexWrap="wrap">
                        <Button variant="outlined" onClick={() => openReschedule(item)}>
                          Request a new time
                        </Button>
                        <Button color="error" onClick={() => setCancelTarget(item)}>
                          Cancel session
                        </Button>
                      </Box>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <EmptyState
                title="No sessions in this view"
                description="Tutoring requests and sessions will appear here."
              />
            </Card>
          )}
        </Stack>
      )}
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this tutoring session?"
        message="The tutor will be notified and the reserved time will be released."
        confirmLabel="Cancel session"
        destructive
        loading={busy}
        onConfirm={cancel}
        onClose={() => setCancelTarget(null)}
      />
      {rescheduleTarget && (
        <Card sx={{ mt: 2 }}>
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="h6">
                Choose a new time · {rescheduleTarget.course?.code}
              </Typography>
              <Button
                onClick={() => setRescheduleTarget(null)}
                color="inherit"
                sx={{ alignSelf: 'flex-start' }}
              >
                Close
              </Button>
              {actionError && <Alert severity="error">{actionError}</Alert>}
              {!slots.length ? (
                <Typography color="text.secondary">
                  No available times found for this tutor. Refresh Find a tutor and try again.
                </Typography>
              ) : (
                slots.map((slot) => (
                  <Button
                    key={slot.startsAt}
                    variant="outlined"
                    disabled={busy}
                    onClick={() => reschedule(slot)}
                  >
                    {formatDateTime(slot.startsAt)} – {formatDateTime(slot.endsAt)}
                  </Button>
                ))
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </PageLayout>
  );
}
