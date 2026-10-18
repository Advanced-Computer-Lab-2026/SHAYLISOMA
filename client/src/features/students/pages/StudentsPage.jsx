import ClearRounded from '@mui/icons-material/ClearRounded';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import {
  ACADEMIC_STANDING,
  ADVISING_WORKFLOW_STATUSES,
  MAJORS,
  NORMAL_WORKFLOW_STATUSES,
  STUDENT_TYPES,
  WORKFLOW_STATUSES,
} from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useDebounce } from '../../../hooks/useDebounce';
import { useFetch } from '../../../hooks/useFetch';
import { pillFieldSx } from '../../../theme/fieldProps';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';
import StudentDrawer from '../components/StudentDrawer';

const PAGE_SIZE = 20;
const CURRENT_SEMESTERS = Array.from({ length: 10 }, (_, index) => ({
  value: String(index + 1),
  label: `Semester ${index + 1}`,
}));
const ACCOUNT_STATUSES = ['ACTIVE', 'INACTIVE'].map((value) => ({ value, label: labelFor(value) }));

// REQ-8: restrict the workflow filter to the selected student type (both start at Not Started).
function workflowOptionsFor(studentType) {
  if (studentType === STUDENT_TYPES.NORMAL) return optionsFor(NORMAL_WORKFLOW_STATUSES);
  if (studentType === STUDENT_TYPES.ADVISING) return optionsFor(ADVISING_WORKFLOW_STATUSES);
  return optionsFor(WORKFLOW_STATUSES);
}

// The student type is the card's tab row; the rest are the filter pills above it
const typeTabs = [
  { value: '', label: 'All students' },
  ...optionsFor(STUDENT_TYPES).map((option) => ({ value: option.value, label: option.label })),
];
const studentFilters = [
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

// `title` shows the full text on hover when a long value is cut off with "…"
const meta = (children) => (
  <Typography
    component="span"
    title={typeof children === 'string' ? children : undefined}
    sx={{
      display: 'block',
      fontSize: 12,
      color: 'text.secondary',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    }}
  >
    {children}
  </Typography>
);

// REQ-6: every required field is shown; secondary ones sit on a second line to keep 6 columns
const columns = [
  {
    field: 'fullName',
    headerName: 'Student',
    minWidth: 220,
    render: (student) => {
      const idAndEmail = `${student.studentProfile?.studentId ?? '—'} · ${student.email}`;
      return (
        // A long email is cut off with "…"; the full text shows on hover
        <Box sx={{ minWidth: 0, maxWidth: 280 }} title={idAndEmail}>
          <NameCode name={student.fullName} code={idAndEmail} />
        </Box>
      );
    },
  },
  {
    field: 'studentType',
    headerName: 'Type',
    // "Normal" / "Advising": the column header already says what it is
    render: (student) => labelFor(student.studentProfile?.studentType).replace(' Student', ''),
  },
  {
    field: 'major',
    headerName: 'Major · Sem',
    render: (student) =>
      `${labelFor(student.studentProfile?.major)} · ${student.studentProfile?.currentSemester ?? '—'}`,
  },
  {
    field: 'assignedAdvisor',
    headerName: 'Assigned Advisor',
    minWidth: 150,
    render: (student) => {
      const advisor = student.studentProfile?.assignedAdvisor;
      return advisor ? (
        <Box sx={{ maxWidth: 200 }}>
          {advisor.fullName}
          {advisor.email && meta(advisor.email)}
        </Box>
      ) : (
        '—'
      );
    },
  },
  {
    field: 'workflowStatus',
    headerName: 'Workflow status',
    minWidth: 190,
    render: (student) => (
      <Box>
        <StatusChip status={student.studentProfile?.workflowStatus} size="small" />
        {student.studentProfile?.blockingStep &&
          meta(labelFor(student.studentProfile.blockingStep))}
      </Box>
    ),
  },
  {
    field: 'workflowUpdatedAt',
    headerName: 'Last update',
    align: 'right',
    render: (student) => (
      <Typography variant="mono" sx={{ color: 'text.secondary' }}>
        {formatDateTime(student.studentProfile?.workflowUpdatedAt)}
      </Typography>
    ),
  },
];

// REQ-6, REQ-7, REQ-8
export default function StudentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('selected');
  const select = (id) => setSearchParams(id ? { selected: id } : {}, { replace: true });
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
      : filter.name === 'workflowStatus'
        ? { ...filter, options: workflowOptionsFor(filters.studentType) }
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

  // REQ-9: ↑ / ↓ move to the previous / next student while the drawer is open
  useEffect(() => {
    if (!selectedId || !data?.length) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      // Leave arrow keys to dialogs, menus, the search palette and form fields opened over it
      const target = event.target instanceof Element ? event.target : null;
      if (
        event.defaultPrevented ||
        target?.closest('[role="dialog"]:not(.MuiDrawer-paper), [role="listbox"], [role="menu"]') ||
        target?.matches('input, textarea, select, [contenteditable="true"]')
      )
        return;
      const index = data.findIndex((student) => student._id === selectedId);
      const next = data[index + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) {
        event.preventDefault();
        setSearchParams({ selected: next._id }, { replace: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, data, setSearchParams]);

  const selectedIndex = data?.findIndex((student) => student._id === selectedId) ?? -1;
  const position =
    selectedIndex >= 0 && meta
      ? `${(page - 1) * PAGE_SIZE + selectedIndex + 1} of ${meta.total}`
      : null;

  const changeFilters = (nextFilters) => {
    setFilters((current) => {
      const next = { ...current, ...nextFilters };
      // Clear an incompatible selection in the same update so the API never gets stale filters.
      if (
        !workflowOptionsFor(next.studentType).some(({ value }) => value === next.workflowStatus)
      ) {
        next.workflowStatus = '';
      }
      return next;
    });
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
        actionFilterNames={['blockingStep', 'studentType']}
        actions={
          <TextField
            size="small"
            value={filters.blockingStep}
            onChange={changeBlockingStep}
            placeholder="Blocking step"
            sx={{ ...pillFieldSx, width: 170 }}
            slotProps={{
              htmlInput: { 'aria-label': 'Blocking step' },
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
      <Panel flush aria-label="Students">
        <PanelBar
          end={selectedId ? '↑ ↓ move between students' : 'Select a student to open their record'}
        >
          <PillTabs
            label="Student type"
            value={filters.studentType}
            onChange={(studentType) => changeFilters({ studentType })}
            items={typeTabs.map((tab) => ({
              ...tab,
              count: tab.value === filters.studentType ? meta?.total : undefined,
            }))}
          />
        </PanelBar>
        <DenseTable
          columns={columns}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(student) => select(student._id)}
          selectedId={selectedId}
          total={meta?.total}
          page={meta?.page ?? page}
          onPageChange={setPage}
          serverPageSize={meta?.limit ?? PAGE_SIZE}
          emptyTitle="No students found"
          emptyDescription="Try a different search or clear the filters."
        />
      </Panel>
      <StudentDrawer
        studentId={selectedId}
        position={position}
        onClose={() => select(null)}
        onUpdated={reload}
      />
    </PageLayout>
  );
}
