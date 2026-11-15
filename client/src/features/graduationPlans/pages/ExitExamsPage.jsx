import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { Alert, Box, Button, TextField, Typography } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import {
  InkPanel,
  InkRow,
  NameCode,
  Panel,
  PanelTitle,
  PillTabs,
} from '../../../components/layout/surfaces';
import { formatDate, formatDateTime, initials } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, gradient, monoFamily } from '../../../theme/tokens';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';

const mono = { fontFamily: monoFamily, fontSize: 13 };
const termName = (term) =>
  term?.season ? `${labelFor(term.season)} ${term.academicYear ?? ''}`.trim() : '—';

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    render: (r) => (
      <NameCode
        name={r.student?.fullName ?? 'Student'}
        code={`${r.student?.studentProfile?.studentId ?? '—'} · ${r.advisor?.fullName ?? '—'}`}
      />
    ),
  },
  {
    field: 'course',
    headerName: 'Course',
    render: (r) => (
      <Box component="span" sx={mono}>
        {r.course?.code ?? '—'}
      </Box>
    ),
  },
  {
    field: 'status',
    headerName: 'Status',
    render: (r) => <StatusChip status={r.status} size="small" />,
  },
];

// REQ-109: the exit-exam tab of "Graduation plans and exit exams" (docs/approved-designs/PlansAndExams)
export default function ExitExamsPage() {
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const state = useFetch(() => graduationApi.exits(page), [page]);
  const selectedId = searchParams.get('selected') ?? state.data?.[0]?._id ?? null;
  const fromList = state.data?.find((r) => r._id === selectedId);
  const details = useFetch(
    () => (selectedId ? graduationApi.getExit(selectedId) : Promise.resolve({ data: null })),
    [selectedId, fromList?.version, fromList?.status],
  );
  const request = details.data?._id === selectedId ? details.data : fromList;
  const pending = (state.data ?? []).filter((r) => r.status === 'PENDING').length;

  return (
    <PageLayout
      title="Graduation plans and exit exams"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Exit-exam decisions' }]}
      actions={
        <PillTabs
          label="Plans or exit exams"
          value="exits"
          onChange={(view) => view === 'plans' && navigate('/graduation-plans')}
          items={[
            { value: 'plans', label: 'Plans' },
            { value: 'exits', label: 'Exit exams', count: state.meta?.total },
          ]}
        />
      }
    >
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: '430px minmax(0, 1fr)' },
        }}
      >
        <Panel flush aria-label="Exit-exam requests" sx={{ alignSelf: 'start' }}>
          <DenseTable
            columns={columns}
            rows={state.data}
            loading={state.loading}
            error={state.error}
            onRetry={state.reload}
            page={page}
            total={state.meta?.total}
            serverPageSize={state.meta?.limit ?? 20}
            onPageChange={setPage}
            onRowClick={(r) => setSearchParams({ selected: r._id }, { replace: true })}
            selectedId={selectedId}
            summary={
              typeof state.meta?.total === 'number'
                ? `${state.meta.total} requests · ${pending} pending on this page`
                : undefined
            }
            emptyTitle="No exit-exam requests"
            emptyDescription="Requests appear here when an Advisor submits an eligible failed course for review."
          />
        </Panel>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}>
          {details.error && !fromList ? (
            <ErrorState error={details.error} onRetry={details.reload} />
          ) : !request ? (
            <Panel>
              <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                {state.loading
                  ? 'Loading requests…'
                  : 'Pick a request on the left to decide on it.'}
              </Typography>
            </Panel>
          ) : (
            <>
              <RequestCard request={request} />
              <Box
                sx={{
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                }}
              >
                <InkPanel>
                  <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mb: 0.5 }}>
                    The request
                  </Typography>
                  <InkRow label="Course" value={request.course?.code ?? '—'} />
                  <InkRow
                    label="Status"
                    value={<StatusChip status={request.status} size="small" />}
                  />
                  <InkRow label="Advisor" value={request.advisor?.fullName ?? '—'} />
                  <InkRow label="Submitted" value={formatDate(request.createdAt)} />
                  <InkRow label="Version" value={request.version ?? '—'} />
                </InkPanel>
                <Decision
                  key={`${request._id}-${request.version}`}
                  request={request}
                  reload={() => {
                    state.reload();
                    details.reload();
                  }}
                />
              </Box>
            </>
          )}
        </Box>
      </Box>
    </PageLayout>
  );
}

