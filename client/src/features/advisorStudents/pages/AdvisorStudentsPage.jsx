import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { ADVISING_REASONS, ADVISING_WORKFLOW_STATUSES, MAJORS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorStudentsApi } from '../api';
import { EMPTY_FILTERS, PENDING_REQUEST_OPTIONS } from '../filters';

const FILTER_KEYS = Object.keys(EMPTY_FILTERS);

// REQ-58: building the schedule is the advisor's main job, so every row leads straight to it
const scheduleActionLabel = (status) =>
  status === ADVISING_WORKFLOW_STATUSES.NOT_STARTED
    ? 'Build schedule'
    : status === ADVISING_WORKFLOW_STATUSES.DRAFT || status === ADVISING_WORKFLOW_STATUSES.REOPENED
      ? 'Continue'
      : 'Open schedule';

// REQ-50: every advising student, including those assigned to other advisors.
// REQ-51: search by student ID, name or GUC email. REQ-52: combinable filters.
// REQ-53: click a row to open the student's details.
// Search, filters and page live in the URL, so coming back from a student keeps the results.
// One card: All / My students tabs (the advisor filter) on top, then the paged list.
export default function AdvisorStudentsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) ?? '']));
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const updateQuery = (nextFilters, nextPage = 1) => {
    const params = {};
    for (const key of FILTER_KEYS) if (nextFilters[key]) params[key] = nextFilters[key];
    if (nextPage > 1) params.page = String(nextPage);
    setSearchParams(params, { replace: true });
  };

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
  const me = advisorList.find((a) => a.isMe);
  const tabValue =
    filters.advisor && filters.advisor === me?._id ? 'mine' : filters.advisor ? 'other' : '';
  const advisorOptions = [
    ...advisorList.filter((a) => a.isMe),
    ...advisorList.filter((a) => !a.isMe),
  ].map((a) => ({ value: a._id, label: a.isMe ? 'My assigned students' : a.fullName }));

  const filterDefinitions = [
    { name: 'advisor', label: 'Advisor', options: advisorOptions, minWidth: 190 },
    { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
    {
      name: 'advisingReason',
      label: 'Advising reason',
      options: optionsFor(ADVISING_REASONS),
      minWidth: 190,
    },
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
      subtitle="Every advising student, yours and other advisors’. Open a row to see the student’s details."
    >
      <FilterBar
        values={filters}
        onChange={(next) => updateQuery(next, 1)}
        searchPlaceholder="Search by student ID, name or GUC email"
        filters={filterDefinitions}
      />
      {advisors.error && (
        <Card sx={{ mb: 2 }}>
          <ErrorState
            title="We couldn't load the advisor list"
            error={advisors.error}
            onRetry={advisors.reload}
          />
        </Card>
      )}
      <Panel flush aria-label="Advising students">
        <PanelBar end="Open a row for the student’s details">
          <PillTabs
            label="Whose students"
            value={tabValue}
            onChange={(tab) => {
              if (tab === 'other') return; // already showing that advisor's students
              updateQuery({ ...filters, advisor: tab === 'mine' ? (me?._id ?? '') : '' }, 1);
            }}
            items={[
              { value: '', label: 'All advising students' },
              ...(me ? [{ value: 'mine', label: 'My assigned students' }] : []),
              ...(filters.advisor && filters.advisor !== me?._id
                ? [
                    {
                      value: 'other',
                      label:
                        advisorList.find((a) => a._id === filters.advisor)?.fullName ?? 'Advisor',
                    },
                  ]
                : []),
            ].map((tab) => ({ ...tab, count: tabValue === tab.value ? meta?.total : undefined }))}
          />
        </PanelBar>
        <DenseTable
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(student) =>
            navigate(`/advising-students/${student._id}`, {
              state: { backSearch: location.search },
            })
          }
          page={meta?.page ?? page}
          total={meta?.total}
          onPageChange={(nextPage) => updateQuery(filters, nextPage)}
          serverPageSize={meta?.limit ?? 20}
          emptyTitle="No students found"
          emptyDescription="Try a different search or clear the filters."
          columns={[
            {
              field: 'fullName',
              headerName: 'Student',
              render: (student) => (
                <NameCode name={student.fullName} code={student.studentProfile.studentId} />
              ),
            },
            {
              field: 'assignedAdvisor',
              headerName: 'Assigned advisor',
              render: (s) =>
                s.studentProfile.assignedAdvisor?.fullName ?? (
                  <Typography
                    component="span"
                    sx={{ color: 'text.secondary', fontSize: 'inherit' }}
                  >
                    Unassigned
                  </Typography>
                ),
            },
            {
              // The status and what it waits on, in one cell (the next step reads at a glance)
              field: 'workflowStatus',
              headerName: 'Workflow status',
              render: (s) => (
                <>
                  <StatusChip status={s.studentProfile.workflowStatus} size="small" />
                  {s.studentProfile.blockingStep && (
                    <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
                      Waiting on: {s.studentProfile.blockingStep}
                    </Typography>
                  )}
                </>
              ),
            },
            {
              field: 'lastUpdate',
              headerName: 'Last update',
              align: 'right',
              render: (s) => (
                <Typography variant="mono" sx={{ color: 'text.secondary', fontSize: 13 }}>
                  {formatDateTime(s.studentProfile.workflowUpdatedAt)}
                </Typography>
              ),
            },
            {
              field: 'schedule',
              headerName: '',
              align: 'right',
              render: (s) => (
                <Button
                  size="small"
                  variant={
                    s.studentProfile.workflowStatus === ADVISING_WORKFLOW_STATUSES.PROCESSED
                      ? 'outlined'
                      : 'contained'
                  }
                  component={RouterLink}
                  to={`/advising-schedules/${s._id}`}
                  // the row itself opens the student's details
                  onClick={(event) => event.stopPropagation()}
                  onKeyDown={(event) => event.stopPropagation()}
                >
                  {scheduleActionLabel(s.studentProfile.workflowStatus)}
                </Button>
              ),
            },
          ]}
        />
      </Panel>
    </PageLayout>
  );
}
