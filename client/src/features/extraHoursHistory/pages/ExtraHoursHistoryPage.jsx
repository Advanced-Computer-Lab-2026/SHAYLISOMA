import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';

const columns = [
  { field: 'student', headerName: 'Student', render: (row) => row.student?.fullName },
  { field: 'advisor', headerName: 'Requesting Advisor', render: (row) => row.advisor?.fullName },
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
  { field: 'createdAt', headerName: 'Submitted', render: (row) => formatDateTime(row.createdAt) },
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
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours history' }]}
    >
      <DataTable
        rows={data}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/extra-hours-history/${row._id}`)}
        emptyTitle="No extra-hours requests"
        emptyDescription="Requests you can view will appear here."
      />
    </PageLayout>
  );
}
