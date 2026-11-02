import { useState } from 'react';
import { Stack, TablePagination, Typography, useMediaQuery } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import StackedRows from '../../schedules/components/StackedRows';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import SlotSummary from '../components/SlotSummary';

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

const columns = [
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
];

// REQ-43: visibility is enforced by the API; this page has no search, filters or decisions.
export default function StaffSlotChangeRequestsPage() {
  const [page, setPage] = useState(1);
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { data, meta, loading, error, reload } = useFetch(
    () => slotChangeRequestsApi.staffList({ page, limit: 20 }),
    [page],
  );
  return (
    <PageLayout
      title="Student slot-change requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
    >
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
          columns={columns}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total ?? 0}
          onPageChange={setPage}
          emptyTitle="No student slot-change requests"
          emptyDescription="Requests from Advising Students you are authorized to view will appear here."
        />
      )}
    </PageLayout>
  );
}
