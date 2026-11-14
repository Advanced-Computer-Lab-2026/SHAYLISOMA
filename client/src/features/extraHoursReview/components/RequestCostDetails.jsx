import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import DenseTable from '../../../components/layout/DenseTable';
import { Facts, NameCode, Panel, PanelBar, PanelTitle } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { monoFamily } from '../../../theme/tokens';
import { formatDateTime, formatMoney } from '../../../utils/format';

const money = (value) => (
  <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
    {formatMoney(value)}
  </Box>
);

// REQ-87, REQ-88: request snapshot and itemized costs, without financial actions or history.
export default function RequestCostDetails({ request }) {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Panel>
        <PanelTitle>Request</PanelTitle>
        <Facts
          columns={3}
          items={[
            { label: 'Student', value: request.student?.fullName },
            {
              label: 'Student ID',
              value: request.student?.studentProfile?.studentId,
              mono: true,
            },
            { label: 'Requesting Advisor', value: request.advisor?.fullName },
            {
              label: 'Term',
              value: `${labelFor(request.term?.season)} ${request.term?.academicYear ?? ''}`,
            },
            { label: 'Submitted', value: formatDateTime(request.createdAt) },
            { label: 'Requested extra hours', value: request.requestedHours },
            {
              label: 'Coordinator decision',
              value: <StatusChip status={request.decision} size="small" />,
            },
            {
              label: 'Settlement status',
              value: <StatusChip status={request.settlementStatus} size="small" />,
            },
            {
              label: 'Settlement option',
              value: request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
            },
            { label: 'Coordinator', value: request.coordinator?.fullName },
            { label: 'Decision date', value: formatDateTime(request.decidedAt) },
            { label: 'Response note', value: request.responseNote || '—', span: 3 },
          ]}
        />
      </Panel>
      <Panel>
        <PanelTitle color="gold">Eligibility recorded at submission</PanelTitle>
        <Facts
          columns={3}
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
      </Panel>
      <Panel flush>
        <PanelBar
          end={
            <Typography component="span" sx={{ fontSize: 14, color: 'text.primary' }}>
              Total cost{' '}
              <Box component="b" sx={{ fontFamily: monoFamily }}>
                {formatMoney(request.totalCost)}
              </Box>
            </Typography>
          }
        >
          <Box component="h2" sx={{ m: 0, fontSize: 16, fontWeight: 600 }}>
            Courses
          </Box>
        </PanelBar>
        <DenseTable
          rows={request.courses}
          getRowId={(row) => row.course}
          columns={[
            {
              field: 'code',
              headerName: 'Course',
              wrap: true,
              render: (row) => <NameCode name={row.name} code={row.code} />,
            },
            {
              field: 'creditHours',
              headerName: 'Course credit hours',
              align: 'right',
              numeric: true,
            },
            {
              field: 'requestedHours',
              headerName: 'Requested extra hours',
              align: 'right',
              numeric: true,
            },
            {
              field: 'isRepeated',
              headerName: 'Course basis',
              render: (row) => (row.isRepeated ? 'Repeated' : 'New'),
            },
            {
              field: 'pricePerHour',
              headerName: 'Price per hour',
              align: 'right',
              render: (row) => money(row.pricePerHour),
            },
            {
              field: 'subtotal',
              headerName: 'Subtotal',
              align: 'right',
              render: (row) => money(row.subtotal),
            },
          ]}
        />
      </Panel>
    </Box>
  );
}
