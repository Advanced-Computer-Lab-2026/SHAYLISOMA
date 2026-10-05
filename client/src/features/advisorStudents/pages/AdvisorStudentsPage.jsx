import { useState } from 'react';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { advisorStudentsApi } from '../api';

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

// REQ-50: every advising student, including those assigned to other advisors.
// Search (REQ-51), filters (REQ-52) and opening a student (REQ-53) come in the next commits.
export default function AdvisorStudentsPage() {
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(
    () => advisorStudentsApi.list({ page }),
    [page],
  );

  return (
    <PageLayout
      title="Advising students"
      subtitle="All advising students, including those assigned to other advisors."
    >
      {typeof meta?.total === 'number' && (
        <Typography
          sx={{ mb: 1.25, px: 0.5, fontSize: 12, color: 'text.disabled' }}
          aria-live="polite"
        >
          {meta.total.toLocaleString('en-US')} students
        </Typography>
      )}
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        emptyTitle="No advising students yet"
        emptyDescription="Advising students will appear here once they are added."
        columns={[
          {
            field: 'fullName',
            headerName: 'Student',
            render: (student) => (
              <>
                <Typography variant="body2">{student.fullName}</Typography>
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {student.studentProfile.studentId}
                </Typography>
              </>
            ),
          },
          {
            field: 'assignedAdvisor',
            headerName: 'Assigned advisor',
            render: (s) => s.studentProfile.assignedAdvisor?.fullName ?? 'Unassigned',
          },
          {
            field: 'workflowStatus',
            headerName: 'Workflow status',
            render: (s) => labelFor(s.studentProfile.workflowStatus),
          },
          {
            field: 'blockingStep',
            headerName: 'Blocking step',
            render: (s) => s.studentProfile.blockingStep ?? '—',
          },
          {
            field: 'lastUpdate',
            headerName: 'Last update',
            render: (s) => formatDateTime(s.studentProfile.workflowUpdatedAt),
          },
        ]}
      />
    </PageLayout>
  );
}
