import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { AnimatedNumber } from '../../../motion';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { ADVISING_REASONS, ADVISING_WORKFLOW_STATUSES, MAJORS } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, tones } from '../../../theme/tokens';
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
  { status: S.NOT_STARTED, label: 'Build a schedule', color: 'rgba(118,118,128,.45)' },
  { status: S.DRAFT, label: 'Finish a draft', color: tones.blue.solid },
  { status: S.REOPENED, label: 'Fix a reopened one', color: tones.red.solid },
  { status: S.CHANGE_REQUEST_PENDING, label: 'Answer a slot change', color: tones.orange.solid },
  { status: S.READY_TO_PROCESS, label: 'Process', color: tones.green.solid },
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
// The list on the left (Mine / All tabs are the advisor filter); on the right one light summary
// counts what waits on the logged-in advisor (each line a shortcut) and the advising deadline.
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
          <FilterBar
            sx={{ mx: 2.25, mt: 1.5, mb: 0 }}
            values={filters}
            onChange={updateQuery}
            searchPlaceholder="Search by student ID, name or GUC email"
            filters={filterDefinitions}
          />
          <PanelBar>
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
                // the status first, then what it waits on and when it last moved
                field: 'workflowStatus',
                headerName: 'Schedule',
                wrap: true,
                render: (s) => (
                  <Box sx={{ display: 'grid', gap: 0.5, justifyItems: 'start' }}>
                    <StatusChip status={s.studentProfile.workflowStatus} size="small" />
                    <Typography
                      sx={{ fontSize: 12.5, color: 'text.secondary', lineHeight: 1.35 }}
                      title={`Updated ${formatDateTime(s.studentProfile.workflowUpdatedAt)}`}
                    >
                      {s.studentProfile.blockingStep
                        ? `Waiting on ${s.studentProfile.blockingStep}`
                        : s.studentProfile.workflowStatus === S.PROCESSED
                          ? 'Nothing waiting'
                          : 'No blocking step'}
                      {' · '}
                      <Box component="span" sx={{ fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                        {formatDate(s.studentProfile.workflowUpdatedAt)}
                      </Box>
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
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              minWidth: 0,
              alignSelf: 'start',
            }}
          >
            <Panel aria-label="Waiting on you" sx={{ p: '18px 20px' }}>
              {mine.error ? (
                <>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    We couldn’t count your students.
                  </Typography>
                  <Button size="small" variant="outlined" onClick={mine.reload} sx={{ mt: 1.5 }}>
                    Try again
                  </Button>
                </>
              ) : (
                <>
                  <Typography component="h2" sx={{ fontSize: 13, color: 'text.secondary' }}>
                    Waiting on you
                  </Typography>
                  <Box
                    sx={{
                      fontFamily: displayFamily,
                      fontWeight: 600,
                      fontSize: 34,
                      letterSpacing: '-0.03em',
                      lineHeight: 1.15,
                    }}
                  >
                    {mine.loading && !mine.data ? '—' : <AnimatedNumber value={waiting} />}
                    {mine.data && (
                      <Box
                        component="span"
                        sx={{
                          fontFamily: 'inherit',
                          fontSize: 15,
                          fontWeight: 500,
                          letterSpacing: 0,
                          color: 'text.secondary',
                          ml: 0.75,
                        }}
                      >
                        of {myTotal} student{myTotal === 1 ? '' : 's'}
                      </Box>
                    )}
                  </Box>
                  {waiting > 0 && (
                    <Box aria-hidden sx={{ display: 'flex', gap: '3px', height: 8, mt: 1.25 }}>
                      {MY_STEPS.filter((step) => counts[step.status]).map((step) => (
                        <Box
                          key={step.status}
                          sx={{ flex: counts[step.status], borderRadius: 99, bgcolor: step.color }}
                        />
                      ))}
                    </Box>
                  )}
                  {/* each line is a shortcut: it shows those of my students in the list */}
                  <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 1.25, p: 0 }}>
                    {MY_STEPS.map((step) => {
                      const count = counts[step.status] ?? 0;
                      const active = tabValue === 'mine' && filters.scheduleStatus === step.status;
                      return (
                        <Box component="li" key={step.status}>
                          <ButtonBase
                            disabled={!count}
                            aria-pressed={active}
                            aria-label={`${step.label}: ${count}. Show these students`}
                            onClick={() => showMine(active ? '' : step.status)}
                            sx={{
                              width: '100%',
                              justifyContent: 'space-between',
                              gap: 1.5,
                              px: 1,
                              py: 1,
                              mx: -1,
                              borderRadius: '10px',
                              font: 'inherit',
                              fontSize: 14,
                              textAlign: 'left',
                              color: count ? 'text.primary' : 'text.disabled',
                              bgcolor: active ? 'rgba(10,132,255,.08)' : 'transparent',
                              boxShadow: active ? 'inset 0 0 0 1px rgba(10,132,255,.35)' : 'none',
                              '&:hover': { bgcolor: active ? 'rgba(10,132,255,.1)' : 'grey.50' },
                              '&.Mui-focusVisible': {
                                outline: '2px solid',
                                outlineColor: 'accent.500',
                                outlineOffset: -2,
                              },
                            }}
                          >
                            <Box
                              component="span"
                              sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
                            >
                              <Box
                                component="span"
                                aria-hidden
                                sx={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  flexShrink: 0,
                                  bgcolor: step.color,
                                }}
                              />
                              {step.label}
                            </Box>
                            <Box component="b" sx={{ fontWeight: 600 }}>
                              {count}
                            </Box>
                          </ButtonBase>
                        </Box>
                      );
                    })}
                  </Box>
                </>
              )}

              {deadline && (
                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: rowRule }}>
                  <Typography component="h2" sx={{ fontSize: 13, color: 'text.secondary' }}>
                    Advising deadline
                  </Typography>
                  <Typography sx={{ fontSize: 20, fontWeight: 600, letterSpacing: '-0.02em' }}>
                    {daysLeft === 0 ? 'Today' : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                    Closes {formatDateTime(deadline)}. After that, advising schedules can no longer
                    be changed.
                  </Typography>
                </Box>
              )}
            </Panel>
          </Box>
        )}
      </Box>
    </PageLayout>
  );
}
