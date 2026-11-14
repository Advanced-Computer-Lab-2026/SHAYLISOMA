import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { InkPanel, InkRow, Panel, PanelBar } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';
import WithdrawRequestAction from '../components/WithdrawRequestAction';

const columns = [
  {
    field: 'occurredAt',
    headerName: 'Date',
    render: (row) => (
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}>
        {formatDateTime(row.occurredAt)}
      </Box>
    ),
  },
  { field: 'action', headerName: 'Action', render: (row) => labelFor(row.action) },
  {
    field: 'actor',
    headerName: 'Recorded by',
    render: (row) => row.actor?.fullName || 'Unavailable',
  },
  {
    field: 'decision',
    headerName: 'Decision',
    render: (row) => <StatusChip status={row.decision} size="small" />,
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement status',
    render: (row) => <StatusChip status={row.settlementStatus} size="small" />,
  },
  { field: 'responseNote', headerName: 'Response note', wrap: true },
];

// REQ-95/96
export default function ExtraHoursHistoryDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => extraHoursHistoryApi.get(id), [id]);
  return (
    <PageLayout
      title="Extra-hours request history"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Extra-hours history', to: '/extra-hours-history' },
        { label: 'Request history' },
      ]}
      actions={
        <>
          <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
            Back to history
          </Button>
          {!loading && !error && <WithdrawRequestAction request={data} onChanged={reload} />}
        </>
      }
    >
      {loading ? (
        <LoadingState variant="details" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        data && (
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', lg: '360px minmax(0, 1fr)' },
            }}
          >
            {/* The focal card: where the request stands now */}
            <InkPanel>
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                Current status
              </Typography>
              <Typography sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 22, mb: 1 }}>
                {data.student?.fullName ?? 'Student'}
              </Typography>
              <InkRow label="Requesting Advisor" value={data.advisor?.fullName ?? '—'} />
              {typeof data.requestedHours === 'number' && (
                <InkRow label="Extra hours" value={data.requestedHours} />
              )}
              {typeof data.totalCost === 'number' && (
                <InkRow label="Cost" value={formatMoney(data.totalCost)} tone="gold" />
              )}
              <InkRow
                label="Coordinator decision"
                value={<StatusChip status={data.decision} size="small" />}
              />
              <InkRow
                label="Settlement status"
                value={<StatusChip status={data.settlementStatus} size="small" />}
              />
              <InkRow label="Coordinator" value={data.coordinator?.fullName || '—'} />
              <InkRow
                label="Decision date"
                value={data.decidedAt ? formatDateTime(data.decidedAt) : '—'}
              />
              <Box sx={{ mt: 1, fontSize: 13 }}>
                <Box sx={{ color: 'rgba(255,255,255,.72)' }}>Response note</Box>
                <Box sx={{ mt: 0.25, overflowWrap: 'anywhere' }}>{data.responseNote || '—'}</Box>
              </Box>
            </InkPanel>
            <Panel flush aria-label="Recorded history">
              <PanelBar end="Decisions and withdrawals only">
                <Typography sx={{ fontSize: 15, fontWeight: 600 }}>Recorded history</Typography>
              </PanelBar>
              <Typography sx={{ px: 2.75, pt: 1.25, fontSize: 13, color: 'text.secondary' }}>
                History contains recorded decisions and withdrawals only. Earlier events and
                financial transitions are not reconstructed.
              </Typography>
              <DenseTable
                rows={(data.history ?? []).map((event, index) => ({
                  ...event,
                  _id: String(index),
                }))}
                columns={columns}
                emptyTitle="No recorded history"
                emptyDescription="Future Coordinator decisions and withdrawals will appear here."
              />
            </Panel>
          </Box>
        )
      )}
    </PageLayout>
  );
}
