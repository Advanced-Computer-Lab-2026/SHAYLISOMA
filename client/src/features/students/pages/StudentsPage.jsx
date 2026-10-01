import ClearRounded from '@mui/icons-material/ClearRounded';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import PageLayout from '../../../components/layout/PageLayout';
import StatusChip from '../../../components/common/StatusChip';
import {
  ACADEMIC_STANDING,
  MAJORS,
  STUDENT_TYPES,
  WORKFLOW_STATUSES,
} from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useDebounce } from '../../../hooks/useDebounce';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';

const PAGE_SIZE = 20;
const CURRENT_SEMESTERS = Array.from({ length: 10 }, (_, index) => ({
  value: String(index + 1),
  label: `Semester ${index + 1}`,
}));
const ACCOUNT_STATUSES = ['ACTIVE', 'INACTIVE'].map((value) => ({ value, label: labelFor(value) }));

const studentFilters = [
  { name: 'studentType', label: 'Student type', options: optionsFor(STUDENT_TYPES) },
  { name: 'assignedAdvisor', label: 'Assigned Advisor', options: [] },
  { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
  { name: 'currentSemester', label: 'Current semester', options: CURRENT_SEMESTERS },
  {
    name: 'academicStanding',
    label: 'Academic standing',
    options: optionsFor(ACADEMIC_STANDING),
  },
  {
    name: 'workflowStatus',
    label: 'Workflow status',
    options: optionsFor(WORKFLOW_STATUSES),
    minWidth: 200,
  },
  { name: 'accountStatus', label: 'Account status', options: ACCOUNT_STATUSES },
];

const EMPTY_FILTERS = {
  search: '',
  studentType: '',
  assignedAdvisor: '',
  major: '',
  currentSemester: '',
  academicStanding: '',
  workflowStatus: '',
  blockingStep: '',
  accountStatus: '',
};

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

// REQ-6, REQ-7, REQ-8
export default function StudentsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const debouncedBlockingStep = useDebounce(filters.blockingStep);
  const advisorList = useFetch(() => studentsApi.listAdvisors(), []);
  const filtersWithAdvisors = studentFilters.map((filter) =>
    filter.name === 'assignedAdvisor'
      ? {
          ...filter,
          options: (advisorList.data ?? []).map((advisor) => ({
            value: advisor._id,
            label: `${advisor.fullName} · ${advisor.email}`,
          })),
        }
      : filter,
  );
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      studentsApi.list({
        ...filters,
        blockingStep: debouncedBlockingStep,
        page,
        limit: PAGE_SIZE,
      }),
    [
      page,
      filters.search,
      filters.studentType,
      filters.assignedAdvisor,
      filters.major,
      filters.currentSemester,
      filters.academicStanding,
      filters.workflowStatus,
      debouncedBlockingStep,
      filters.accountStatus,
    ],
  );

  const changeFilters = (nextFilters) => {
    setFilters((current) => ({ ...current, ...nextFilters }));
    setPage(1);
  };

  const changeBlockingStep = (event) => {
    setFilters((current) => ({ ...current, blockingStep: event.target.value }));
    setPage(1);
  };

  const clearBlockingStep = () => {
    setFilters((current) => ({ ...current, blockingStep: '' }));
    setPage(1);
  };

  return (
    <PageLayout
      title="Students"
      subtitle="View student scheduling workflow status and details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Students' }]}
    >
      <FilterBar
        values={filters}
        onChange={changeFilters}
        searchPlaceholder="Search by student ID, name or GUC email"
        filters={filtersWithAdvisors}
        resultCount={meta?.total}
        resultLabel="students"
        actions={
          <TextField
            size="small"
            label="Blocking step"
            value={filters.blockingStep}
            onChange={changeBlockingStep}
            placeholder="Enter blocking step"
            sx={{ minWidth: 180 }}
            slotProps={{
              input: {
                endAdornment: filters.blockingStep ? (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label="Clear blocking step"
                      edge="end"
                      size="small"
                      onClick={clearBlockingStep}
                    >
                      <ClearRounded fontSize="small" />
                    </IconButton>
                  </InputAdornment>
                ) : undefined,
              },
            }}
          />
        }
      />
      {advisorList.error && (
        <Card sx={{ mb: 2 }}>
          <ErrorState
            title="We couldn't load the advisor list"
            error={advisorList.error}
            onRetry={advisorList.reload}
          />
        </Card>
      )}
      <DataTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        onRowClick={(student) => navigate(`/students/${student._id}`)}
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
