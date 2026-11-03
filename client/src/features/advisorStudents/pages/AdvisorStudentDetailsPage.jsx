import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, NameCode, Panel } from '../../../components/layout/surfaces';
import { ADVISING_WORKFLOW_STATUSES as S } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, gradient, monoFamily, palette } from '../../../theme/tokens';
import { formatDate, formatDateTime, initials } from '../../../utils/format';
import { advisorStudentsApi } from '../api';
import { getStudentSchedulingPreferences } from '../../preferences/api.js';
import { preferenceValueLabel } from '../../preferences/preferenceLabels.js';
import { schedulesApi } from '../../schedules/api';
import MandatoryRemovalRequestDialog from '../../mandatoryRemoval/components/MandatoryRemovalRequestDialog.jsx';

const rowRule = '1px solid rgba(17,17,17,.06)';
const inkRule = '1px solid rgba(255,255,255,.1)';

// Where a schedule is on its way from an empty draft to processed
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

const scheduleAction = (status) =>
  status === S.NOT_STARTED
    ? { title: 'Build the schedule', button: 'Build schedule' }
    : status === S.DRAFT || status === S.REOPENED
      ? { title: 'Continue the schedule', button: 'Continue schedule' }
      : status === S.READY_TO_PROCESS
        ? { title: 'Process the schedule', button: 'Open schedule' }
        : { title: 'Open the schedule', button: 'Open schedule' };

function semestersLabel({ fromSemester, toSemester }) {
  if (fromSemester === null) return '';
  if (toSemester === null) return `semesters ${fromSemester} and above`;
  return fromSemester === toSemester
    ? `semester ${fromSemester}`
    : `semesters ${fromSemester}–${toSemester}`;
}

function CardHead({ title, end }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.75 }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
        {title}
      </Typography>
      <Box sx={{ ml: 'auto', fontSize: 13, color: 'text.secondary', textAlign: 'right' }}>
        {end}
      </Box>
    </Box>
  );
}

// A list whose rows share the card's height, and that scrolls inside when there are many
const listSx = {
  flex: 1,
  minHeight: 0,
  overflowY: 'auto',
  display: 'flex',
  flexDirection: 'column',
};
const listRowSx = {
  flex: '1 0 auto',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1.5,
  py: 1,
  borderTop: rowRule,
};
const noteSx = { fontSize: 14, color: 'text.secondary', py: 1 };

