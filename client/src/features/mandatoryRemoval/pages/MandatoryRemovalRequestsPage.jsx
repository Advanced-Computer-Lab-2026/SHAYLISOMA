import { useState } from 'react';
import AssignmentLateRounded from '@mui/icons-material/AssignmentLateRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { mandatoryRemovalApi } from '../api';

const PAGE_SIZE = 20;

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    wrap: true,
    render: (request) => (
      <Stack spacing={0.25}>
        <Typography sx={{ fontWeight: 600 }}>
          {request.student?.fullName ?? 'Unknown student'}
        </Typography>
        <Typography variant="mono" sx={{ color: 'text.secondary' }}>
          {request.student?.studentProfile?.studentId ?? '—'}
        </Typography>
      </Stack>
    ),
  },
  {
    field: 'course',
    headerName: 'Course',
    wrap: true,
    render: (request) => (
      <Stack spacing={0.25}>
        <Typography sx={{ fontWeight: 600 }}>{request.course?.code ?? 'Unknown course'}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {request.course?.name ?? 'Course unavailable'}
        </Typography>
      </Stack>
    ),
  },
  {
    field: 'advisor',
    headerName: 'Submitted by',
    wrap: true,
    render: (request) => (
      <Stack spacing={0.25}>
        <Typography>{request.advisor?.fullName ?? 'Unknown Advisor'}</Typography>
        {request.advisor?.email && (
          <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {request.advisor.email}
          </Typography>
        )}
      </Stack>
    ),
  },
  {
    field: 'submittedAt',
    headerName: 'Submitted',
    render: (request) => (
      <Typography component="time" dateTime={request.submittedAt} variant="mono">
        {formatDateTime(request.submittedAt)}
      </Typography>
    ),
  },
  {
    field: 'status',
    headerName: 'Status',
    render: (request) => <StatusChip status={request.status} />,
  },
];

// REQ-65
export default function MandatoryRemovalRequestsPage() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => mandatoryRemovalApi.list(page, filters.search),
    [page, filters.search],
  );

  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }

  return (
    <PageLayout
      title="Mandatory-course removal requests"
      subtitle="Requests submitted by Advisors for Coordinator review."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Removal requests' }]}
    >
      {/* REQ-66 */}
      <FilterBar
        values={filters}
        onChange={updateFilters}
        searchPlaceholder="Search by Student ID, course code, Advisor name or GUC email"
        resultCount={meta?.total}
        resultLabel="requests"
      />
      <Box sx={{ '& .MuiTable-root': { minWidth: { xs: 760, lg: 920 } } }}>
        <DataTable
          columns={columns}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          onPageChange={setPage}
          pageSize={PAGE_SIZE}
          emptyIcon={AssignmentLateRounded}
          emptyTitle={filters.search ? 'No matching requests' : 'No removal requests'}
          emptyDescription={
            filters.search
              ? `No requests match “${filters.search}”. Try another search.`
              : 'Advisor submissions will appear here when they request a mandatory-course removal.'
          }
        />
      </Box>
    </PageLayout>
  );
}
