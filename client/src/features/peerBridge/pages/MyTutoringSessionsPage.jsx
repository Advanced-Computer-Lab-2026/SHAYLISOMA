import { useEffect, useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { liquid } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';
import SessionFeedback from './SessionFeedback';

const FILTERS = ['ALL', 'UPCOMING', 'COMPLETED', 'CANCELLED'];
const SESSION_GLASS_SURFACE = {
  background:
    'linear-gradient(135deg, rgba(255,255,255,0.78), rgba(232,239,255,0.74) 58%, rgba(245,239,255,0.72))',
  backdropFilter: 'blur(16px) saturate(145%)',
  WebkitBackdropFilter: 'blur(16px) saturate(145%)',
  border: '1px solid rgba(255,255,255,0.92)',
  boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.95), 0 5px 16px rgba(79,91,153,0.08)',
};

export default function MyTutoringSessionsPage({ embedded = false }) {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.myTutoringSessions, []);
  const [currentTime, setCurrentTime] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlots, setSelectedSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const reschedulePanelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  useEffect(() => {
    const initialTimer = window.setTimeout(() => setCurrentTime(Date.now()), 0);
    const interval = window.setInterval(() => setCurrentTime(Date.now()), 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);
  useEffect(() => {
    if (rescheduleTarget)
      reschedulePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [rescheduleTarget]);
  const sessions = useMemo(() => {
    const items = data ?? [];
    if (filter === 'ALL') return items;
    if (filter === 'UPCOMING')
      return items.filter(
        (item) =>
          ['PENDING', 'ACCEPTED'].includes(item.status) &&
          (currentTime === null || new Date(item.startsAt).getTime() >= currentTime),
      );
    return items.filter((item) => item.status === filter);
  }, [data, filter, currentTime]);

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
    setSelectedSlots([]);
    setRescheduleTarget(item);
    setSlotsLoading(true);
    try {
      const response = await peerBridgeApi.tutoringRescheduleOptions(item._id);
      setSlots(response.data.availableSlots ?? []);
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setSlotsLoading(false);
    }
  };

  const reschedule = async () => {
    setBusy(true);
    setActionError('');
    try {
      await peerBridgeApi.rescheduleTutoringSession(rescheduleTarget._id, {
        startsAtOptions: selectedSlots,
        duration: rescheduleTarget.duration,
      });
      setRescheduleTarget(null);
      setNotice('Your suggested times were sent to the tutor. Your current session time stays reserved until they decide.');
      await reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const keepOriginalTime = async (item) => {
    setBusy(true);
    setActionError('');
    try {
      await peerBridgeApi.keepOriginalTutoringSession(item._id);
      setNotice('The original session time is kept.');
      await reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  const filterCounts = useMemo(() => {
    const items = data ?? [];
    return {
      ALL: items.length,
      UPCOMING: items.filter(
        (item) =>
          ['PENDING', 'ACCEPTED'].includes(item.status) &&
          (currentTime === null || new Date(item.startsAt).getTime() >= currentTime),
      ).length,
      COMPLETED: items.filter((item) => item.status === 'COMPLETED').length,
      CANCELLED: items.filter((item) => item.status === 'CANCELLED').length,
    };
  }, [data, currentTime]);

  const content = (
    <>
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
          <ToggleButtonGroup
            exclusive
            value={filter}
            onChange={(_event, value) => value && setFilter(value)}
            aria-label="Filter tutoring sessions"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1,
              p: 0.45,
              borderRadius: 999,
              bgcolor: 'rgba(220, 228, 250, 0.78)',
              border: '1px solid rgba(171, 186, 228, 0.7)',
              '& .MuiToggleButtonGroup-grouped': {
                border: 1,
                borderColor: 'rgba(176, 189, 224, 0.72)',
                borderRadius: '999px !important',
                mx: 0,
                color: '#465477',
                bgcolor: 'rgba(242, 245, 255, 0.55)',
                '&:hover': { bgcolor: 'rgba(231, 236, 253, 0.95)' },
                '&.Mui-selected': {
                  color: '#fff',
                  bgcolor: '#927DE0',
                  borderColor: '#806BCB',
                  boxShadow: '0 2px 7px rgba(93, 73, 155, 0.18)',
                  '&:hover': { bgcolor: '#8671D3' },
                },
              },
            }}
          >
            {FILTERS.map((value) => (
              <ToggleButton key={value} value={value} aria-label={`${value} sessions`}>
                {value === 'ALL' ? 'All' : value === 'UPCOMING' ? 'Upcoming' : value} (
                {filterCounts[value]})
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {sessions.length ? (
            sessions.map((item) => (
              <Card
                key={item._id}
                sx={{
                  ...liquid.tile,
                  ...SESSION_GLASS_SURFACE,
                  borderRadius: 3,
                }}
              >
                <CardContent sx={{ minWidth: 0 }}>
                  <Stack
                    spacing={1}
                    sx={{ minWidth: 0, '& .MuiTypography-root': { overflowWrap: 'anywhere' } }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="center"
                      flexWrap="wrap"
                      gap={1}
                    >
                      <Typography variant="h6" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                        {item.course?.code} · {item.course?.name}
                      </Typography>
                      <Chip
                        label={item.status}
                        aria-label={`Status: ${item.status}`}
                        sx={{
                          bgcolor:
                            item.status === 'PENDING'
                              ? '#FBE8C9'
                              : item.status === 'COMPLETED'
                                ? '#D5EFDF'
                                : item.status === 'CANCELLED'
                                  ? '#F8DCE1'
                                  : '#DFE7F9',
                          color:
                            item.status === 'PENDING'
                              ? '#875314'
                              : item.status === 'COMPLETED'
                                ? '#286B48'
                                : item.status === 'CANCELLED'
                                  ? '#914454'
                                  : '#465477',
                          border: '1px solid rgba(90, 110, 160, 0.12)',
                        }}
                      />
                    </Stack>
                    <Typography sx={{ overflowWrap: 'anywhere' }}>
                      Tutor: {item.tutor?.fullName}
                    </Typography>
                    <Typography>
                      {formatDateTime(item.startsAt)} – {formatDateTime(item.endsAt)} ·{' '}
                      {item.duration} minutes
                    </Typography>
                    <Typography sx={{ overflowWrap: 'anywhere' }}>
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
                    {item.rescheduleRequest?.status === 'PENDING' && (
                      <Stack spacing={0.5}>
                        <Alert severity="info" role="status">
                          Suggested times sent to your tutor. The original session time stays reserved until they decide.
                        </Alert>
                        <Typography variant="body2" color="text.secondary">
                          Suggested: {item.rescheduleRequest.options
                            .map((option) => `${formatDateTime(option.startsAt)} - ${formatDateTime(option.endsAt)}`)
                            .join('; ')}
                        </Typography>
                      </Stack>
                    )}
                    {item.rescheduleRequest?.status === 'REJECTED' && (
                      <Stack spacing={0.5}>
                        <Alert severity="warning" role="status">
                          Your tutor declined the suggested times. The original session remains scheduled.
                          {item.rescheduleRequest.rejectedReason
                            ? ` Reason: ${item.rescheduleRequest.rejectedReason}`
                            : ''}
                        </Alert>
                        <Typography variant="body2" color="text.secondary">
                          Suggested: {item.rescheduleRequest.options
                            .map((option) => `${formatDateTime(option.startsAt)} - ${formatDateTime(option.endsAt)}`)
                            .join('; ')}
                        </Typography>
                      </Stack>
                    )}
                    <SessionFeedback session={item} onSubmitted={reload} />
                    {item.status === 'ACCEPTED' &&
                      item.mode === 'ONLINE' &&
                      item.meetingLink &&
                      currentTime !== null &&
                      new Date(item.startsAt).getTime() >= currentTime && (
                        <Button
                          component="a"
                          href={item.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          startIcon={<OpenInNewRounded />}
                          variant="outlined"
                          sx={{ alignSelf: 'flex-start' }}
                        >
                          Join Online
                        </Button>
                      )}
                    {['PENDING', 'ACCEPTED'].includes(item.status) && (
                      <Box display="flex" gap={1} flexWrap="wrap">
                        {item.rescheduleRequest?.status === 'REJECTED' ? (
                          <Button
                            variant="outlined"
                            disabled={busy}
                            onClick={() => keepOriginalTime(item)}
                          >
                            Keep original time
                          </Button>
                        ) : item.rescheduleRequest?.status !== 'PENDING' ? (
                          <Button variant="outlined" onClick={() => openReschedule(item)}>
                            Request a new time
                          </Button>
                        ) : null}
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
            <Card sx={{ ...liquid.tile, borderRadius: 3 }}>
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
        <Card ref={reschedulePanelRef} sx={{ mt: 2, ...liquid.tile, borderRadius: 3 }}>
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
              {slotsLoading ? <LoadingState variant="cards" count={2} /> : !slots.length ? (
                <Typography color="text.secondary">
                  No matching times are currently available for this tutor. Your current session remains unchanged.
                </Typography>
              ) : (
                <>
                <Typography color="text.secondary">
                  Choose one or more times that work for you. Your tutor will select one or decline them.
                </Typography>
                {slots.map((slot) => (
                  <Button
                    key={slot.startsAt}
                    variant={selectedSlots.includes(new Date(slot.startsAt).toISOString()) ? 'contained' : 'outlined'}
                    aria-pressed={selectedSlots.includes(new Date(slot.startsAt).toISOString())}
                    disabled={busy}
                    onClick={() => {
                      const value = new Date(slot.startsAt).toISOString();
                      setSelectedSlots((current) =>
                        current.includes(value)
                          ? current.filter((entry) => entry !== value)
                          : current.length < 5
                            ? [...current, value]
                            : current,
                      );
                    }}
                  >
                    {formatDateTime(slot.startsAt)} – {formatDateTime(slot.endsAt)}
                  </Button>
                ))}
                <Button
                  variant="contained"
                  disabled={busy || selectedSlots.length === 0}
                  onClick={reschedule}
                >
                  Send {selectedSlots.length} suggested time{selectedSlots.length === 1 ? '' : 's'}
                </Button>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </>
  );

  return embedded ? (
    content
  ) : (
    <PageLayout
      title="My tutoring sessions"
      subtitle="Track your requests and manage booked times."
      maxWidth={1000}
    >
      {content}
    </PageLayout>
  );
}
