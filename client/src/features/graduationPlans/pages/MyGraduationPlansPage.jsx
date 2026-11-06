import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { graduationApi } from '../api';

// REQ-114: no Advisor options, private drafts or mutation controls are loaded here.
export default function MyGraduationPlansPage() {
  const [page, setPage] = useState(1);
  const state = useFetch(() => graduationApi.list({ page }), [page]);
  return (
    <PageLayout
      title="My graduation plans"
      subtitle="Plans appear here after Coordinator acceptance."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My graduation plans' }]}
    >
      <DataTable
        rows={state.data ?? []}
        loading={state.loading}
        error={state.error}
        onRetry={state.reload}
        total={state.meta?.total}
        page={page}
        onPageChange={setPage}
        emptyTitle="No accepted graduation plans"
        emptyDescription="Your graduation plan becomes visible after the Coordinator accepts it."
        columns={[
          {
            field: 'advisor',
            headerName: 'Advisor',
            render: (r) => r.advisor?.fullName ?? 'Unavailable',
          },
          {
            field: 'status',
            headerName: 'Status',
            render: (r) => <StatusChip status={r.status} />,
          },
          {
            field: 'submittedAt',
            headerName: 'Submitted',
            render: (r) => formatDateTime(r.submittedAt),
          },
          {
            field: 'actions',
            headerName: 'Plan',
            render: (r) => (
              <Button component={Link} to={`/my-graduation-plans/${r._id}`}>
                View plan
              </Button>
            ),
          },
        ]}
      />
    </PageLayout>
  );
}
