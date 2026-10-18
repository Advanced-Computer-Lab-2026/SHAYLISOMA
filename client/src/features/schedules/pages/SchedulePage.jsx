import PrintRounded from '@mui/icons-material/PrintRounded';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { Link as RouterLink, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { schedulesApi } from '../api';
import WeeklySchedule from '../components/WeeklySchedule';
import ScheduleNotReady from '../components/ScheduleNotReady';
import { isScheduleNotReady } from '../scheduleErrors';

const OBJECT_ID = /^[a-f\d]{24}$/i;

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
  const notFound = malformedId || (Boolean(id) && error?.status === 404);
  return (
    <PageLayout
      title={id ? 'Student schedule' : 'My schedule'}
      subtitle={
        id && data?.student
          ? `${data.student.fullName}'s current weekly schedule, in Cairo time.`
          : 'Your current weekly schedule, in Cairo time.'
      }
      actions={
        // REQ-49: only a processed schedule can be printed.
        !id &&
        schedule?.processedAt && (
          <Button
            component={RouterLink}
            to="/processed-schedule"
            variant="outlined"
            startIcon={<PrintRounded />}
          >
            Print processed schedule
          </Button>
        )
      }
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
      ) : (
        <Stack spacing={2}>
          {/* One short summary row, then the timetable: the whole week fits one screen */}
          <DetailsCard
            columns={4}
            // two tiles a row on phones too, so the timetable starts sooner
            sx={{
              '& dl': { gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, minmax(0, 1fr))' } },
            }}
            items={[
              { label: 'Student ID', value: data.student.studentProfile.studentId },
              { label: 'Academic term', value: data.term.name },
              {
                label: 'Group and tutorial',
                value: schedule.template ? tutorialLabel(schedule.template) : 'Advising schedule',
              },
              {
                label: 'Schedule state',
                value: (
                  <StatusChip
                    status={
                      schedule.processedAt
                        ? 'PROCESSED'
                        : data.student.studentProfile.workflowStatus
                    }
                  />
                ),
              },
            ]}
          />
          <WeeklySchedule items={schedule.items} />
        </Stack>
      )}
    </PageLayout>
  );
}
