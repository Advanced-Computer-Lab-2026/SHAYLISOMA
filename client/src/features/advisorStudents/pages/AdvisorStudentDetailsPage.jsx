import CheckRounded from '@mui/icons-material/CheckRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import { ADVISING_WORKFLOW_STATUSES as S, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily } from '../../../theme/tokens';
import { formatDate, formatDateTime, initials } from '../../../utils/format';
import { advisorStudentsApi } from '../api';
import { getStudentSchedulingPreferences } from '../../preferences/api.js';
import { preferenceValueLabel } from '../../preferences/preferenceLabels.js';
import { schedulesApi } from '../../schedules/api';
import MandatoryRemovalRequestDialog from '../../mandatoryRemoval/components/MandatoryRemovalRequestDialog.jsx';
import AdvisingFacts from '../../schedules/components/advising/AdvisingFacts';

// Where a schedule is on its way from an empty draft to processed (statuses unchanged)
const JOURNEY = [
  { label: 'Build', statuses: [S.NOT_STARTED, S.DRAFT, S.REOPENED] },
  { label: 'Student review', statuses: [S.READY_FOR_STUDENT_REVIEW, S.CHANGE_REQUEST_PENDING] },
  {
    label: 'Approval and payment',
    statuses: [S.PENDING_APPROVAL, S.AWAITING_PAYMENT_CHOICE, S.DEFERRED_TO_NEXT_INSTALLMENT],
  },
  { label: 'Process', statuses: [S.READY_TO_PROCESS] },
  { label: 'Processed', statuses: [S.PROCESSED] },
];
// The statuses where the next move is the Advisor's
const ADVISOR_TURN = [S.NOT_STARTED, S.DRAFT, S.REOPENED, S.READY_TO_PROCESS];

const scheduleAction = (status) =>
  status === S.NOT_STARTED
    ? { title: 'Build the schedule', button: 'Build schedule' }
    : status === S.DRAFT || status === S.REOPENED
      ? { title: 'Continue the schedule', button: 'Continue schedule' }
      : status === S.READY_TO_PROCESS
        ? { title: 'Process the schedule', button: 'Open schedule' }
        : { title: 'Open the schedule', button: 'Open schedule' };

const overline = { display: 'block', fontSize: 12, fontWeight: 500, color: 'text.secondary' };
const noteSx = { fontSize: 14, color: 'text.secondary', py: 1 };

function SectionHead({ title, end, id }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
      <Typography id={id} component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
        {title}
      </Typography>
      {end && (
        <Box
          sx={{
            ml: 'auto',
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
            fontSize: 13,
            color: 'text.secondary',
          }}
        >
          {end}
        </Box>
      )}
    </Box>
  );
}

