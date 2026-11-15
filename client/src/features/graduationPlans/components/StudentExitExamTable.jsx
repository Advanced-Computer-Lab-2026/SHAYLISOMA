import Box from '@mui/material/Box';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { formatDate } from '../../../utils/format';

const responseOf = (row) =>
  row.responseNote ||
  (row.status === 'PENDING' ? 'Awaiting Coordinator response' : 'No response note available');

// REQ-115: a student's exit-exam requests (read-only), as on the MyGraduation board: the course
// name over its code, the Advisor's reason, the status, the Coordinator's response, the date.
export default function StudentExitExamTable({ onRowClick, ...table }) {
  return (
    <DenseTable
      {...table}
      onRowClick={onRowClick}
      emptyTitle="No exit-exam requests"
      emptyDescription="Requests appear here when an Advisor submits one for you."
      columns={[
        {
          field: 'course',
          headerName: 'Course',
          wrap: true,
          render: (r) => <NameCode name={r.course?.name ?? 'Unavailable'} code={r.course?.code} />,
        },
        {
          field: 'reason',
          headerName: 'Advisor’s reason',
          wrap: true,
          render: (r) => (
            <Box component="span" sx={{ fontSize: 14 }}>
              {r.reason}
            </Box>
          ),
        },
        {
          field: 'status',
          headerName: 'Status',
          render: (r) => <StatusChip status={r.status} size="small" />,
        },
        {
          field: 'responseNote',
          headerName: 'Coordinator’s response',
          wrap: true,
          render: (r) => (
            <Box
              component="span"
              sx={{ fontSize: 14, color: r.responseNote ? 'text.primary' : 'text.secondary' }}
            >
              {responseOf(r)}
            </Box>
          ),
        },
        {
          field: 'decidedAt',
          headerName: 'Decided',
          render: (r) => (
            <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
              {r.decidedAt ? formatDate(r.decidedAt) : '—'}
            </Box>
          ),
        },
      ]}
    />
  );
}
