import {
  Button,
  Stack,
  TablePagination,
  TextField,
  Typography,
  useMediaQuery,
} from '@mui/material';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import StackedRows from '../../schedules/components/StackedRows';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import SlotSummary from '../components/SlotSummary';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';

const filterNames = ['search', 'status', 'advisor', 'course', 'submittedOn'];

function DetailsLink({ request, query }) {
  return (
    <Button
      component={RouterLink}
      to={`/advising-slot-change-requests/${request._id}${query ? `?${query}` : ''}`}
    >
      View details
    </Button>
  );
}

function StudentSummary({ student }) {
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2">{student?.fullName ?? 'Student unavailable'}</Typography>
      <Typography variant="mono">
        {student?.studentProfile?.studentId ?? 'ID unavailable'}
      </Typography>
    </Stack>
  );
}

const columns = (query) => [
  {
    field: 'student',
    headerName: 'Student',
    render: (row) => <StudentSummary student={row.student} />,
  },
  {
    field: 'originalSlot',
    headerName: 'Course / original assigned slot',
    render: (row) => <SlotSummary slot={row.originalSlot} />,
  },
  {
    field: 'createdAt',
    headerName: 'Submitted (Cairo)',
    render: (row) => formatDateTime(row.createdAt),
  },
  { field: 'status', headerName: 'Status', render: (row) => <StatusChip status={row.status} /> },
  {
    field: 'details',
    headerName: 'Request',
    render: (row) => <DetailsLink request={row} query={query} />,
  },
];

// REQ-43, REQ-44, REQ-45, REQ-46: URL state keeps search/filters when returning from details.
export default function StaffSlotChangeRequestsPage() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const filters = Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? '']));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const changeFilters = (values) =>
    setParams(Object.fromEntries(Object.entries(values).filter(([, value]) => value)));
  const setPage = (next) => {
    const values = new URLSearchParams(params);
    values.set('page', next);
    setParams(values);
  };
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const choices = useFetch(() => slotChangeRequestsApi.staffOptions());
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      slotChangeRequestsApi.staffList({
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        page,
        limit: 20,
      }),
    [query],
  );
  return (
    <PageLayout
      title="Student slot-change requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
    >
      {choices.loading ? (
        <LoadingState rows={1} />
      ) : choices.error ? (
        <ErrorState error={choices.error} onRetry={choices.reload} />
      ) : (
        <FilterBar
          values={filters}
          onChange={changeFilters}
          searchPlaceholder="Search by student ID, name or course code"
          resultCount={meta?.total}
          resultLabel="requests"
          filters={[
            { name: 'status', label: 'Status', options: optionsFor(REQUEST_STATUSES) },
            {
              name: 'advisor',
              label: 'Advisor',
              options: choices.data.advisors.map((advisor) => ({
                value: advisor._id,
                label: advisor.fullName,
              })),
            },
            {
              name: 'course',
              label: 'Course',
              options: choices.data.courses.map((course) => ({
                value: course._id,
                label: `${course.code} · ${course.name}`,
              })),
            },
          ]}
          actionFilterNames={['submittedOn']}
          actions={
            <TextField
              type="date"
              size="small"
              label="Submitted on (Cairo)"
              value={filters.submittedOn}
              onChange={(event) => changeFilters({ ...filters, submittedOn: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          }
        />
      )}
      {phone && !loading && !error && data?.length ? (
        <Stack spacing={1}>
          <StackedRows
            label="Student slot-change requests"
            rows={data}
            renderRow={(request) => (
              <>
                <StudentSummary student={request.student} />
                <SlotSummary slot={request.originalSlot} />
                <Typography variant="body2">{formatDateTime(request.createdAt)} (Cairo)</Typography>
                <StatusChip status={request.status} sx={{ justifySelf: 'start' }} />
                <DetailsLink request={request} query={query} />
              </>
            )}
          />
          <TablePagination
            component="div"
            count={meta?.total ?? 0}
            page={page - 1}
            rowsPerPage={20}
            rowsPerPageOptions={[20]}
            onPageChange={(_event, next) => setPage(next + 1)}
          />
        </Stack>
      ) : (
        <DataTable
          columns={columns(query)}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total ?? 0}
          onPageChange={setPage}
          emptyTitle={
            Object.values(filters).some(Boolean)
              ? 'No matching slot-change requests'
              : 'No student slot-change requests'
          }
          emptyDescription="Requests from Advising Students you are authorized to view will appear here."
        />
      )}
    </PageLayout>
  );
}
