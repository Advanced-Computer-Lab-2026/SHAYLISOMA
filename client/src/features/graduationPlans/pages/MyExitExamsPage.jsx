import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button, Stack, Typography } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import DetailsCard from '../../../components/common/DetailsCard';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { graduationApi } from '../api';

// REQ-115: student status views never mount the Coordinator's decision form.
export default function MyExitExamsPage() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const state = useFetch(
    () => (id ? graduationApi.getExit(id) : graduationApi.exits(page)),
    [id, page],
  );
  return (
    <PageLayout
      title={id ? 'My exit-exam request' : 'My exit-exam requests'}
      subtitle="View requests submitted for you and the Coordinator's response."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'My exit-exam requests', ...(id ? { to: '/my-exit-exams' } : {}) },
        ...(id ? [{ label: 'Request' }] : []),
      ]}
    >
      {id ? (
        state.loading ? (
          <LoadingState variant="details" />
        ) : state.error ? (
          <ErrorState error={state.error} onRetry={state.reload} />
        ) : (
          <StudentExitExamDetails request={state.data} />
        )
      ) : (
        <DataTable
          rows={state.data ?? []}
          loading={state.loading}
          error={state.error}
          onRetry={state.reload}
          total={state.meta?.total}
          page={page}
          onPageChange={setPage}
          emptyTitle="No exit-exam requests"
          emptyDescription="Requests appear here when an Advisor submits one for you."
          columns={[
            {
              field: 'course',
              headerName: 'Course',
              render: (r) => (
                <Typography variant="mono">{r.course?.code ?? 'Unavailable'}</Typography>
              ),
            },
            {
              field: 'status',
              headerName: 'Status',
              render: (r) => <StatusChip status={r.status} />,
            },
            {
              field: 'responseNote',
              headerName: 'Coordinator response',
              wrap: true,
              render: (r) =>
                r.responseNote ||
                (r.status === 'PENDING'
                  ? 'Awaiting Coordinator response'
                  : 'No response note available'),
            },
            {
              field: 'decidedAt',
              headerName: 'Decided',
              render: (r) => formatDateTime(r.decidedAt),
            },
            {
              field: 'actions',
              headerName: 'Request',
              render: (r) => (
                <Button component={Link} to={`/my-exit-exams/${r._id}`}>
                  View request
                </Button>
              ),
            },
          ]}
        />
      )}
    </PageLayout>
  );
}

// REQ-115: shared display fields only; no request or decision actions.
export function StudentExitExamDetails({ request }) {
  return (
    <DetailsCard
      title={request.course?.name ?? 'Exit-exam request'}
      items={[
        {
          label: 'Course',
          value: (
            <Typography component="span" variant="mono">
              {request.course?.code}
            </Typography>
          ),
        },
        { label: 'Status', value: <StatusChip status={request.status} /> },
        { label: 'Advisor', value: request.advisor?.fullName },
        { label: 'Submitted', value: formatDateTime(request.createdAt) },
        {
          label: 'Planning terms',
          value: (request.terms ?? [])
            .map((term) => `${labelFor(term.season)} ${term.academicYear}`)
            .join(', '),
          fullWidth: true,
        },
        { label: 'Advisor reason', value: request.reason, fullWidth: true },
        {
          label: 'Coordinator response',
          value: (
            <Typography component="span" sx={{ whiteSpace: 'pre-wrap' }}>
              {request.responseNote ||
                (request.status === 'PENDING'
                  ? 'Awaiting Coordinator response'
                  : 'No response note available')}
            </Typography>
          ),
          fullWidth: true,
        },
        { label: 'Coordinator', value: request.decidedBy?.fullName },
        { label: 'Decided', value: formatDateTime(request.decidedAt) },
      ]}
    >
      <Stack sx={{ mt: 2 }}>
        <Button component={Link} to="/my-exit-exams">
          Back to my exit-exam requests
        </Button>
      </Stack>
    </DetailsCard>
  );
}
