import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  Chip,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import {
  ACADEMIC_STANDING,
  ADVISING_WORKFLOW_STATUSES,
  MAJORS,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
  WORKFLOW_STATUSES,
} from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { toneFor } from '../../../theme/statusTones';
import { tones } from '../../../theme/tokens';
import { formatShortDateTime } from '../../../utils/format';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import { studentsApi } from '../api';
import StudentDetailsDialog from '../components/StudentDetailsDialog';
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

// The student type is the card's tab row; the rest are the filter pills beside it
const typeTabs = [
  { value: '', label: 'All' },
  ...optionsFor(STUDENT_TYPES).map((option) => ({
    value: option.value,
    label: option.label.replace(' Student', ''),
  })),
];
// REQ-7: every blocking step the workflow can write, so the filter is a fixed list to pick from
// instead of free text that has to be spelled exactly
const BLOCKING_STEPS = [
  'Schedule assignment',
  'Assign missing course slots',
  'Swap response',
  'Swap review',
  'Advisor draft',
  'Student review',
  'Change request',
  'Coordinator approval',
  'Payment choice',
  'Complete extra-hours payment',
  'Next installment',
  'Processing',
  'Schedule confirmation',
].map((step) => ({ value: step, label: step }));

const studentFilters = [
  { name: 'assignedAdvisor', label: 'Advisor', options: [], minWidth: 130 },
  { name: 'major', label: 'Major', options: optionsFor(MAJORS), minWidth: 110 },
  { name: 'currentSemester', label: 'Semester', options: CURRENT_SEMESTERS, minWidth: 120 },
  {
    name: 'academicStanding',
    label: 'Standing',
    options: optionsFor(ACADEMIC_STANDING),
    minWidth: 120,
  },
  {
    name: 'workflowStatus',
    label: 'Workflow status',
    options: optionsFor(WORKFLOW_STATUSES),
    minWidth: 160,
  },
  { name: 'blockingStep', label: 'Blocking step', options: BLOCKING_STEPS, minWidth: 150 },
  { name: 'accountStatus', label: 'Account status', options: ACCOUNT_STATUSES, minWidth: 140 },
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
    minWidth: 190,
    render: (student) => {
      const idAndEmail = `${student.studentProfile?.studentId ?? '—'} · ${student.email}`;
      return (
        // A long email is cut off with "…"; the full text shows on hover
        <Box sx={{ minWidth: 0, maxWidth: 240 }} title={idAndEmail}>
          <NameCode name={student.fullName} code={idAndEmail} />
        </Box>
      );
    },
  },
  {
    field: 'major',
    headerName: 'Major · sem',
    render: (student) => (
      <Box>
        {`${labelFor(student.studentProfile?.major)} · ${student.studentProfile?.currentSemester ?? '—'}`}
        {/* "Normal" / "Advising": the student type, under the cohort */}
        {meta(labelFor(student.studentProfile?.studentType).replace(' Student', ''))}
      </Box>
    ),
  },
  {
    field: 'assignedAdvisor',
    headerName: 'Advisor',
    minWidth: 130,
    render: (student) => {
      const advisor = student.studentProfile?.assignedAdvisor;
      if (advisor) {
        return (
          <Box sx={{ maxWidth: 180 }}>
            {advisor.fullName}
            {advisor.email && meta(advisor.email)}
          </Box>
        );
      }
      return student.studentProfile?.studentType === STUDENT_TYPES.ADVISING ? (
        <Chip tone="orange">Unassigned</Chip>
      ) : (
        '—'
      );
    },
  },
  {
    field: 'workflowStatus',
    headerName: 'Status',
    render: (student) => (
      <StatusChip status={student.studentProfile?.workflowStatus} size="small" />
    ),
  },
  {
    field: 'blockingStep',
    headerName: 'Waiting on',
    render: (student) =>
      student.studentProfile?.blockingStep ? labelFor(student.studentProfile.blockingStep) : '—',
  },
  {
    field: 'workflowUpdatedAt',
    headerName: 'Updated',
    render: (student) => (
      <Typography variant="mono" sx={{ color: 'text.secondary' }}>
        {formatShortDateTime(student.studentProfile?.workflowUpdatedAt)}
      </Typography>
    ),
  },
];

const coordinatorColumns = columns.map((column, index) => {
  const width = ['23%', '12%', '17%', '15%', '12%', '9%', '12%'][index];
  const sizing = { ...column, width, wrap: true };
  if (column.field === 'major') return { ...sizing, headerName: 'Major · semester' };
  if (column.field === 'assignedAdvisor') {
    return {
      ...sizing,
      render: (student) => {
        const profile = student.studentProfile;
        if (profile?.assignedAdvisor) return column.render(student);
        return profile?.studentType === STUDENT_TYPES.ADVISING ? (
          <Typography component="span" variant="body2" sx={{ color: tones.orange.fg }}>
            Unassigned
          </Typography>
        ) : (
          '—'
        );
      },
    };
  }
  if (column.field === 'workflowStatus') {
    return {
      ...sizing,
      render: (student) => {
        const status = student.studentProfile?.workflowStatus;
        return (
          <Box component="span" sx={{ display: 'inline-flex', alignItems: 'baseline', gap: 0.75 }}>
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                flexShrink: 0,
                width: 7,
                height: 7,
                borderRadius: '50%',
                bgcolor: toneFor(status).solid,
              }}
            />
            {labelFor(status)}
          </Box>
        );
      },
    };
  }
  return sizing;
});

