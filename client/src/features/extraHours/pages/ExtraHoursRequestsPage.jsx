import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { extraHoursApi } from '../api';

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    render: (row) => (
      <>
        {row.student?.fullName}
        <Typography variant="mono" component="div">
          {row.student?.studentProfile?.studentId}
        </Typography>
      </>
    ),
  },
  { field: 'advisor', headerName: 'Requesting Advisor', render: (row) => row.advisor?.fullName },
  { field: 'requestedHours', headerName: 'Requested hours' },
  {
    field: 'totalCost',
    headerName: 'Total cost',
    render: (row) => <Typography variant="mono">{formatMoney(row.totalCost)}</Typography>,
  },
  {
    field: 'decision',
    headerName: 'Coordinator decision',
    render: (row) => <StatusChip status={row.decision} />,
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement status',
    render: (row) => <StatusChip status={row.settlementStatus} />,
  },
  { field: 'createdAt', headerName: 'Submitted', render: (row) => formatDateTime(row.createdAt) },
];
// REQ-84, REQ-85: Coordinator list, student-ID search and read-only details.
export default function ExtraHoursRequestsPage() {
  const [query, setQuery] = useState({ search: '', page: 1 });
  const navigate = useNavigate();
  const { data, meta, loading, error, reload } = useFetch(() => extraHoursApi.list(query), [query]);
  return (
    <PageLayout
      title="Extra-hours requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours requests' }]}
      actions={
        <Button component={RouterLink} to="/" variant="outlined">
          Back to Home
        </Button>
      }
    >
      <FilterBar
        values={query}
        onChange={(values) => setQuery({ ...values, page: 1 })}
        searchPlaceholder="Search by student ID"
        resultCount={meta?.total}
        resultLabel="requests"
      />
      <DataTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        total={meta?.total}
        page={query.page}
        onPageChange={(page) => setQuery({ ...query, page })}
        onRowClick={(row) => navigate(`/extra-hours-requests/${row._id}`)}
        emptyTitle="No extra-hours requests"
        emptyDescription="Submitted requests matching the student ID will appear here."
      />
    </PageLayout>
  );
}
