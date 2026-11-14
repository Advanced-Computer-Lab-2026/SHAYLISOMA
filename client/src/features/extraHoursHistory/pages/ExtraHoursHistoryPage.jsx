import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import StatusChip from '../../../components/common/StatusChip';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily } from '../../../theme/tokens';
import { formatMoney, formatShortDateTime } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';

const mono = { fontFamily: monoFamily, fontSize: 13 };

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    render: (row) => (
      <NameCode name={row.student?.fullName} code={row.student?.studentProfile?.studentId} />
    ),
  },
  { field: 'advisor', headerName: 'Requesting Advisor', render: (row) => row.advisor?.fullName },
  { field: 'requestedHours', headerName: 'Hours', align: 'right', numeric: true },
  {
    field: 'totalCost',
    headerName: 'Cost',
    align: 'right',
    render: (row) => (
      <Box component="span" sx={mono}>
        {formatMoney(row.totalCost)}
      </Box>
    ),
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
  {
    field: 'createdAt',
    headerName: 'Submitted',
    align: 'right',
    render: (row) => (
      <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
        {formatShortDateTime(row.createdAt)}
      </Box>
    ),
  },
];

// REQ-95
export default function ExtraHoursHistoryPage() {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, meta, loading, error, reload } = useFetch(
    () => extraHoursHistoryApi.list({ page }),
    [page],
  );
  return (
    <PageLayout
      title="Extra-hours history"
      subtitle="Every extra-hours request you can view, newest first. Open one to see its recorded decisions."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours history' }]}
    >
      <Panel flush aria-label="Extra-hours history">
        <DenseTable
          rows={data}
          columns={columns}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          serverPageSize={meta?.limit ?? 20}
          onPageChange={setPage}
          onRowClick={(row) => navigate(`/extra-hours-history/${row._id}`)}
          emptyTitle="No extra-hours requests"
          emptyDescription="Requests you can view will appear here."
        />
      </Panel>
    </PageLayout>
  );
}
