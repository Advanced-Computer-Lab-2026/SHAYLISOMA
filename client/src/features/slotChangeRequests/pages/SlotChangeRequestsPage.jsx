import { useState } from 'react';
import { Button, Stack, TablePagination, Typography, useMediaQuery } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StackedRows from '../../schedules/components/StackedRows';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import SlotChangeRequestForm from '../components/SlotChangeRequestForm';
import WithdrawRequestButton from '../components/WithdrawRequestButton';

// REQ-41, REQ-42
function RequestActions({ request, onChanged }) {
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
      <Button component={RouterLink} to={`/slot-change-requests/${request._id}`}>
        View details
      </Button>
      <WithdrawRequestButton request={request} onChanged={onChanged} />
    </Stack>
  );
}

const columns = (onChanged) => [
  {
    field: 'course',
    headerName: 'Course',
    render: (row) => row.originalSlot?.course?.code ?? 'Unavailable',
  },
  {
    field: 'component',
    headerName: 'Assigned slot',
    render: (row) =>
      row.originalSlot
        ? `${labelFor(row.originalSlot.type)} · Group ${row.originalSlot.groupNumber}`
        : 'Unavailable',
  },
  { field: 'status', headerName: 'Status', render: (row) => <StatusChip status={row.status} /> },
  { field: 'createdAt', headerName: 'Submitted', render: (row) => formatDateTime(row.createdAt) },
  {
    field: 'details',
    headerName: 'Request',
    render: (row) => <RequestActions request={row} onChanged={onChanged} />,
  },
];

// REQ-40, REQ-41, REQ-42
export default function SlotChangeRequestsPage() {
  const [page, setPage] = useState(1);
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const options = useFetch(() => slotChangeRequestsApi.options());
  const requests = useFetch(() => slotChangeRequestsApi.list({ page, limit: 20 }), [page]);

  function submitted() {
    setPage(1);
    requests.reload();
    options.reload();
  }

  return (
    <PageLayout
      title="Slot-change requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
    >
      <Stack spacing={3}>
        {options.loading ? (
          <LoadingState />
        ) : options.error ? (
          <ErrorState error={options.error} onRetry={options.reload} />
        ) : (
          <SlotChangeRequestForm
            options={options.data}
            onSubmitted={submitted}
            onRecheck={options.reload}
          />
        )}
        <Typography variant="h6" component="h2">
          My submitted requests
        </Typography>
        {phone && !requests.loading && !requests.error && requests.data?.length ? (
          <>
            <StackedRows
              label="My submitted requests"
              rows={requests.data}
              renderRow={(request) => (
                <Stack spacing={1}>
                  <Typography variant="mono">
                    {request.originalSlot?.course?.code ?? 'Course unavailable'}
                  </Typography>
                  <StatusChip status={request.status} sx={{ alignSelf: 'flex-start' }} />
                  <Typography variant="body2">{formatDateTime(request.createdAt)}</Typography>
                  <RequestActions request={request} onChanged={requests.reload} />
                </Stack>
              )}
            />
            <TablePagination
              component="div"
              count={requests.meta?.total ?? 0}
              page={page - 1}
              rowsPerPage={20}
              rowsPerPageOptions={[20]}
              onPageChange={(_event, next) => setPage(next + 1)}
            />
          </>
        ) : (
          <DataTable
            columns={columns(requests.reload)}
            rows={requests.data}
            loading={requests.loading}
            error={requests.error}
            onRetry={requests.reload}
            page={page}
            total={requests.meta?.total ?? 0}
            onPageChange={setPage}
            emptyTitle="No slot-change requests yet"
            emptyDescription="Your submitted requests and their responses will appear here."
          />
        )}
      </Stack>
    </PageLayout>
  );
}