// Who asked, for which course, why, and over which planning terms
function RequestCard({ request }) {
  const terms = (request.terms ?? []).filter((term) => term && typeof term === 'object');
  return (
    <Panel
      sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, flex: '1 1 auto', minHeight: 0 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box
          aria-hidden
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            flexShrink: 0,
            background: gradient.progress,
            color: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
            fontFamily: displayFamily,
            fontWeight: 700,
            fontSize: 14,
          }}
        >
          {initials(request.student?.fullName ?? '')}
        </Box>
        <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
          <Typography sx={{ fontSize: 16, fontWeight: 600 }}>
            {request.student?.fullName ?? 'Student'} · {request.course?.code ?? 'Course'}
          </Typography>
          <Typography sx={{ ...mono, color: 'text.secondary' }}>
            {request.student?.studentProfile?.studentId ?? '—'} · submitted by{' '}
            {request.advisor?.fullName ?? '—'}, {formatDate(request.createdAt)}
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          component={Link}
          to={`/student-transcript/${request.student?._id ?? request.student}`}
        >
          Review academic history
        </Button>
      </Box>
      <Box sx={{ borderRadius: '16px', bgcolor: 'rgba(255,255,255,.7)', p: '12px 14px' }}>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Advisor's reason</Typography>
        <Typography sx={{ fontSize: 15, mt: 0.25, overflowWrap: 'anywhere' }}>
          {request.reason}
        </Typography>
      </Box>
      {request.course?.name && (
        <Typography sx={{ fontSize: 14 }}>
          <b>{request.course.name}</b>{' '}
          <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
            {request.course.code}
          </Box>
        </Typography>
      )}
      {terms.length > 0 && (
        <Box
          sx={{
            display: 'grid',
            gap: 1,
            gridTemplateColumns: `repeat(${Math.min(terms.length, 4)}, minmax(0, 1fr))`,
          }}
        >
          {terms.map((term) => (
            <Box
              key={term._id}
              sx={{ borderRadius: '16px', bgcolor: 'rgba(255,255,255,.7)', p: '10px 12px' }}
            >
              <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>Planning term</Typography>
              <Typography sx={{ fontWeight: 600 }}>{termName(term)}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}

function Decision({ request, reload }) {
  const [scope, shake] = useShake();
  const [note, setNote] = useState('');
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();

  if (request.status !== 'PENDING') {
    return (
      <Panel>
        <PanelTitle color="ink">Decision</PanelTitle>
        <StatusChip status={request.status} size="small" />
        {request.responseNote && (
          <Typography sx={{ mt: 1, fontSize: 14, overflowWrap: 'anywhere' }}>
            {request.responseNote}
          </Typography>
        )}
        <Typography sx={{ mt: 0.5, fontSize: 13, color: 'text.secondary' }}>
          {formatDateTime(request.decidedAt)}
          {request.decidedBy?.fullName && ` · ${request.decidedBy.fullName}`}
        </Typography>
      </Panel>
    );
  }

  return (
    <Panel ref={scope} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
      <PanelTitle color="ink" sx={{ mb: 0 }}>
        Your decision
      </PanelTitle>
      {error && <Alert severity="error">{error.message}</Alert>}
      <TextField
        label="Response note (needed to decide)"
        placeholder="The advisor sees this"
        multiline
        minRows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        error={!!error?.fieldErrors?.responseNote}
        helperText={error?.fieldErrors?.responseNote}
      />
      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button
          sx={{ flex: 1 }}
          variant="outlined"
          color="error"
          disabled={busy || !note.trim()}
          onClick={() => setDecision('REJECTED')}
        >
          Reject
        </Button>
        <Button
          sx={{ flex: 1 }}
          variant="contained"
          disabled={busy || !note.trim()}
          onClick={() => setDecision('APPROVED')}
        >
          Approve
        </Button>
      </Box>
      <ConfirmDialog
        open={!!decision}
        title={`${decision === 'APPROVED' ? 'Approve' : 'Reject'} exit-exam request?`}
        message={note}
        confirmLabel="Confirm decision"
        destructive={decision === 'REJECTED'}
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
    </Panel>
  );
}
