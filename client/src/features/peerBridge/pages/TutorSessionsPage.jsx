import { useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';
import SessionFeedback from './SessionFeedback';

const now = () => Date.now();

export default function TutorSessionsPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.tutorSessions, []);
  const [busyId, setBusyId] = useState('');
  const [reasonDialog, setReasonDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const groups = useMemo(() => {
    const items = data ?? [];
    return {
      pending: items.filter((item) => item.status === 'PENDING'),
      upcoming: items.filter(
        (item) => item.status === 'ACCEPTED' && new Date(item.endsAt).getTime() > now(),
      ),
      past: items.filter(
        (item) =>
          item.status === 'COMPLETED' ||
          (item.status === 'ACCEPTED' && new Date(item.endsAt).getTime() <= now()),
      ),
      other: items.filter((item) => ['DECLINED', 'CANCELLED'].includes(item.status)),
    };
  }, [data]);

  const act = async (id, action, payload) => {
    setBusyId(id);
    setActionError('');
    try {
      await action(id, payload);
      setReasonDialog(null);
      setCancelTarget(null);
      setReason('');
      setNotice('Session updated.');
      await reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusyId('');
    }
  };

  const section = (title, items, actions) => (
    <Stack spacing={1.5}>
      <Typography variant="h6">{title}</Typography>
      {items.length ? (
        items.map((item) => (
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
                  <Typography variant="subtitle1">
                    {item.course?.code} · {item.course?.name}
                  </Typography>
                  <Chip label={item.status} aria-label={`Status: ${item.status}`} />
                </Stack>
                <Typography>Student: {item.student?.fullName}</Typography>
                <Typography>
                  {formatDateTime(item.startsAt)} – {formatDateTime(item.endsAt)} · {item.duration}{' '}
                  minutes
                </Typography>
                <Typography>
                  {item.mode === 'ONLINE'
                    ? `Online · ${item.meetingLink}`
                    : `In person · ${item.location}`}
                </Typography>
                {item.note && (
                  <Typography color="text.secondary">Student note: {item.note}</Typography>
                )}
                {item.declineReason && (
                  <Typography color="text.secondary">
                    Decline reason: {item.declineReason}
                  </Typography>
                )}
                {item.cancelReason && (
                  <Typography color="text.secondary">
                    Cancellation reason: {item.cancelReason}
                  </Typography>
                )}
                {actions(item)}
              </Stack>
            </CardContent>
          </Card>
        ))
      ) : (
        <Card>
          <EmptyState
            title={`No ${title.toLowerCase()}`}
            description="Sessions will appear here when their status changes."
          />
        </Card>
      )}
    </Stack>
  );

  return (
    <PageLayout
      title="Tutoring requests and sessions"
      subtitle="Respond to requests and manage your upcoming tutoring."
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
        <Stack spacing={3}>
          {section('Pending requests', groups.pending, (item) => (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Button
                variant="contained"
                disabled={busyId === item._id}
                onClick={() => act(item._id, peerBridgeApi.acceptTutoringRequest)}
              >
                Accept
              </Button>
              <Button
                color="inherit"
                disabled={busyId === item._id}
                onClick={() => {
                  setReason('');
                  setReasonDialog({ item, kind: 'decline' });
                }}
              >
                Decline
              </Button>
            </Stack>
          ))}
          {section('Upcoming sessions', groups.upcoming, (item) => (
            <Stack direction="row" spacing={1} flexWrap="wrap">
              <Button
                color="error"
                disabled={busyId === item._id}
                onClick={() => setCancelTarget(item)}
              >
                Cancel session
              </Button>
            </Stack>
          ))}
          {section('Past sessions', groups.past, (item) =>
            item.status === 'ACCEPTED' ? (
              <Button
                variant="contained"
                disabled={busyId === item._id}
                onClick={() => act(item._id, peerBridgeApi.completeTutoringSession)}
              >
                Mark completed
              </Button>
            ) : (
              <Stack spacing={1}>
                <Typography color="text.secondary">Completed</Typography>
                <SessionFeedback session={item} onSubmitted={reload} />
              </Stack>
            ),
          )}
          {groups.other.length > 0 && section('Declined or cancelled', groups.other, () => null)}
        </Stack>
      )}
      <Dialog
        open={Boolean(reasonDialog)}
        onClose={() => setReasonDialog(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {reasonDialog?.kind === 'decline' ? 'Decline request' : 'Cancel session'}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={2}
            label={reasonDialog?.kind === 'decline' ? 'Reason (optional)' : 'Reason for cancelling'}
            required={reasonDialog?.kind === 'cancel'}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReasonDialog(null)} disabled={Boolean(busyId)}>
            Back
          </Button>
          <Button
            variant="contained"
            disabled={Boolean(busyId) || (reasonDialog?.kind === 'cancel' && !reason.trim())}
            onClick={() =>
              reasonDialog?.kind === 'decline'
                ? act(reasonDialog.item._id, peerBridgeApi.declineTutoringRequest, reason)
                : act(reasonDialog.item._id, peerBridgeApi.cancelTutorSession, reason)
            }
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this session?"
        message="The student will be notified. You will be asked for a reason."
        confirmLabel="Continue"
        destructive
        loading={Boolean(busyId)}
        onConfirm={() => {
          setReason('');
          setReasonDialog({ item: cancelTarget, kind: 'cancel' });
          setCancelTarget(null);
        }}
        onClose={() => setCancelTarget(null)}
      />
    </PageLayout>
  );
}