function InkLine({ label, children, mono = false }) {
  return (
    <Box
      sx={{
        flex: '1 1 40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        py: 1,
        fontSize: 14,
        borderTop: inkRule,
      }}
    >
      <Box component="span" sx={{ color: 'rgba(255,255,255,.72)', flexShrink: 0 }}>
        {label}
      </Box>
      <Box
        component="b"
        sx={{
          fontWeight: 600,
          textAlign: 'right',
          minWidth: 0,
          overflowWrap: 'anywhere',
          ...(mono ? { fontFamily: monoFamily, fontWeight: 500, fontSize: 13 } : null),
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

// REQ-53: the advising details of a student opened from the list. Read only.
// Left: who the student is (black card) and the one action, building the schedule (red card).
// Right: where the schedule is, the must-take courses, the preferences and the bachelor project.
export default function AdvisorStudentDetailsPage() {
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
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

  const allowance = summary.data?.creditHourAllowance;
  const bachelor = summary.data?.bachelorProject;
  const gpa = summary.data?.student?.gpa;
  const mandatory = options.data?.mandatoryCourses ?? [];
  const deadline = options.data?.term?.advisingDeadline;
  const status = profile?.workflowStatus;
  const stepIndex = JOURNEY.findIndex((step) => step.statuses.includes(status));
  const action = scheduleAction(status);
  const isMine = Boolean(advisor?._id) && String(advisor._id) === String(user?._id);

  const heroFacts = [
    options.data
      ? `${mandatory.length} must-take course${mandatory.length === 1 ? '' : 's'}`
      : null,
    allowance?.allowed !== null && allowance?.allowed !== undefined
      ? `${allowance.allowed} hours allowed`
      : null,
    deadline ? `advising closes ${formatDateTime(deadline)}` : null,
  ].filter(Boolean);

  return (
    <PageLayout
      title={student?.fullName ?? 'Student details'}
      breadcrumbs={[
        { label: 'Advising students', to: listPath },
        { label: student?.fullName ?? 'Student details' },
      ]}
      showSearch={false}
      actions={
        // none for an unknown student
        student && (
          <>
            <Button variant="outlined" component={RouterLink} to={`/student-transcript/${id}`}>
              View transcript
            </Button>
            <Button variant="outlined" component={RouterLink} to="/graduation-plans">
              Graduation plans
            </Button>
            {profile?.studentType === 'ADVISING' && (
              <Button variant="outlined" onClick={() => setRequestDialogOpen(true)}>
                Request mandatory-course removal
              </Button>
            )}
            {allowance?.canReceiveExtraHours && (
              <Button
                variant="outlined"
                component={RouterLink}
                to={`/extra-hours-requests/new?studentId=${encodeURIComponent(profile?.studentId ?? '')}`}
              >
                Request extra hours
              </Button>
            )}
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
        <Box
          className="page-fill"
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: '340px minmax(0, 1fr)' },
            gridTemplateRows: { lg: 'minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            <InkPanel
              aria-label="Student information"
              sx={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  aria-hidden
                  sx={{
                    width: 56,
                    height: 56,
                    flexShrink: 0,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    background: gradient.progress,
                    fontFamily: displayFamily,
                    fontWeight: 700,
                    fontSize: 20,
                  }}
                >
                  {initials(student?.fullName)}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontFamily: displayFamily,
                      fontWeight: 600,
                      fontSize: 22,
                      letterSpacing: '-0.03em',
                      lineHeight: 1.2,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {student?.fullName}
                  </Typography>
                  <Typography
                    sx={{ fontFamily: monoFamily, fontSize: 13, color: 'rgba(255,255,255,.72)' }}
                  >
                    {[
                      profile?.studentId,
                      profile?.major ? labelFor(profile.major) : null,
                      profile?.currentSemester ? `semester ${profile.currentSemester}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.75, mb: 1.25 }}>
                {profile?.academicStanding && (
                  <StatusChip status={profile.academicStanding} size="small" />
                )}
                {gpa !== null && gpa !== undefined && (
                  <StatusChip status="INACTIVE" label={`GPA ${gpa}`} size="small" />
                )}
                <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
              </Box>
              <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
                <InkLine label="Why advising">{labelFor(profile?.advisingReason) || '—'}</InkLine>
                <InkLine label="Allowed hours">
                  {summary.loading
                    ? '…'
                    : !allowance
                      ? '—'
                      : allowance.allowed === null
                        ? 'None before semester 3'
                        : `${allowance.allowed} this term`}
                </InkLine>
                <InkLine label="Completed hours">
                  {summary.loading ? '…' : (summary.data?.student?.completedHours ?? '—')}
                </InkLine>
                <InkLine label="Advisor">
                  {advisor ? (isMine ? 'You' : advisor.fullName) : 'Unassigned'}
                </InkLine>
                {advisor?.email && !isMine && (
                  <InkLine label="Advisor email" mono>
                    {advisor.email}
                  </InkLine>
                )}
                <InkLine label="GUC email" mono>
                  {student?.email ?? '—'}
                </InkLine>
              </Box>
            </InkPanel>

            {/* REQ-58: the one action on this page */}
            <Box
              component="section"
              aria-label="Schedule"
              sx={{
                borderRadius: '24px',
                p: '20px 24px',
                color: '#FFFFFF',
                background: `linear-gradient(135deg, ${palette.accent[500]} 0%, #5B5BE6 60%, #5B2FB8 100%)`,
              }}
            >
              <Typography sx={{ fontSize: 13, opacity: 0.8 }}>
                {[S.NOT_STARTED, S.DRAFT, S.REOPENED, S.READY_TO_PROCESS].includes(status)
                  ? 'Next step is yours'
                  : profile?.blockingStep
                    ? `Waiting on: ${profile.blockingStep}`
                    : 'Schedule'}
              </Typography>
              <Typography
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 26,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.2,
                  my: 0.5,
                }}
              >
                {action.title}
              </Typography>
              {heroFacts.length > 0 && (
                <Typography sx={{ fontSize: 13, opacity: 0.85 }}>
                  {heroFacts.join(', ')}.
                </Typography>
              )}
              <Button
                fullWidth
                size="large"
                variant="contained"
                component={RouterLink}
                to={`/advising-schedules/${id}`}
                sx={{
                  mt: 1.75,
                  bgcolor: '#FFFFFF',
                  color: 'grey.900',
                  '&:hover': { bgcolor: '#FFFFFF' },
                }}
              >
                {action.button}
              </Button>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            <Panel aria-label="Advising workflow">
              <CardHead
                title="Where the schedule is"
                end={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <span>Updated {formatDateTime(profile?.workflowUpdatedAt)}</span>
                    <StatusChip status={status} size="small" />
                  </Box>
                }
              />
              <Box
                component="ol"
                sx={{ display: 'flex', gap: 0.75, listStyle: 'none', m: 0, p: 0 }}
              >
                {JOURNEY.map((step, index) => {
                  const now = index === stepIndex;
                  const done = index < stepIndex || status === S.PROCESSED;
                  return (
                    <Box
                      component="li"
                      key={step.label}
                      aria-current={now ? 'step' : undefined}
                      sx={{
                        flex: 1,
                        minWidth: 0,
                        textAlign: 'center',
                        fontSize: 12.5,
                        color: now || done ? 'text.primary' : 'text.secondary',
                        fontWeight: now ? 600 : 400,
                      }}
                    >
                      <Box
                        sx={{
                          height: 6,
                          borderRadius: 99,
                          mb: 0.75,
                          background: done
                            ? palette.ink[900]
                            : now
                              ? gradient.progress
                              : 'rgba(17,17,17,.1)',
                        }}
                      />
                      {step.label}
                    </Box>
                  );
                })}
              </Box>
            </Panel>

            <Box
              sx={{
                flex: 1,
                minHeight: 0,
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
                gridTemplateRows: { md: 'minmax(0, 1fr)' },
              }}
            >
              <Panel
                aria-label="Mandatory courses"
                // an empty list keeps the card to its content (no blank block)
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                  alignSelf: mandatory.length ? 'stretch' : 'start',
                }}
              >
                <CardHead
                  title="Must take this term"
                  end={
                    mandatory.length > 0 && (
                      <Box
                        component="span"
                        sx={{
                          px: 1.25,
                          py: 0.375,
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 600,
                          bgcolor: palette.ember[500],
                          color: palette.ink[900],
                        }}
                      >
                        {mandatory.length} course{mandatory.length === 1 ? '' : 's'}
                      </Box>
                    )
                  }
                />
                {options.loading ? (
                  <Typography sx={noteSx}>Loading courses…</Typography>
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
                    No failed or unattended courses to include. Other courses can be added right
                    away.
                  </Typography>
                ) : (
                  <>
                    <Box sx={listSx}>
                      {mandatory.map((entry) => (
                        <Box key={entry.course?._id} sx={listRowSx}>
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
                            sx={{ flexShrink: 0 }}
                          />
                        </Box>
                      ))}
                    </Box>
                    <Typography
                      sx={{ fontSize: 13, color: 'text.secondary', pt: 1, borderTop: rowRule }}
                    >
                      These go into the schedule first and use the allowed hours first.
                    </Typography>
                  </>
                )}
              </Panel>

              <Panel
                aria-label="Scheduling preferences"
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                  alignSelf: preferenceItems.length ? 'stretch' : 'start',
                }}
              >
                <CardHead
                  title="What the student asked for"
                  end={
                    schedulingPreference?.updatedAt
                      ? `Updated ${formatDate(schedulingPreference.updatedAt)}`
                      : null
                  }
                />
                {preferencesLoading ? (
                  <Typography sx={noteSx}>Loading...</Typography>
                ) : !schedulingPreference ? (
                  <Typography sx={noteSx}>
                    {preferencesError
                      ? 'Unable to load preferences'
                      : 'No preferences submitted. You can still build the schedule.'}
                  </Typography>
                ) : (
                  <>
                    {preferenceItems.length > 0 ? (
                      <Box component="ol" sx={{ ...listSx, listStyle: 'none', m: 0, p: 0 }}>
                        {preferenceItems.map((item) => (
                          <Box
                            component="li"
                            key={`${item.kind}-${item.value}-${item.priority}`}
                            sx={listRowSx}
                          >
                            <Box
                              sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}
                            >
                              <Box
                                aria-label={`Priority ${item.priority}`}
                                sx={{
                                  width: 24,
                                  height: 24,
                                  flexShrink: 0,
                                  borderRadius: '50%',
                                  display: 'grid',
                                  placeItems: 'center',
                                  bgcolor: palette.ink[900],
                                  color: '#FFFFFF',
                                  fontSize: 12,
                                  fontWeight: 600,
                                }}
                              >
                                {item.priority}
                              </Box>
                              <Box sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                {preferenceValueLabel(item)}
                              </Box>
                            </Box>
                            <Box sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}>
                              {labelFor(item.kind)}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    ) : (
                      <Typography sx={noteSx}>No preferences listed.</Typography>
                    )}
                    {schedulingPreference.note && (
                      <Typography
                        sx={{
                          fontSize: 13,
                          color: 'text.secondary',
                          pt: 1,
                          borderTop: rowRule,
                          maxHeight: 64,
                          overflowY: 'auto',
                        }}
                      >
                        Note: {schedulingPreference.note}
                      </Typography>
                    )}
                  </>
                )}
              </Panel>
            </Box>

            {/* REQ-59 */}
            <Panel aria-label="Advising summary">
              {summary.loading && !summary.data ? (
                <Typography sx={noteSx}>Loading the advising summary…</Typography>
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
                <Box
                  sx={{
                    display: 'grid',
                    columnGap: 3,
                    rowGap: 1.5,
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1.4fr)' },
                  }}
                >
                  <Box>
                    <CardHead title="Credit-hour allowance" />
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                      {allowance.allowed === null
                        ? 'No allowance before semester 3.'
                        : allowance.isOnProbation
                          ? `${allowance.allowed} credit hours. Probation: 25% fewer than the standard ${allowance.standard} for ${semestersLabel(allowance)}, rounded up. No extra hours can be added.`
                          : `${allowance.allowed} credit hours. Standard for ${semestersLabel(allowance)}. More needs approved extra hours (never above 34 in total).`}{' '}
                      GPA {gpa ?? '—'} on the GUC scale (probation is 3.70 or above).
                    </Typography>
                  </Box>
                  <Box>
                    <CardHead
                      title="Bachelor project"
                      end={
                        <StatusChip
                          status={bachelor.isEligible ? 'APPROVED' : 'REJECTED'}
                          label={bachelor.isEligible ? 'Eligible' : 'Not eligible'}
                          size="small"
                        />
                      }
                    />
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                      {bachelor.explanation} Semester 1–6 courses completed:{' '}
                      {bachelor.completedCount} of {bachelor.requiredCount}.
                    </Typography>
                    {bachelor.english?.length > 0 && (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 0.75 }}>
                        {bachelor.english.map((course) => (
                          <Box
                            key={course.code}
                            title={`${course.name}: ${course.isComplete ? 'complete' : 'not complete'}`}
                            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
                          >
                            {course.isComplete ? (
                              <CheckCircleRounded sx={{ fontSize: 16, color: 'success.main' }} />
                            ) : (
                              <RadioButtonUncheckedRounded
                                sx={{ fontSize: 16, color: 'error.main' }}
                              />
                            )}
                            <Typography variant="mono" sx={{ fontSize: 13 }}>
                              {course.code}
                            </Typography>
                            <Box
                              component="span"
                              sx={{
                                position: 'absolute',
                                width: '1px',
                                height: '1px',
                                overflow: 'hidden',
                                clipPath: 'inset(50%)',
                              }}
                            >
                              {course.isComplete ? 'complete' : 'not complete'}
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Box>
              )}
            </Panel>
          </Box>
        </Box>
      )}
    </PageLayout>
  );
}
