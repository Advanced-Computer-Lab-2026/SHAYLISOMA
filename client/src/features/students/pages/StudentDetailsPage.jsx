import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { SCHEDULE_SOURCES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';
import AdvisingRecordLinks from '../components/AdvisingRecordLinks';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import AssignScheduleAction from '../../schedules/components/AssignScheduleAction';
import { schedulesApi } from '../../schedules/api';
import ScheduleActivityHistory from '../../scheduleHistory/components/ScheduleActivityHistory';
import AdvisingSummaryCard from '../../schedules/components/advising/AdvisingSummaryCard';

// REQ-30: the student's schedule for the current term, e.g. "CS 5 · Group 2"
function scheduleGroupLabel({ data, loading, error }) {
  if (loading) return 'Loading…';
  if (error) return "Couldn't load the schedule";
  const schedule = data?.schedule;
  if (!schedule) return 'No schedule';
  const group = schedule.template;
  if (group) {
    return `${labelFor(group.major)} ${group.semester} · Group ${group.groupNumber}`;
  }
  return schedule.source === SCHEDULE_SOURCES.ADVISING ? 'Advising schedule (no group)' : '—';
}

// REQ-9, REQ-10
export default function StudentDetailsPage() {
  const { id } = useParams();
  const { data: student, loading, error, reload } = useFetch(() => studentsApi.getById(id), [id]);
  const schedule = useFetch(() => schedulesApi.get(id), [id]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const reloadAll = () => {
    reload();
    schedule.reload();
  };

  return (
    <PageLayout
      title="Student details"
      actions={
        !loading &&
        !error && (
          // A fragment: the header's wrapping row lays the buttons out, so they wrap on phones
          <>
            <AccountStatusAction account={student} onUpdated={reload} />
            <AssignAdvisorAction student={student} onUpdated={reload} />
            <AssignScheduleAction student={student} onUpdated={reloadAll} />
            <AdvisingRecordLinks student={student} />
          </>
        )
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Students', to: '/students' },
        { label: 'Student details' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error?.status === 404 || error?.status === 400 ? (
        // 400 = the id in the link isn't a valid id at all: for the user that's "not found" too
        <EmptyState
          title="Student not found"
          description="This student record may have been removed or the link may be invalid."
          action={
            <Button variant="contained" component={RouterLink} to="/students">
              Return to Students
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <DetailsCard
            title="Student information"
            columns={2}
            items={[
              { label: 'Full name', value: student?.fullName },
              { label: 'GUC email', value: student?.email },
              { label: 'Student ID', value: profile?.studentId },
              { label: 'Student type', value: labelFor(profile?.studentType) },
              { label: 'Major', value: labelFor(profile?.major) },
              { label: 'Current semester', value: profile?.currentSemester },
              {
                label: 'Assigned Advisor',
                value: advisor
                  ? `${advisor.fullName}${advisor.email ? ` · ${advisor.email}` : ''}`
                  : '—',
              },
              {
                label: 'Schedule group',
                value: (
                  <Typography
                    component="span"
                    sx={{
                      font: 'inherit',
                      color: schedule.data?.schedule ? 'inherit' : 'text.secondary',
                    }}
                  >
                    {scheduleGroupLabel(schedule)}
                  </Typography>
                ),
              },
              {
                label: 'Academic standing',
                value: <StatusChip status={profile?.academicStanding} />,
              },
              {
                label: 'Account status',
                value: <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} />,
              },
            ]}
          />
          <DetailsCard
            title="Scheduling workflow (read only)"
            columns={2}
            items={[
              { label: 'Workflow status', value: <StatusChip status={profile?.workflowStatus} /> },
              { label: 'Blocking step', value: labelFor(profile?.blockingStep) },
              { label: 'Last workflow update', value: formatDateTime(profile?.workflowUpdatedAt) },
            ]}
          />
          {/* REQ-59: Coordinators and Administrators see the advising summary too */}
          {profile?.studentType === STUDENT_TYPES.ADVISING && (
            <AdvisingSummaryCard studentId={id} />
          )}
          {/* REQ-123 */}
          {profile?.studentType === STUDENT_TYPES.ADVISING && (
            <ScheduleActivityHistory studentId={id} />
          )}
          {profile?.advisorHistory?.length > 0 && (
            // REQ-14: reassignment keeps the history; newest assignment first
            <DetailsCard
              title="Advisor history"
              columns={1}
              items={[...profile.advisorHistory].reverse().map((entry) => ({
                label: entry.advisor?.fullName ?? 'Removed account',
                value: `${entry.from ? formatDateTime(entry.from) : 'Before records'} → ${
                  entry.to ? formatDateTime(entry.to) : 'now'
                }`,
              }))}
            />
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
