import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';
import WithdrawRequestAction from '../components/WithdrawRequestAction';

const columns = [
  { field: 'occurredAt', headerName: 'Date', render: (row) => formatDateTime(row.occurredAt) },
  { field: 'action', headerName: 'Action', render: (row) => labelFor(row.action) },
  {
    field: 'actor',
    headerName: 'Recorded by',
    render: (row) => row.actor?.fullName || 'Unavailable',
  },
  {
    field: 'decision',
    headerName: 'Decision',
    render: (row) => <StatusChip status={row.decision} />,
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement status',
    render: (row) => <StatusChip status={row.settlementStatus} />,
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
        <Stack direction="row" spacing={1}>
          <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
            Back to history
          </Button>
          {!loading && !error && <WithdrawRequestAction request={data} onChanged={reload} />}
        </Stack>
      }
    >
      {loading ? (
        <LoadingState variant="details" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        data && (
          <Stack spacing={2}>
            <DetailsCard
              title="Current status"
              items={[
                { label: 'Student', value: data.student?.fullName },
                { label: 'Requesting Advisor', value: data.advisor?.fullName },
                { label: 'Coordinator decision', value: <StatusChip status={data.decision} /> },
                {
                  label: 'Settlement status',
                  value: <StatusChip status={data.settlementStatus} />,
                },
                { label: 'Coordinator', value: data.coordinator?.fullName || '—' },
                {
                  label: 'Decision date',
                  value: data.decidedAt ? formatDateTime(data.decidedAt) : '—',
                },
                { label: 'Response note', value: data.responseNote || '—', fullWidth: true },
              ]}
            />
            <Alert severity="info">
              History contains recorded decisions and withdrawals only. Earlier events and financial
              transitions are not reconstructed.
            </Alert>
            <DataTable
              rows={(data.history ?? []).map((event, index) => ({ ...event, _id: String(index) }))}
              columns={columns}
              emptyTitle="No recorded history"
              emptyDescription="Future Coordinator decisions and withdrawals will appear here."
            />
          </Stack>
        )
      )}
    </PageLayout>
  );
}
