import { useState } from 'react';
import AssignmentLateRounded from '@mui/icons-material/AssignmentLateRounded';
import VisibilityRounded from '@mui/icons-material/VisibilityRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { mandatoryRemovalApi } from '../api';
import MandatoryRemovalRequestDetailsDialog from '../components/MandatoryRemovalRequestDetailsDialog';

const PAGE_SIZE = 20;
const MANDATORY_REMOVAL_STATUSES = {
  PENDING: REQUEST_STATUSES.PENDING,
  APPROVED: REQUEST_STATUSES.APPROVED,
  REJECTED: REQUEST_STATUSES.REJECTED,
};
const statusOptions = optionsFor(MANDATORY_REMOVAL_STATUSES);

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
  {
    field: 'details',
    headerName: 'Details',
    render: (request) => (
      <Button
        size="small"
        startIcon={<VisibilityRounded />}
        onClick={() => request.onViewDetails(request._id)}
      >
        View details
      </Button>
    ),
  },
];

// REQ-65
export default function MandatoryRemovalRequestsPage() {
  const [page, setPage] = useState(1);
  const [selectedRequestId, setSelectedRequestId] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    advisor: '',
    status: '',
    fromDate: '',
    toDate: '',
  });
  const {
    data: advisors,
    loading: advisorsLoading,
    error: advisorsError,
    reload: reloadAdvisors,
  } = useFetch(() => mandatoryRemovalApi.advisors(), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => mandatoryRemovalApi.list({ page, ...filters }),
    [page, filters.search, filters.advisor, filters.status, filters.fromDate, filters.toDate],
  );
  const hasActiveFilters = Object.values(filters).some(Boolean);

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
      {/* REQ-67 */}
      <FilterBar
        values={filters}
        onChange={updateFilters}
        searchPlaceholder="Search by Student ID, course code, Advisor name or GUC email"
        filters={[
          {
            name: 'advisor',
            label: 'Advisor',
            minWidth: 200,
            options: (advisors ?? []).map((advisor) => ({
              value: advisor._id,
              label: `${advisor.fullName} · ${advisor.email}`,
            })),
          },
          { name: 'status', label: 'Status', options: statusOptions },
        ]}
        actionFilterNames={['fromDate', 'toDate']}
        resultCount={meta?.total}
        resultLabel="requests"
        actions={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              size="small"
              type="date"
              label="From date"
              value={filters.fromDate}
              onChange={(event) => updateFilters({ ...filters, fromDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'From date' } }}
            />
            <TextField
              size="small"
              type="date"
              label="To date"
              value={filters.toDate}
              onChange={(event) => updateFilters({ ...filters, toDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'To date' } }}
            />
          </Stack>
        }
      />
      {advisorsError && (
        <Alert
          severity="error"
          action={<Button onClick={reloadAdvisors}>Retry</Button>}
          sx={{ mb: 2 }}
        >
          Advisor filter options could not be loaded.
        </Alert>
      )}
      {advisorsLoading && !advisors && (
        <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', mb: 1 }}>
          Loading Advisor filter options…
        </Typography>
      )}
      <Box sx={{ '& .MuiTable-root': { minWidth: { xs: 760, lg: 920 } } }}>
        <DataTable
          columns={columns}
          rows={(data ?? []).map((request) => ({
            ...request,
            onViewDetails: setSelectedRequestId,
          }))}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          onPageChange={setPage}
          pageSize={PAGE_SIZE}
          emptyIcon={AssignmentLateRounded}
          emptyTitle={hasActiveFilters ? 'No matching requests' : 'No removal requests'}
          emptyDescription={
            filters.search
              ? `No requests match “${filters.search}”. Try another search.`
              : hasActiveFilters
                ? 'No requests match the selected filters. Clear filters to see all requests.'
                : 'Advisor submissions will appear here when they request a mandatory-course removal.'
          }
        />
      </Box>
      {selectedRequestId && (
        <MandatoryRemovalRequestDetailsDialog
          requestId={selectedRequestId}
          onClose={() => setSelectedRequestId(null)}
          onDecided={reload}
        />
      )}
    </PageLayout>
  );
}