// REQ-6, REQ-7, REQ-8, REQ-9
export default function StudentsPage() {
  const { user } = useAuth();
  const isCoordinator = user?.role === ROLES.COORDINATOR;
  const wide = useMediaQuery((theme) => theme.breakpoints.up('lg'));
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('selected');
  const select = (id) => setSearchParams(id ? { selected: id } : {}, { replace: true });
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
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
  const {
    data,
    meta: listMeta,
    loading,
    error,
    reload,
  } = useFetch(
    () =>
      studentsApi.list({
        ...filters,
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
      filters.blockingStep,
      filters.accountStatus,
    ],
  );

  // REQ-9: ↑ / ↓ move to the previous / next student while one is open; Esc closes the side card
  useEffect(() => {
    if (isCoordinator || !selectedId || !data?.length) return undefined;
    const onKeyDown = (event) => {
      const stepping = event.key === 'ArrowDown' || event.key === 'ArrowUp';
      // On narrow screens the drawer closes itself on Esc
      const closing = event.key === 'Escape' && wide;
      if (!stepping && !closing) return;
      // Leave keys to dialogs, menus, the search palette and form fields opened over it
      const target = event.target instanceof Element ? event.target : null;
      if (
        event.defaultPrevented ||
        target?.closest('[role="dialog"]:not(.MuiDrawer-paper), [role="listbox"], [role="menu"]') ||
        target?.matches('input, textarea, select, [contenteditable="true"]')
      )
        return;
      if (closing) {
        setSearchParams({}, { replace: true });
        return;
      }
      const index = data.findIndex((student) => student._id === selectedId);
      const next = data[index + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) {
        event.preventDefault();
        setSearchParams({ selected: next._id }, { replace: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, data, setSearchParams, wide, isCoordinator]);

  const selectedIndex = data?.findIndex((student) => student._id === selectedId) ?? -1;
  const position =
    selectedIndex >= 0 && listMeta
      ? `${(page - 1) * PAGE_SIZE + selectedIndex + 1} of ${listMeta.total}`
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

  const total = listMeta?.total;
  const open = !isCoordinator && wide && Boolean(selectedId);
  const refreshAssignment = () => {
    reload();
    advisorList.reload();
  };
  const tableColumns = isCoordinator
    ? [
        ...coordinatorColumns,
        {
          field: 'advisorAction',
          headerName: 'Assign / Reassign Advisor',
          width: '12%',
          minWidth: 150,
          wrap: true,
          render: (student) => (
            <AssignAdvisorAction student={student} onUpdated={refreshAssignment} tableAction />
          ),
        },
      ]
    : columns;

  return (
    <PageLayout
      title="Students"
      subtitle="View student scheduling workflow status and details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Students' }]}
      showSearch={false}
      actions={
        !isCoordinator && (
          <BarSlot sx={{ width: { xs: '100%', sm: 340 } }}>
            <FilterBar
              values={filters}
              onChange={changeFilters}
              searchPlaceholder="Search by student ID, name or GUC email"
            />
          </BarSlot>
        )
      }
    >
      {advisorList.error && (
        <Panel sx={{ mb: 2 }}>
          <ErrorState
            title="We couldn't load the advisor list"
            error={advisorList.error}
            onRetry={advisorList.reload}
          />
        </Panel>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: open ? 'minmax(0, 1fr) 380px' : 'minmax(0, 1fr)',
        }}
      >
        <Panel
          flush
          aria-label="Students"
          sx={{
            alignSelf: 'start',
            minWidth: 0,
            ...(isCoordinator && {
              '& table': { tableLayout: 'fixed', minWidth: 900 },
              '& th': { whiteSpace: 'normal' },
              '& td': { overflowWrap: 'anywhere' },
            }),
          }}
        >
          <PanelBar>
            <PillTabs
              label="Student type"
              value={filters.studentType}
              onChange={(studentType) => changeFilters({ studentType })}
              items={typeTabs.map((tab) => ({
                ...tab,
                count: tab.value === filters.studentType ? total : undefined,
              }))}
            />
            <BarSlot sx={isCoordinator ? { width: '100%' } : undefined}>
              <FilterBar
                showSearch={isCoordinator}
                searchPlaceholder="Search by student ID, name or GUC email"
                values={filters}
                onChange={changeFilters}
                filters={filtersWithAdvisors}
                actionFilterNames={['studentType']}
              />
            </BarSlot>
          </PanelBar>
          <DenseTable
            columns={tableColumns}
            rows={data}
            loading={loading}
            error={error}
            onRetry={reload}
            onRowClick={(student) => select(student._id)}
            selectedId={selectedId}
            total={total}
            page={listMeta?.page ?? page}
            onPageChange={setPage}
            serverPageSize={listMeta?.limit ?? PAGE_SIZE}
            summary={
              typeof total === 'number'
                ? `${total.toLocaleString('en-US')} ${total === 1 ? 'student' : 'students'} · ${
                    selectedId ? '↑ ↓ to step through' : 'select one to open it'
                  }`
                : undefined
            }
            emptyTitle="No students found"
            emptyDescription="Try a different search or clear the filters."
          />
        </Panel>
        {open && (
          <StudentDrawer
            inline
            studentId={selectedId}
            position={position}
            onClose={() => select(null)}
            onUpdated={reload}
          />
        )}
      </Box>
      {!isCoordinator && !wide && (
        <StudentDrawer
          studentId={selectedId}
          position={position}
          onClose={() => select(null)}
          onUpdated={reload}
        />
      )}
      {isCoordinator && selectedId && (
        <StudentDetailsDialog
          key={selectedId}
          studentId={selectedId}
          position={position}
          previousId={selectedIndex > 0 ? data[selectedIndex - 1]?._id : undefined}
          nextId={selectedIndex >= 0 ? data[selectedIndex + 1]?._id : undefined}
          onSelect={select}
          onClose={() => select(null)}
          onUpdated={refreshAssignment}
        />
      )}
    </PageLayout>
  );
}
