import PrintRounded from '@mui/icons-material/PrintRounded';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { Link as RouterLink, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { schedulesApi } from '../api';
import WeeklySchedule from '../components/WeeklySchedule';
import SurvivabilityCard from '../components/SurvivabilityCard';
import ScheduleNotReady from '../components/ScheduleNotReady';
import ScheduleOverview from '../components/ScheduleOverview';
import CoordinatorScheduleActions from '../components/CoordinatorScheduleActions';
import { daysWithoutMeetings, weeklyMeetings } from '../scheduleCalendar';
import { glass } from '../../../theme/tokens';
import { isScheduleNotReady } from '../scheduleErrors';
import CalendarConnectionActions from '../../calendar/components/CalendarConnectionActions';
import SearchPill from '../../../components/layout/SearchPill';
import { Panel } from '../../../components/layout/surfaces';

const OBJECT_ID = /^[a-f\d]{24}$/i;

// REQ-31: load the score only after the underlying schedule is visible to this viewer.
function ScheduleSurvivability({ id, version, reloadSchedule }) {
  const { data, loading, error, reload } = useFetch(
    () => (id ? schedulesApi.studentSurvivability(id) : schedulesApi.mySurvivability()),
    [id, version],
  );
  const stale = data && data.version !== version;
  const retry = () => {
    reloadSchedule();
    reload();
  };
  return (
    <SurvivabilityCard
      result={stale ? null : data}
      loading={loading}
      error={
        error || (stale ? { message: 'The schedule changed. Reload it to see its score.' } : null)
      }
      onRetry={retry}
    />
  );
}

// REQ-31
export default function SchedulePage() {
  const { id } = useParams();
  // A mistyped or truncated link can't match a student, so don't ask the API to validate it.
  const malformedId = Boolean(id) && !OBJECT_ID.test(id);
  const { data, loading, error, reload } = useFetch(
    () => (malformedId ? { data: null } : id ? schedulesApi.get(id) : schedulesApi.mine()),
    [id],
  );
  const schedule = data?.schedule;
  const score = schedule && (
    <ScheduleSurvivability
      key={schedule._id}
      id={id}
      version={schedule.version}
      reloadSchedule={reload}
    />
  );
  const meetings = schedule ? weeklyMeetings(schedule.items) : [];
  const group = schedule?.template ? tutorialLabel(schedule.template) : undefined;
  const daysOff = [...daysWithoutMeetings(meetings).map(labelFor), 'Friday'].join(', ');
  // REQ-60
  const bachelorFacts = schedule?.bachelorProject?.season
    ? [{ label: 'Bachelor project', value: labelFor(schedule.bachelorProject.season) }]
    : [];
  const notFound = malformedId || (Boolean(id) && error?.status === 404);
  // REQ-80–82: a Coordinator viewing an Advising Student's schedule gets its next step here; the
  // timetable itself stays read-only
  const { user } = useAuth();
  const coordinatorActions =
    Boolean(id) &&
    user?.role === ROLES.COORDINATOR &&
    data?.student?.studentProfile?.studentType === STUDENT_TYPES.ADVISING;
  const actionArea = coordinatorActions && (
    <CoordinatorScheduleActions
      studentId={id}
      student={data.student}
      schedule={schedule ?? null}
      onChanged={reload}
    />
  );
  return (
    <PageLayout
      title={id ? 'Student schedule' : 'My schedule'}
      subtitle={
        id && data?.student
          ? `${data.student.fullName}'s current weekly schedule, in Cairo time.`
          : 'Your current weekly schedule, in Cairo time.'
      }
      actions={
        !id && (
          <Stack direction="row" useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <CalendarConnectionActions
              processed={
                loading || (error && !isScheduleNotReady(error))
                  ? undefined
                  : Boolean(schedule?.processedAt)
              }
              version={schedule?.version}
              scheduleId={schedule?._id}
            />
            {/* REQ-49 */}
            {schedule?.processedAt && (
              <Tooltip title="Print processed schedule">
                <IconButton
                  component={RouterLink}
                  to="/processed-schedule"
                  aria-label="Print processed schedule"
                  sx={{ ...glass.pill, width: 40, height: 40, color: 'text.primary' }}
                >
                  <PrintRounded fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            <SearchPill
              sx={{
                display: { xs: 'none', md: 'flex' },
                width: { md: 230, lg: 260 },
                minWidth: 0,
                height: 40,
              }}
            />
          </Stack>
        )
      }
      showSearch={Boolean(id)}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        ...(id ? [{ label: 'Student schedules', to: '/student-schedules' }] : []),
        { label: id ? 'Student schedule' : 'My schedule' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : notFound ? (
        <EmptyState
          icon={SearchOffRounded}
          title="Student schedule not found"
          description="This link doesn't match any student. Check the address, or pick the student from the list."
          action={
            <Button component={RouterLink} to="/student-schedules">
              Back to Student schedules
            </Button>
          }
        />
      ) : !id && isScheduleNotReady(error) ? (
        <ScheduleNotReady />
      ) : id && error?.status === 403 ? (
        // e.g. an Advisor opening a Normal Student's link: a permission, not a failure to retry
        <EmptyState
          icon={SearchOffRounded}
          title="This schedule isn't available to you"
          description={error.message}
          action={
            <Button component={RouterLink} to="/student-schedules">
              Back to Student schedules
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !schedule && actionArea ? (
        // nothing built yet: the next step is building it, not a read-only empty page
        actionArea
      ) : !schedule ? (
        <EmptyState
          title="No schedule available yet"
          description={
            id
              ? 'This student has no saved schedule for the current term.'
              : 'Your current schedule will appear after assignment, or when your advising schedule is ready for review.'
          }
          action={
            <Button component={RouterLink} to="/">
              Return home
            </Button>
          }
        />
      ) : id ? (
        <Stack spacing={2}>
          <ScheduleOverview
            status={schedule.processedAt ? 'PROCESSED' : data.student.studentProfile.workflowStatus}
            term={data.term.name}
            facts={[
              {
                label: data.student.fullName,
                value: data.student.studentProfile.studentId,
                mono: true,
              },
              ...(group ? [{ label: 'Tutorial', value: group }] : []),
              { label: 'Courses', value: schedule.items.length },
              { label: 'Weekly sessions', value: meetings.length },
              ...bachelorFacts,
              { label: 'Days off', value: daysOff, wide: true },
            ]}
          />
          {actionArea}
          {score}
          <WeeklySchedule items={schedule.items} laneHeight={92} wrapNames />
        </Stack>
      ) : (
        <Stack spacing={2}>
          {score}
          <Panel aria-label="Weekly timetable" sx={{ p: { xs: 2, sm: 3, lg: 4 } }}>
            <WeeklySchedule
              items={schedule.items}
              framed={false}
              laneHeight={84}
              wrapNames
              summary={false}
              header={
                <ScheduleOverview
                  own
                  status={
                    schedule.processedAt ? 'PROCESSED' : data.student.studentProfile.workflowStatus
                  }
                  studentType={data.student.studentProfile.studentType}
                  term={data.term.name}
                  group={group}
                  courseCount={schedule.items.length}
                  sessionCount={meetings.length}
                  daysOff={daysOff}
                  facts={bachelorFacts}
                />
              }
            />
          </Panel>
        </Stack>
      )}
    </PageLayout>
  );
}
