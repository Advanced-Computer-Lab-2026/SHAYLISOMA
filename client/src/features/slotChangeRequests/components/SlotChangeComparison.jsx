import { Alert, Card, CardContent, Stack, Typography } from '@mui/material';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { slotChangeRequestsApi } from '../api';
import SlotSummary from './SlotSummary';
import SlotChangeDecisionForm from './SlotChangeDecisionForm';
import { REQUEST_STATUSES } from '../../../constants/enums';

const columns = [
  {
    field: 'slot',
    headerName: 'Alternative group / meetings',
    render: (row) => <SlotSummary slot={row} />,
  },
  { field: 'capacity', headerName: 'Capacity' },
  { field: 'assignedCount', headerName: 'Assigned seats' },
  { field: 'remainingCapacity', headerName: 'Remaining seats' },
  {
    field: 'timetable',
    headerName: 'Timetable',
    render: (row) => row.validationMessage ?? 'No timetable clashes',
  },
  {
    field: 'availability',
    headerName: 'Comparison result',
    render: (row) => (row.isFeasible ? 'Feasible' : row.reasons.join(' ')),
  },
];

// REQ-47: comparison is informational; REQ-48 decisions use a separate confirmed form.
export default function SlotChangeComparison({ requestId, status, onChanged }) {
  const { data, loading, error, reload } = useFetch(
    () => slotChangeRequestsApi.comparison(requestId),
    [requestId],
  );
  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      <Typography variant="h6" component="h2">
        Compare current slot and alternatives
      </Typography>
      <Alert severity="info">
        Read-only comparison. No seats are reserved and no schedule changes are applied.
      </Alert>
      {data.reason ? (
        <Alert severity="warning">{data.reason}</Alert>
      ) : (
        <>
          <Card>
            <CardContent>
              <Typography variant="h6" component="h3" sx={{ mb: 1 }}>
                Current assigned slot
              </Typography>
              <SlotSummary slot={data.currentSlot} />
              <Typography variant="body2" sx={{ mt: 1 }}>
                Capacity: {data.currentSlot.capacity} · Assigned: {data.currentSlot.assignedCount} ·
                Remaining: {data.currentSlot.remainingCapacity}
              </Typography>
            </CardContent>
          </Card>
          <DataTable
            columns={columns}
            rows={data.alternatives}
            // this page is a form that scrolls: the table keeps its own height
            fill={false}
            emptyTitle="No alternative slots"
            emptyDescription="No other groups exist for this course component in the current term."
          />
        </>
      )}
      {/* REQ-48: only an explicit confirmed POST applies a decision. */}
      {status === REQUEST_STATUSES.PENDING && (
        <SlotChangeDecisionForm
          requestId={requestId}
          alternatives={data.alternatives}
          canApprove={Boolean(data.canApprove)}
          onChanged={onChanged}
        />
      )}
    </Stack>
  );
}
