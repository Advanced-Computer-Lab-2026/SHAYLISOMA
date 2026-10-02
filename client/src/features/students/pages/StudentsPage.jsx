import Typography from '@mui/material/Typography';
import { useState } from 'react';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import PageLayout from '../../../components/layout/PageLayout';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';

const PAGE_SIZE = 20;

const mono = (value) => <Typography variant="mono">{value || '—'}</Typography>;

const columns = [
  { field: 'fullName', headerName: 'Full name', minWidth: 170 },
  { field: 'email', headerName: 'GUC email', minWidth: 220 },
  {
    field: 'studentId',
    headerName: 'Student ID',
    render: (student) => mono(student.studentProfile?.studentId),
  },
  {
    field: 'studentType',
    headerName: 'Student type',
    render: (student) => labelFor(student.studentProfile?.studentType),
  },
  {
    field: 'major',
    headerName: 'Major',
    render: (student) => labelFor(student.studentProfile?.major),
  },
  {
    field: 'currentSemester',
    headerName: 'Semester',
    align: 'right',
    numeric: true,
    render: (student) => student.studentProfile?.currentSemester ?? '—',
  },
  {
    field: 'assignedAdvisor',
    headerName: 'Assigned Advisor',
    minWidth: 180,
    render: (student) => {
      const advisor = student.studentProfile?.assignedAdvisor;
      return advisor ? (
        <>
          {advisor.fullName}
          {advisor.email && (
            <Typography
              variant="mono"
              component="span"
              sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}
            >
              {advisor.email}
            </Typography>
          )}
        </>
      ) : (
        '—'
      );
    },
  },
  {
    field: 'workflowStatus',
    headerName: 'Workflow status',
    render: (student) => (
      <StatusChip status={student.studentProfile?.workflowStatus} size="small" />
    ),
  },
  {
    field: 'blockingStep',
    headerName: 'Blocking step',
    wrap: true,
    minWidth: 150,
    render: (student) => labelFor(student.studentProfile?.blockingStep),
  },
  {
    field: 'workflowUpdatedAt',
    headerName: 'Last update',
    minWidth: 175,
    render: (student) => mono(formatDateTime(student.studentProfile?.workflowUpdatedAt)),
  },
];

// REQ-6
export default function StudentsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { data, meta, loading, error, reload } = useFetch(
    () => studentsApi.list({ page, limit: PAGE_SIZE, search }),
    [page, search],
  );

  const changeSearch = ({ search: nextSearch }) => {
    setSearch(nextSearch);
    setPage(1);
  };

  return (
    <PageLayout
      title="Students"
      subtitle="View student scheduling workflow status and details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Students' }]}
    >
      <FilterBar
        values={{ search }}
        onChange={changeSearch}
        searchPlaceholder="Search by student ID, name or GUC email"
        resultCount={meta?.total}
        resultLabel="students"
      />
      <DataTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        total={meta?.total}
        page={meta?.page ?? page}
        onPageChange={setPage}
        pageSize={meta?.limit ?? PAGE_SIZE}
        emptyTitle="No students found"
        emptyDescription="Student records will appear here when they are available."
      />
    </PageLayout>
  );
}
