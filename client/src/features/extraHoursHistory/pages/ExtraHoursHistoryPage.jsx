import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode, Panel, PanelBar } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { toneFor } from '../../../theme/statusTones';
import { monoFamily } from '../../../theme/tokens';
import { formatHours, formatMoney, formatShortDateTime } from '../../../utils/format';
import HistoryRequestDialog from '../components/HistoryRequestDialog';
import { extraHoursHistoryApi } from '../api';

const mono = { fontFamily: monoFamily, fontSize: 13 };

const columns = [
  {
    field: 'student',
    headerName: 'Student and Advisor',
    width: '30%',
    minWidth: 150,
    wrap: true,
    render: (row) => (
      <Box sx={{ overflowWrap: 'anywhere' }}>
        <NameCode name={row.student?.fullName} code={row.student?.studentProfile?.studentId} />
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Advisor: {row.advisor?.fullName ?? '—'}
        </Typography>
      </Box>
    ),
  },
  {
    field: 'totalCost',
    headerName: 'Hours and cost',
    width: '20%',
    minWidth: 110,
    numeric: true,
    render: (row) => (
      <>
        <Box sx={{ fontWeight: 600 }}>{formatHours(row.requestedHours)}</Box>
        <Typography variant="body2" sx={{ ...mono, color: 'text.secondary' }}>
          {formatMoney(row.totalCost)}
        </Typography>
      </>
    ),
  },
  {
    field: 'decision',
    headerName: 'Decision and settlement',
    width: '30%',
    minWidth: 155,
    wrap: true,
    render: (row) => {
      const decision = row.decision === 'WITHDRAWN' ? 'PENDING' : row.decision;
      return (
        <Box sx={{ display: 'grid', gap: 0.25 }}>
          <Box
            component="span"
            title={
              row.decision === 'WITHDRAWN' ? 'Withdrawn before a Coordinator decision' : undefined
            }
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
          >
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                width: 7,
                height: 7,
                flexShrink: 0,
                borderRadius: '50%',
                bgcolor: toneFor(decision).solid,
              }}
            />
            {labelFor(decision)}
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {labelFor(row.settlementStatus)}
          </Typography>
        </Box>
      );
    },
  },
];

// REQ-95: the authenticated history endpoint determines which requests are visible.
export default function ExtraHoursHistoryPage() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const activeId = selected?.id ?? id;
  const { data, meta, loading, error, reload } = useFetch(
    () => extraHoursHistoryApi.list({ page }),
    [page],
  );

  function closeDetails() {
    setSelected(null);
    if (id) navigate('/extra-hours-history', { replace: true });
  }

  function openHistory(row) {
    setSelected({ id: row._id });
  }

  const submitted = {
    field: 'createdAt',
    headerName: 'Submitted',
    width: '20%',
    minWidth: 145,
    render: (row) => (
      <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
        <Box component="span" sx={{ ...mono, color: 'text.primary' }}>
          {formatShortDateTime(row.createdAt)}
        </Box>
        <Button
          size="small"
          variant="text"
          sx={{ minWidth: 0, px: 0.75, color: 'text.secondary' }}
          onClick={(event) => {
            event.stopPropagation();
            openHistory(row);
          }}
          onKeyDown={(event) => event.stopPropagation()}
        >
          View history
        </Button>
        {user?.role === 'ADVISOR' &&
          row.advisor?._id === user._id &&
          row.decision === 'PENDING' &&
          row.settlementStatus === 'NOT_APPLICABLE' && (
            <Button
              size="small"
              variant="text"
              sx={{
                minWidth: 0,
                px: 0.75,
                color: 'text.secondary',
                textDecoration: 'underline',
                textUnderlineOffset: '0.15em',
                '&:hover': { bgcolor: 'action.hover' },
              }}
              onClick={(event) => {
                event.stopPropagation();
                setSelected({ id: row._id, confirmWithdrawal: true });
              }}
              onKeyDown={(event) => event.stopPropagation()}
            >
              Withdraw request
            </Button>
          )}
      </Box>
    ),
  };

  return (
    <PageLayout
      title="Extra-hours history"
      subtitle="View your accessible requests and their recorded decisions."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours history' }]}
    >
      <Panel
        flush
        aria-label="Extra-hours history"
        sx={{
          '& :is(th, td)': {
            px: { xs: 1.25, sm: 2 },
            py: 1.25,
            verticalAlign: 'middle',
            textAlign: 'left',
          },
          '& thead th': {
            py: 2.25,
            whiteSpace: 'normal',
            fontSize: '0.875rem',
            fontWeight: 600,
            letterSpacing: '0.025em',
            textTransform: 'uppercase',
          },
        }}
      >
        <PanelBar end="Newest first">
          <Typography component="h2" variant="h6">
            Requests
          </Typography>
        </PanelBar>
        <DenseTable
          rows={data}
          columns={[...columns, submitted]}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          serverPageSize={meta?.limit ?? 20}
          onPageChange={setPage}
          onRowClick={openHistory}
          emptyTitle="No extra-hours requests"
          emptyDescription="Requests you can view will appear here."
        />
      </Panel>
      {activeId && (
        <HistoryRequestDialog
          key={activeId}
          id={activeId}
          confirmWithdrawal={selected?.confirmWithdrawal}
          onClose={closeDetails}
          onChanged={reload}
        />
      )}
    </PageLayout>
  );
}
