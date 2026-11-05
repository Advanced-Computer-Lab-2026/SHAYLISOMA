import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { extraHoursReviewApi } from '../api';

// REQ-88: only the authenticated Advising Student's approved requests.
export default function ApprovedExtraHoursPage() {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, meta, loading, error, reload } = useFetch(
    () => extraHoursReviewApi.mine({ page }),
    [page],
  );
  return (
    <PageLayout
      title="Approved extra hours"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Approved extra hours' }]}
      actions={
        <Button component={RouterLink} to="/" variant="outlined">
          Back to Home
        </Button>
      }
    >
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        total={meta?.total}
        page={page}
        onPageChange={setPage}
        onRowClick={(row) => navigate(`/approved-extra-hours/${row._id}`)}
        emptyTitle="No approved extra-hours requests"
        emptyDescription="Your requests will appear here after Coordinator approval."
        columns={[
          {
            field: 'courses',
            headerName: 'Courses',
            wrap: true,
            render: (row) => row.courses.map((course) => course.code).join(', '),
          },
          { field: 'requestedHours', headerName: 'Extra hours' },
          {
            field: 'totalCost',
            headerName: 'Total cost',
            render: (row) => <Typography variant="mono">{formatMoney(row.totalCost)}</Typography>,
          },
          {
            field: 'decision',
            headerName: 'Decision',
            render: (row) => <StatusChip status={row.decision} />,
          },
          {
            field: 'decidedAt',
            headerName: 'Approved',
            render: (row) => formatDateTime(row.decidedAt),
          },
        ]}
      />
    </PageLayout>
  );
}
