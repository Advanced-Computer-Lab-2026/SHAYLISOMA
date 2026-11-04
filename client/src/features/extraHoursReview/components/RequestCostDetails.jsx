import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import DetailsCard from '../../../components/common/DetailsCard';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { formatDateTime, formatMoney } from '../../../utils/format';

// REQ-87, REQ-88: request snapshot and itemized costs, without financial actions or history.
export default function RequestCostDetails({ request }) {
  return (
    <Stack spacing={2}>
      <DetailsCard
        title="Request"
        items={[
          { label: 'Student', value: request.student?.fullName },
          {
            label: 'Student ID',
            value: (
              <Typography component="span" variant="mono">
                {request.student?.studentProfile?.studentId}
              </Typography>
            ),
          },
          { label: 'Requesting Advisor', value: request.advisor?.fullName },
          {
            label: 'Term',
            value: `${labelFor(request.term?.season)} ${request.term?.academicYear ?? ''}`,
          },
          { label: 'Submitted', value: formatDateTime(request.createdAt) },
          { label: 'Requested extra hours', value: request.requestedHours },
          { label: 'Coordinator decision', value: <StatusChip status={request.decision} /> },
          { label: 'Settlement status', value: <StatusChip status={request.settlementStatus} /> },
          {
            label: 'Settlement option',
            value: request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
          },
          { label: 'Coordinator', value: request.coordinator?.fullName },
          { label: 'Decision date', value: formatDateTime(request.decidedAt) },
          { label: 'Response note', value: request.responseNote, fullWidth: true },
        ]}
      />
      <DetailsCard
        title="Eligibility recorded at submission"
        items={[
          {
            label: 'Graduating within one year — Advisor declaration',
            value: request.isGraduatingWithinOneYear
              ? 'Yes (not independently verified)'
              : 'No (not independently verified)',
          },
          { label: 'Probation', value: request.eligibility.isOnProbation ? 'Yes' : 'No' },
          { label: 'Standard allowance', value: request.eligibility.standardAllowance },
          { label: 'Saved draft hours', value: request.eligibility.scheduledHours },
          { label: 'Proposed course hours', value: request.eligibility.proposedHours },
          { label: 'Maximum total hours', value: request.eligibility.maximumTotalHours },
        ]}
      />
      <DataTable
        rows={request.courses}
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
            headerName: 'Price per hour',
            render: (row) => (
              <Typography variant="mono">{formatMoney(row.pricePerHour)}</Typography>
            ),
          },
          {
            field: 'subtotal',
            headerName: 'Subtotal',
            render: (row) => <Typography variant="mono">{formatMoney(row.subtotal)}</Typography>,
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
                {formatMoney(request.totalCost)}
              </Typography>
            ),
          },
        ]}
      />
    </Stack>
  );
}
