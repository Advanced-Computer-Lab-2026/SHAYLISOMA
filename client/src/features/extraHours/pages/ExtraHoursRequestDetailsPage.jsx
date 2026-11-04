import { Link as RouterLink, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { extraHoursApi } from '../api';
import ExtraHoursDecisionAction from '../../extraHoursReview/components/ExtraHoursDecisionAction';

// REQ-84, REQ-87: preserve saved details and expose the existing Coordinator decision action.
export default function ExtraHoursRequestDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => extraHoursApi.get(id), [id]);
  return (
    <PageLayout
      title="Extra-hours request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Extra-hours requests', to: '/extra-hours-requests' },
        { label: 'Request details' },
      ]}
      actions={
        <Stack direction="row" spacing={1}>
          <Button component={RouterLink} to="/extra-hours-requests" variant="outlined">
            Back to requests
          </Button>
          <ExtraHoursDecisionAction
            key={id}
            request={!loading && !error ? data : null}
            onDecided={reload}
          />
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
              title="Request details"
              items={[
                { label: 'Student', value: data.student?.fullName },
                {
                  label: 'Student ID',
                  value: (
                    <Typography component="span" variant="mono">
                      {data.student?.studentProfile?.studentId}
                    </Typography>
                  ),
                },
                { label: 'Requesting Advisor', value: data.advisor?.fullName },
                {
                  label: 'Term',
                  value: `${labelFor(data.term?.season)} ${data.term?.academicYear ?? ''}`,
                },
                { label: 'Submitted', value: formatDateTime(data.createdAt) },
                { label: 'Requested extra hours', value: data.requestedHours },
                { label: 'Coordinator decision', value: <StatusChip status={data.decision} /> },
                {
                  label: 'Settlement status',
                  value: <StatusChip status={data.settlementStatus} />,
                },
                ...(data.decidedAt
                  ? [
                      { label: 'Decision date', value: formatDateTime(data.decidedAt) },
                      { label: 'Response note', value: data.responseNote, fullWidth: true },
                    ]
                  : []),
              ]}
            />
            <DetailsCard
              title="Eligibility checks at submission"
              items={[
                {
                  label: 'Graduating within one year — Advisor declaration',
                  value: data.isGraduatingWithinOneYear
                    ? 'Yes (not independently verified)'
                    : 'No (not independently verified)',
                },
                { label: 'Probation', value: data.eligibility.isOnProbation ? 'Yes' : 'No' },
                { label: 'Standard allowance', value: data.eligibility.standardAllowance },
                { label: 'Saved draft hours', value: data.eligibility.scheduledHours },
                { label: 'Proposed total course hours', value: data.eligibility.proposedHours },
                {
                  label: 'Maximum permitted total hours',
                  value: data.eligibility.maximumTotalHours,
                },
                { label: 'Checked at', value: formatDateTime(data.eligibility.checkedAt) },
              ]}
            />
            <DataTable
              rows={data.courses}
              getRowId={(row) => row.course}
              columns={[
                { field: 'code', headerName: 'Course' },
                { field: 'name', headerName: 'Name', wrap: true },
                { field: 'creditHours', headerName: 'Course credit hours' },
                { field: 'requestedHours', headerName: 'Requested extra hours' },
                {
                  field: 'isRepeated',
                  headerName: 'Course basis',
                  render: (row) => (row.isRepeated ? 'Repeated' : 'New'),
                },
                {
                  field: 'pricePerHour',
                  headerName: 'Price / hour',
                  render: (row) => (
                    <Typography variant="mono">{formatMoney(row.pricePerHour)}</Typography>
                  ),
                },
                {
                  field: 'subtotal',
                  headerName: 'Subtotal',
                  render: (row) => (
                    <Typography variant="mono">{formatMoney(row.subtotal)}</Typography>
                  ),
                },
              ]}
            />
            <DetailsCard
              title="Total cost"
              columns={1}
              items={[
                {
                  label: 'Amount',
                  value: (
                    <Typography component="span" variant="mono">
                      {formatMoney(data.totalCost)}
                    </Typography>
                  ),
                },
              ]}
            />
          </Stack>
        )
      )}
    </PageLayout>
  );
}
