import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { formatDateTime } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';

// REQ-109
export default function ExitExamsPage() {
  const [page, setPage] = useState(1);
  const state = useFetch(() => graduationApi.exits(page), [page]);
  return (
    <PageLayout
      title="Exit-exam decisions"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Exit-exam decisions' }]}
    >
      <Stack spacing={2}>
        {state.loading && <LoadingState variant="cards" />}
        {state.error && <ErrorState error={state.error} onRetry={state.reload} />}
        {!state.loading && !state.error && !state.data?.length && (
          <EmptyState
            title="No exit-exam requests"
            description="Requests appear here when an Advisor submits an eligible failed course for review."
          />
        )}
        {(state.data ?? []).map((r) => (
          <Decision key={`${r._id}-${r.version}`} request={r} reload={state.reload} />
        ))}
        <Stack direction="row">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            disabled={!state.meta || page * state.meta.limit >= state.meta.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </Stack>
      </Stack>
    </PageLayout>
  );
}
function Decision({ request, reload }) {
  const [scope, shake] = useShake();
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  return (
    <Card>
      <CardContent>
        <Stack ref={scope} spacing={2}>
          <Typography variant="h6">
            {request.course?.code ?? request.course} · {labelFor(request.status)}
          </Typography>
          <Typography>
            {request.student?.fullName ?? request.student} · Advisor:{' '}
            {request.advisor?.fullName ?? request.advisor}
          </Typography>
          <Typography>{request.reason}</Typography>
          <Button
            component={Link}
            to={`/student-transcript/${request.student?._id ?? request.student}`}
          >
            Review academic history
          </Button>
          {request.responseNote && (
            <Typography>
              {request.responseNote} · {formatDateTime(request.decidedAt)}
            </Typography>
          )}
          {error && <Alert severity="error">{error.message}</Alert>}
          {request.status === 'PENDING' && (
            <>
              <TextField
                label="Response note"
                multiline
                value={note}
                onChange={(e) => setNote(e.target.value)}
                error={!!error?.fieldErrors?.responseNote}
                helperText={error?.fieldErrors?.responseNote}
              />
              <Stack direction="row">
                <Button disabled={busy || !note.trim()} onClick={() => setDecision('APPROVED')}>
                  Approve
                </Button>
                <Button disabled={busy || !note.trim()} onClick={() => setDecision('REJECTED')}>
                  Reject
                </Button>
              </Stack>
            </>
          )}
          <ConfirmDialog
            open={!!decision}
            title={`${decision === 'APPROVED' ? 'Approve' : 'Reject'} exit-exam request?`}
            message={note}
            confirmLabel="Confirm decision"
            loading={busy}
            onClose={() => setDecision(null)}
            onConfirm={async () => {
              setBusy(true);
              setError(null);
              try {
                await graduationApi.decide(request._id, {
                  version: request.version,
                  decision,
                  responseNote: note,
                });
                toast.success('Decision saved');
                reload();
              } catch (e) {
                shake();
                setError(e);
                toast.error(e);
              } finally {
                setBusy(false);
                setDecision(null);
              }
            }}
          />
        </Stack>
      </CardContent>
    </Card>
  );
}