// One fact of the overview: a small label above its value
function Fact({ label, children, mono = false }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="dt" sx={overline}>
        {label}
      </Box>
      <Box
        component="dd"
        sx={{
          m: 0,
          mt: 0.25,
          fontSize: mono ? 13 : 15,
          fontWeight: 600,
          overflowWrap: 'anywhere',
          ...(mono && { fontFamily: monoFamily, fontWeight: 500 }),
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

// REQ-58: the journey as labelled stages: done (check), current (ring, "Now"), upcoming (grey).
// Horizontal on wider screens, a vertical list on phones; the words carry the state, not colour.
function Journey({ stepIndex, processed }) {
  return (
    <Box
      component="ol"
      aria-label="Schedule progress"
      sx={{
        listStyle: 'none',
        m: 0,
        p: 0,
        display: 'grid',
        gap: { xs: 1, sm: 0.75 },
        gridTemplateColumns: { xs: '1fr', sm: `repeat(${JOURNEY.length}, minmax(0, 1fr))` },
      }}
    >
      {JOURNEY.map((step, index) => {
        const done = processed || index < stepIndex;
        const now = !processed && index === stepIndex;
        return (
          <Box
            component="li"
            key={step.label}
            aria-current={now ? 'step' : undefined}
            sx={{
              display: 'flex',
              flexDirection: { xs: 'row', sm: 'column' },
              alignItems: { xs: 'center', sm: 'stretch' },
              gap: { xs: 1, sm: 0.75 },
              minWidth: 0,
            }}
          >
            <Box
              aria-hidden
              sx={{
                display: { xs: 'none', sm: 'block' },
                height: 6,
                borderRadius: 99,
                bgcolor: done ? 'primary.main' : now ? 'accent.500' : 'rgba(17,17,17,.1)',
              }}
            />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
              <Box
                aria-hidden
                sx={{
                  width: 18,
                  height: 18,
                  flexShrink: 0,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  ...(done
                    ? { bgcolor: 'primary.main', color: 'common.white' }
                    : now
                      ? { boxShadow: 'inset 0 0 0 2px', color: 'accent.500' }
                      : { boxShadow: 'inset 0 0 0 1.5px rgba(17,17,17,.25)' }),
                }}
              >
                {done && <CheckRounded sx={{ fontSize: 13 }} />}
              </Box>
              <Typography
                sx={{
                  fontSize: 13,
                  lineHeight: 1.3,
                  fontWeight: now ? 600 : 500,
                  color: now || done ? 'text.primary' : 'text.secondary',
                }}
              >
                {step.label}
                <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                  {done ? ' · done' : now ? ' · now' : ''}
                </Box>
              </Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

// REQ-53: the advising details of a student opened from the list. Read only, except the actions.
// Top to bottom: who the student is → where the schedule is and the one next action → what the
// schedule must hold and what the student asked for → the REQ-59 advising summary.
export default function AdvisorStudentDetailsPage() {
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const { id } = useParams();
  const { state } = useLocation();
  const { user } = useAuth();
  // The list passes its search/filters along, so "Back" returns to the same results.
  const listPath = `/advising-students${state?.backSearch ?? ''}`;

  const {
    data: student,
    loading,
    error,
    reload,
  } = useFetch(() => advisorStudentsApi.getById(id), [id]);
  const {
    data: preferenceResult,
    loading: preferencesLoading,
    error: preferencesError,
  } = useFetch(() => getStudentSchedulingPreferences(id), [id]);
  // REQ-59: advising reason, credit-hour allowance, schedule status, bachelor-project eligibility
  const summary = useFetch(() => schedulesApi.advisingSummary(id), [id]);
  // REQ-61: the failed and unattended courses the schedule must include, and the current term
  const options = useFetch(() => schedulesApi.advisingOptions(id), [id]);

  const schedulingPreference = preferenceResult?.preference;
  const preferenceItems = (schedulingPreference?.items ?? [])
    .slice()
    .sort((a, b) => a.priority - b.priority);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const notFound = error?.status === 404 || error?.status === 400;
  const isAdvising = profile?.studentType === STUDENT_TYPES.ADVISING;

  const allowance = summary.data?.creditHourAllowance;
  const gpa = summary.data?.student?.gpa;
  const mandatory = options.data?.mandatoryCourses ?? [];
  const deadline = options.data?.term?.advisingDeadline;
  const status = profile?.workflowStatus;
  const stepIndex = JOURNEY.findIndex((step) => step.statuses.includes(status));
  const action = scheduleAction(status);
  const isMine = Boolean(advisor?._id) && String(advisor._id) === String(user?._id);
  const advisorsTurn = ADVISOR_TURN.includes(status);
  // REQ-64: a request needs a current mandatory course to name
  const canRequestRemoval = isAdvising && Boolean(options.data) && mandatory.length > 0;

  const nextFacts = [
    options.data
      ? `${mandatory.length} must-take course${mandatory.length === 1 ? '' : 's'}`
      : null,
    deadline ? `advising closes ${formatDateTime(deadline)}` : null,
  ].filter(Boolean);

  // Secondary actions: one compact menu, so the header never fills with pills (REQ-64, REQ-83)
  const menuItems = [
    { label: 'Graduation plans', to: '/graduation-plans' },
    ...(allowance?.canReceiveExtraHours
      ? [
          {
            label: 'Request extra hours',
            to: `/extra-hours-requests/new?studentId=${encodeURIComponent(profile?.studentId ?? '')}`,
          },
        ]
      : []),
    ...(isAdvising
      ? [{ label: 'Request mandatory-course removal', onClick: () => setRequestDialogOpen(true) }]
      : []),
  ];

  return (
    <PageLayout
      title={student?.fullName ?? 'Student details'}
      subtitle={
        student
          ? [
              profile?.studentId,
              profile?.major ? labelFor(profile.major) : null,
              profile?.currentSemester ? `semester ${profile.currentSemester}` : null,
              isAdvising ? 'Advising Student' : null,
            ]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Advising students', to: listPath },
        // the title already carries the name; the crumb says where you are
        { label: 'Student details' },
      ]}
      showSearch={false}
      actions={
        // none for an unknown student
        student && (
          <>
            <Button variant="outlined" component={RouterLink} to={`/student-transcript/${id}`}>
              View transcript
            </Button>
            <Button
              variant="outlined"
              endIcon={<ExpandMoreRounded />}
              aria-haspopup="menu"
              aria-expanded={menuAnchor ? 'true' : undefined}
              aria-controls={menuAnchor ? 'student-actions-menu' : undefined}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
            >
              More actions
            </Button>
            <Menu
              id="student-actions-menu"
              anchorEl={menuAnchor}
              open={Boolean(menuAnchor)}
              onClose={() => setMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              {menuItems.map((item) =>
                item.to ? (
                  <MenuItem
                    key={item.label}
                    component={RouterLink}
                    to={item.to}
                    onClick={() => setMenuAnchor(null)}
                  >
                    {item.label}
                  </MenuItem>
                ) : (
                  <MenuItem
                    key={item.label}
                    onClick={() => {
                      setMenuAnchor(null);
                      item.onClick();
                    }}
                  >
                    {item.label}
                  </MenuItem>
                ),
              )}
            </Menu>
          </>
        )
      }
    >
      {student && (
        <MandatoryRemovalRequestDialog
          open={requestDialogOpen}
          student={student}
          onClose={() => setRequestDialogOpen(false)}
        />
      )}
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : notFound ? (
        <EmptyState
          title="Student not found"
          description="This advising student may no longer exist or the link may be invalid."
          action={
            <Button variant="contained" component={RouterLink} to={listPath}>
              Return to Advising students
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          {/* 1 · who the student is: a compact light overview, facts grouped by spacing */}
          <Panel aria-label="Student overview" sx={{ p: { xs: 2, sm: '18px 22px' } }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1.5,
                pb: 1.75,
                mb: 1.75,
                borderBottom: rowRule,
              }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'rgba(10,132,255,.1)',
                  color: 'accent.700',
                  fontWeight: 600,
                  fontSize: 16,
                }}
              >
                {initials(student?.fullName)}
              </Box>
              {/* the page title is the name; the card leads with the ID instead of repeating it */}
              <Box sx={{ minWidth: 0, flex: '1 1 200px' }}>
                <Typography component="span" sx={overline}>
                  Student ID
                </Typography>
                <Typography variant="mono" sx={{ fontSize: 15, fontWeight: 600 }}>
                  {profile?.studentId ?? '—'}
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {profile?.academicStanding && (
                  <StatusChip status={profile.academicStanding} size="small" />
                )}
                <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
              </Box>
            </Box>
            <Box
              component="dl"
              sx={{
                m: 0,
                display: 'grid',
                columnGap: 3,
                rowGap: 1.75,
                gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              }}
            >
              <Fact label="GPA (GUC scale)">{gpa ?? (summary.loading ? '…' : '—')}</Fact>
              <Fact label="Completed hours">
                {summary.loading ? '…' : (summary.data?.student?.completedHours ?? '—')}
              </Fact>
              <Fact label="Allowed hours">
                {summary.loading
                  ? '…'
                  : !allowance
                    ? '—'
                    : allowance.allowed === null
                      ? 'None before semester 3'
                      : `${allowance.allowed} this term`}
              </Fact>
              <Fact label="Advisor">
                {advisor ? (isMine ? 'You' : advisor.fullName) : 'Unassigned'}
              </Fact>
              {advisor?.email && !isMine && (
                <Fact label="Advisor email" mono>
                  {advisor.email}
                </Fact>
              )}
              <Fact label="GUC email" mono>
                {student?.email ?? '—'}
              </Fact>
            </Box>
          </Panel>

          {/* 2 · where the schedule is, and the ONE next action (REQ-58) */}
          <Panel aria-labelledby="next-step-title" sx={{ p: { xs: 2, sm: '18px 22px' } }}>
            <SectionHead
              id="next-step-title"
              title="Schedule"
              end={
                <>
                  {profile?.workflowUpdatedAt && (
                    <span>Updated {formatDateTime(profile.workflowUpdatedAt)}</span>
                  )}
                  {status && <StatusChip status={status} size="small" />}
                </>
              }
            />
            <Journey stepIndex={stepIndex} processed={status === S.PROCESSED} />
            <Box
              sx={{
                mt: 2,
                pt: 1.75,
                borderTop: rowRule,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
                <Typography component="span" sx={overline}>
                  {advisorsTurn
                    ? 'Next step is yours'
                    : profile?.blockingStep
                      ? `Waiting on: ${profile.blockingStep}`
                      : 'Next step'}
                </Typography>
                <Typography sx={{ fontSize: 18, fontWeight: 600, mt: 0.25 }}>
                  {action.title}
                </Typography>
                {nextFacts.length > 0 && (
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                    {nextFacts.join(' · ')}
                  </Typography>
                )}
              </Box>
              {/* the page's one primary action; the builder enforces editing permissions */}
              <Button
                variant={advisorsTurn ? 'contained' : 'outlined'}
                component={RouterLink}
                to={`/advising-schedules/${id}`}
              >
                {action.button}
              </Button>
            </Box>
          </Panel>

          {/* 3 · what the schedule must hold, beside what the student asked for */}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
            }}
          >
            <Panel aria-labelledby="must-take-title" sx={{ p: { xs: 2, sm: '18px 22px' } }}>
              <SectionHead
                id="must-take-title"
                title="Must take this term"
                end={
                  <>
                    {mandatory.length > 0 && (
                      <StatusChip
                        status="PENDING"
                        label={`${mandatory.length} course${mandatory.length === 1 ? '' : 's'}`}
                        size="small"
                      />
                    )}
                    {/* REQ-64: the request belongs beside the courses it is about */}
                    {canRequestRemoval && (
                      <Button size="small" onClick={() => setRequestDialogOpen(true)}>
                        Request removal
                      </Button>
                    )}
                  </>
                }
              />
              {options.loading && !options.data ? (
                <LoadingState variant="details" rows={2} />
              ) : options.error ? (
                <Box>
                  <Typography role="alert" sx={noteSx}>
                    {options.error.message ?? 'We couldn’t load the must-take courses.'}
                  </Typography>
                  <Button size="small" variant="outlined" onClick={options.reload}>
                    Try again
                  </Button>
                </Box>
              ) : !mandatory.length ? (
                <Typography sx={noteSx}>
                  No failed or unattended courses to include. Other courses can be added right away.
                </Typography>
              ) : (
                <>
                  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                    {mandatory.map((entry) => (
                      <Box
                        component="li"
                        key={entry.course?._id}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          justifyContent: 'space-between',
                          gap: 1,
                          py: 1,
                          borderTop: rowRule,
                        }}
                      >
                        <NameCode
                          name={entry.course?.name}
                          code={`${entry.course?.code} · ${entry.course?.creditHours ?? '—'} hrs${
                            entry.offered ? '' : ' · no published group this term'
                          }`}
                        />
                        <StatusChip
                          status={entry.status}
                          label={`${labelFor(entry.status)} · ${labelFor(entry.period)} ${entry.academicYear}`}
                          size="small"
                        />
                      </Box>
                    ))}
                  </Box>
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', pt: 1, borderTop: rowRule }}
                  >
                    These go into the schedule first and use the allowed hours first.
                  </Typography>
                </>
              )}
            </Panel>

            <Panel aria-labelledby="preferences-title" sx={{ p: { xs: 2, sm: '18px 22px' } }}>
              <SectionHead
                id="preferences-title"
                title="What the student asked for"
                end={
                  schedulingPreference?.updatedAt
                    ? `Updated ${formatDate(schedulingPreference.updatedAt)}`
                    : null
                }
              />
              {preferencesLoading ? (
                <LoadingState variant="details" rows={2} />
              ) : !schedulingPreference ? (
                <Typography sx={noteSx} role={preferencesError ? 'alert' : undefined}>
                  {preferencesError
                    ? 'Unable to load preferences.'
                    : 'No preferences submitted. You can still build the schedule.'}
                </Typography>
              ) : (
                <>
                  {preferenceItems.length > 0 ? (
                    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                      {preferenceItems.map((item) => (
                        <Box
                          component="li"
                          key={`${item.kind}-${item.value}-${item.priority}`}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 1,
                            py: 1,
                            borderTop: rowRule,
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                            <Box
                              aria-label={`Priority ${item.priority}`}
                              sx={{
                                width: 24,
                                height: 24,
                                flexShrink: 0,
                                borderRadius: '50%',
                                display: 'grid',
                                placeItems: 'center',
                                bgcolor: 'rgba(17,17,17,.06)',
                                fontSize: 12,
                                fontWeight: 600,
                              }}
                            >
                              {item.priority}
                            </Box>
                            <Box sx={{ fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>
                              {preferenceValueLabel(item)}
                            </Box>
                          </Box>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {labelFor(item.kind)}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  ) : (
                    <Typography sx={noteSx}>No preferences listed.</Typography>
                  )}
                  {schedulingPreference.note && (
                    <Typography
                      variant="body2"
                      sx={{
                        color: 'text.secondary',
                        pt: 1,
                        borderTop: rowRule,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      Note: {schedulingPreference.note}
                    </Typography>
                  )}
                </>
              )}
            </Panel>
          </Box>

          {/* 4 · REQ-59: advising reason, allowance rules, status and bachelor-project eligibility */}
          <Panel aria-labelledby="summary-title" sx={{ p: { xs: 2, sm: '18px 22px' } }}>
            <SectionHead id="summary-title" title="Advising summary" />
            {summary.loading && !summary.data ? (
              <LoadingState variant="details" rows={2} />
            ) : summary.error ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <Typography role="alert" sx={{ ...noteSx, flex: 1 }}>
                  We couldn’t load the advising summary. {summary.error.message}
                </Typography>
                <Button size="small" variant="outlined" onClick={summary.reload}>
                  Try again
                </Button>
              </Box>
            ) : (
              summary.data && <AdvisingFacts summary={summary.data} />
            )}
          </Panel>
        </Box>
      )}
    </PageLayout>
  );
}
