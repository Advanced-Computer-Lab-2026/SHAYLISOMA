import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import {
  BarSlot,
  InkNumber,
  InkPanel,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { ADVISING_REASONS, ADVISING_WORKFLOW_STATUSES, MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, palette } from '../../../theme/tokens';
import { formatDate, formatDateTime } from '../../../utils/format';
import { welcomeApi } from '../../welcome/api';
import { advisorStudentsApi } from '../api';
import { EMPTY_FILTERS, PENDING_REQUEST_OPTIONS } from '../filters';

// `scope=all` is the All advisors tab; without it (and without an advisor) the list is Mine
const FILTER_KEYS = [...Object.keys(EMPTY_FILTERS), 'scope'];
const DAY = 24 * 60 * 60 * 1000;
const S = ADVISING_WORKFLOW_STATUSES;

// REQ-58: building the schedule is the advisor's main job, so every row leads straight to it
const scheduleActionLabel = (status) =>
  ({
    [S.NOT_STARTED]: 'Build schedule',
    [S.DRAFT]: 'Continue',
    [S.REOPENED]: 'Fix',
    [S.READY_TO_PROCESS]: 'Process',
  })[status] ?? 'Open';

// The schedule statuses whose next step is the advisor's, in the order the work happens
const MY_STEPS = [
  { status: S.NOT_STARTED, label: 'Build a schedule', color: 'rgba(255,255,255,.3)' },
  { status: S.DRAFT, label: 'Finish a draft', color: palette.ember[500] },
  { status: S.REOPENED, label: 'Fix a reopened one', color: palette.accent[600] },
  { status: S.CHANGE_REQUEST_PENDING, label: 'Answer a slot change', color: palette.accent[200] },
  { status: S.READY_TO_PROCESS, label: 'Process', color: '#30D158' },
];

// Every student assigned to one advisor (the list API pages at 100), counted by schedule status
async function countByStatus(advisorId) {
  if (!advisorId) return { data: null };
  const counts = {};
  let total = 0;
  let seen = 0;
  for (let page = 1; page <= 20; page += 1) {
    const result = await advisorStudentsApi.list({ advisor: advisorId, limit: 100, page });
    const rows = result?.data ?? [];
    total = result?.meta?.total ?? rows.length;
    seen += rows.length;
    for (const row of rows) {
      const status = row.studentProfile?.workflowStatus;
      counts[status] = (counts[status] ?? 0) + 1;
    }
    if (!rows.length || seen >= total) break;
  }
  return { data: { counts, total } };
}

// REQ-50: every advising student, including those assigned to other advisors.
// REQ-51: search by student ID, name or GUC email. REQ-52: combinable filters.
// REQ-53: click a row to open the student's details.
// Search, filters and page live in the URL, so coming back from a student keeps the results.
// The list on the left (Mine / All tabs are the advisor filter); on the right the black card
// counts what waits on the logged-in advisor, each line a shortcut to those students.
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
  // The logged-in advisor comes first and reads "My assigned students".
  const advisorList = advisors.data ?? [];
  const me = advisorList.find((a) => a.isMe);
  // Mine by default (the board's first tab), once we know who "me" is
  // REQ-51: a search always covers every advising student, so a student assigned to another
  // advisor is found from either tab
  const searching = Boolean(filters.search);
  const listAdvisor =
    filters.advisor || (filters.scope === 'all' || searching ? '' : (me?._id ?? ''));
  const waitingForMe = advisors.loading && !advisors.data;
  const { data, meta, loading, error, reload } = useFetch(() => {
    if (waitingForMe) return new Promise(() => {}); // stays loading until the advisors arrive
    const { scope: _scope, ...query } = filters;
    return advisorStudentsApi.list({ ...query, advisor: listAdvisor, page });
  }, [
    waitingForMe,
    listAdvisor,
    page,
    filters.search,
    filters.advisor,
    filters.major,
    filters.advisingReason,
    filters.scheduleStatus,
    filters.pendingRequestType,
  ]);

  const mine = useFetch(() => countByStatus(me?._id), [me?._id]);
  // How many advising students there are in all (for the All advisors tab)
  const everyone = useFetch(() => advisorStudentsApi.list({ limit: 1 }), []);
  // The current term's advising deadline, and the whole days left until it
  const keyDates = useFetch(
    () =>
      welcomeApi.keyDates().then((result) => {
        const at = result?.data?.advisingDeadline;
        const daysLeft = at
          ? Math.max(0, Math.ceil((new Date(at).getTime() - Date.now()) / DAY))
          : null;
        return { data: at ? { deadline: at, daysLeft } : null };
      }),
    [],
  );
  const deadline = keyDates.data?.deadline;
  const daysLeft = keyDates.data?.daysLeft;
  const tabValue = me && listAdvisor === me._id ? 'mine' : listAdvisor ? 'other' : 'all';
  const showAdvisor = tabValue !== 'mine';
  const advisorOptions = [
    ...advisorList.filter((a) => a.isMe),
    ...advisorList.filter((a) => !a.isMe),
  ].map((a) => ({ value: a._id, label: a.isMe ? 'My assigned students' : a.fullName }));

  const filterDefinitions = [
    { name: 'advisor', label: 'Advisor', options: advisorOptions, minWidth: 110 },
    { name: 'major', label: 'Major', options: optionsFor(MAJORS), minWidth: 110 },
    {
      name: 'advisingReason',
      label: 'Why advising',
      options: optionsFor(ADVISING_REASONS),
      minWidth: 140,
    },
    {
      name: 'scheduleStatus',
      label: 'Schedule status',
      options: optionsFor(ADVISING_WORKFLOW_STATUSES),
      minWidth: 150,
    },
    {
      name: 'pendingRequestType',
      label: 'Pending request',
      options: PENDING_REQUEST_OPTIONS,
      minWidth: 150,
    },
  ];

  const counts = mine.data?.counts ?? {};
  const myTotal = mine.data?.total ?? 0;
  const waiting = MY_STEPS.reduce((sum, step) => sum + (counts[step.status] ?? 0), 0);
  const showMine = (status) => updateQuery({ ...EMPTY_FILTERS, scheduleStatus: status }, 1);

  return (
    <PageLayout
      title="Advising students"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Advising students' }]}
      showSearch={false}
      actions={
        <BarSlot sx={{ width: { xs: '100%', md: 400 } }}>
          <FilterBar
            values={filters}
            onChange={(next) => updateQuery(next, 1)}
            searchPlaceholder="Search by student ID, name or GUC email"
          />
        </BarSlot>
      }
    >
      {advisors.error && (
        <Panel sx={{ mb: 2 }}>
          <ErrorState
            title="We couldn't load the advisor list"
            error={advisors.error}
            onRetry={advisors.reload}
          />
        </Panel>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: me ? 'minmax(0, 1fr) 300px' : '1fr' },
        }}
      >
        <Panel flush aria-label="Advising students">
          <PanelBar
            end={
              <BarSlot>
                <FilterBar
                  showSearch={false}
                  // its "Clear" belongs to these four filters; the search has its own
                  values={{ ...filters, search: '' }}
                  onChange={(next) =>
                    updateQuery({ ...next, search: filters.search, scope: filters.scope }, 1)
                  }
                  filters={filterDefinitions}
                />
              </BarSlot>
            }
          >
            <PillTabs
              label="Whose students"
              value={tabValue}
              onChange={(tab) => {
                if (tab === 'other') return; // already showing that advisor's students
                updateQuery({ ...filters, advisor: '', scope: tab === 'all' ? 'all' : '' }, 1);
              }}
              items={[
                ...(me ? [{ value: 'mine', label: 'Mine', count: mine.data?.total }] : []),
                { value: 'all', label: 'All advisors', count: everyone.meta?.total },
                ...(filters.advisor && filters.advisor !== me?._id
                  ? [
                      {
                        value: 'other',
                        label:
                          advisorList.find((a) => a._id === filters.advisor)?.fullName ?? 'Advisor',
                      },
                    ]
                  : []),
              ].map((tab) => ({ ...tab, count: tabValue === tab.value ? meta?.total : tab.count }))}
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
                  <NameCode
                    name={student.fullName}
                    code={[
                      student.studentProfile.studentId,
                      student.studentProfile.major,
                      student.studentProfile.currentSemester
                        ? `sem ${student.studentProfile.currentSemester}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  />
                ),
              },
              {
                field: 'advisingReason',
                // On "Mine" every row has the same advisor; otherwise the advisor's name sits
                // under the reason, which keeps the row's action inside the card
                headerName: showAdvisor ? 'Why advising · Advisor' : 'Why advising',
                wrap: true,
                render: (s) => (
                  <Box>
                    {s.studentProfile.advisingReason
                      ? labelFor(s.studentProfile.advisingReason)
                      : '—'}
                    {showAdvisor && (
                      <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                        {s.studentProfile.assignedAdvisor?.fullName ?? 'Unassigned'}
                      </Typography>
                    )}
                  </Box>
                ),
              },
              {
                field: 'workflowStatus',
                headerName: 'Schedule',
                render: (s) => <StatusChip status={s.studentProfile.workflowStatus} size="small" />,
              },
              {
                // What the schedule waits on (the next step reads at a glance)
                field: 'blockingStep',
                headerName: 'Waiting on',
                wrap: true,
                render: (s) => (
                  <Box>
                    {s.studentProfile.blockingStep ?? (
                      <Box component="span" sx={{ color: 'text.secondary' }}>
                        {s.studentProfile.workflowStatus === S.PROCESSED ? 'Nothing' : '—'}
                      </Box>
                    )}
                    <Typography
                      variant="mono"
                      title={`Updated ${formatDateTime(s.studentProfile.workflowUpdatedAt)}`}
                      sx={{
                        display: 'block',
                        color: 'text.secondary',
                        fontSize: 12,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {formatDate(s.studentProfile.workflowUpdatedAt)}
                    </Typography>
                  </Box>
                ),
              },
              {
                field: 'schedule',
                headerName: '',
                align: 'right',
                render: (s) => (
                  <Button
                    size="small"
                    // filled when the next step is the advisor's, outlined otherwise
                    variant={
                      MY_STEPS.some((step) => step.status === s.studentProfile.workflowStatus)
                        ? 'contained'
                        : 'outlined'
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

        {me && (
          <Box
            component="aside"
            sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}
          >
            <InkPanel
              aria-label="Waiting on you"
              sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}
            >
              {mine.error ? (
                <>
                  <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                    We couldn’t count your students.
                  </Typography>
                  <Box>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      onClick={mine.reload}
                      sx={{ mt: 1.5 }}
                    >
                      Try again
                    </Button>
                  </Box>
                </>
              ) : (
                <>
                  <InkNumber
                    label="Waiting on you"
                    value={mine.loading && !mine.data ? '—' : waiting}
                    suffix={mine.data ? `of ${myTotal} student${myTotal === 1 ? '' : 's'}` : null}
                  />
                  {waiting > 0 && (
                    <Box
                      aria-hidden
                      sx={{ display: 'flex', gap: '3px', height: 10, mt: 1.5, mb: 0.75 }}
                    >
                      {MY_STEPS.filter((step) => counts[step.status]).map((step) => (
                        <Box
                          key={step.status}
                          sx={{ flex: counts[step.status], borderRadius: 99, bgcolor: step.color }}
                        />
                      ))}
                    </Box>
                  )}
                  <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                    {MY_STEPS.map((step) => {
                      const count = counts[step.status] ?? 0;
                      const active = tabValue === 'mine' && filters.scheduleStatus === step.status;
                      return (
                        <ButtonBase
                          key={step.status}
                          disabled={!count}
                          aria-pressed={active}
                          aria-label={`${step.label}: ${count}. Show these students`}
                          onClick={() => showMine(active ? '' : step.status)}
                          sx={{
                            flex: '1 1 44px',
                            justifyContent: 'space-between',
                            gap: 2,
                            font: 'inherit',
                            fontSize: 14,
                            textAlign: 'left',
                            borderTop: '1px solid rgba(255,255,255,.1)',
                            color: count ? '#FFFFFF' : 'rgba(255,255,255,.45)',
                            transition: 'color 150ms',
                            '&:hover span': { color: palette.ember[500] },
                            '&.Mui-focusVisible': {
                              outline: `2px solid ${palette.ember[500]}`,
                              outlineOffset: -2,
                            },
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              color: active ? palette.ember[500] : 'inherit',
                            }}
                          >
                            {step.label}
                          </Box>
                          <Box component="b" sx={{ fontWeight: 600 }}>
                            {count}
                          </Box>
                        </ButtonBase>
                      );
                    })}
                  </Box>
                </>
              )}
            </InkPanel>

            {deadline && (
              <Panel aria-label="Closest deadline" sx={{ p: '18px 20px' }}>
                <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                  Closest deadline
                </Typography>
                <Typography
                  sx={{
                    fontFamily: displayFamily,
                    fontWeight: 600,
                    fontSize: 26,
                    letterSpacing: '-0.03em',
                    mt: 1,
                  }}
                >
                  {daysLeft === 0 ? 'Today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                  Advising closes {formatDateTime(deadline)}. After that, advising schedules can no
                  longer be changed.
                </Typography>
              </Panel>
            )}
          </Box>
        )}
      </Box>
    </PageLayout>
  );
}
