import { useState } from 'react';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import { ADVISING_REASONS, ADVISING_WORKFLOW_STATUSES, MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { advisorStudentsApi } from '../api';
import { EMPTY_FILTERS, PENDING_REQUEST_OPTIONS } from '../filters';

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';

// REQ-50: every advising student, including those assigned to other advisors.
// REQ-51: search by student ID, name or GUC email. REQ-52: combinable filters.
// Opening a student (REQ-53) comes in the next commit.
export default function AdvisorStudentsPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const advisors = useFetch(() => advisorStudentsApi.advisors(), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => advisorStudentsApi.list({ ...filters, page }),
    [
      page,
      filters.search,
      filters.advisor,
      filters.major,
      filters.advisingReason,
      filters.scheduleStatus,
      filters.pendingRequestType,
    ],
  );

  // The logged-in advisor comes first and reads "My assigned students".
  const advisorList = advisors.data ?? [];
  const advisorOptions = [
    ...advisorList.filter((a) => a.isMe),
    ...advisorList.filter((a) => !a.isMe),
  ].map((a) => ({ value: a._id, label: a.isMe ? 'My assigned students' : a.fullName }));

  const filterDefinitions = [
    { name: 'advisor', label: 'Advisor', options: advisorOptions, minWidth: 190 },
    { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
    { name: 'advisingReason', label: 'Advising reason', options: optionsFor(ADVISING_REASONS), minWidth: 190 },
    {
      name: 'scheduleStatus',
      label: 'Schedule status',
      options: optionsFor(ADVISING_WORKFLOW_STATUSES),
      minWidth: 190,
    },
    {
      name: 'pendingRequestType',
      label: 'Pending request',
      options: PENDING_REQUEST_OPTIONS,
      minWidth: 170,
    },
  ];

  return (
    <PageLayout
      title="Advising students"
      subtitle="All advising students, including those assigned to other advisors."
    >
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        searchPlaceholder="Search by student ID, name or GUC email"
        filters={filterDefinitions}
        resultCount={meta?.total}
        resultLabel="students"
      />
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={meta?.page ?? page}
        total={meta?.total}
        onPageChange={setPage}
        pageSize={meta?.limit}
        emptyTitle="No students found"
        emptyDescription="Try a different search or clear the filters."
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
