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

// REQ-31
export default function SchedulePage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(
    () => (id ? schedulesApi.get(id) : schedulesApi.mine()),
    [id],
  );
  const schedule = data?.schedule;
  return (
    <PageLayout
      title={id ? 'Student schedule' : 'My schedule'}
      subtitle="Current weekly schedule, shown in Cairo time."
      actions={
        !id && (
          <Button component={RouterLink} to="/processed-schedule">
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
          <DetailsCard
            title={data.student.fullName}
            columns={2}
            items={[
              { label: 'Student ID', value: data.student.studentProfile.studentId },
              { label: 'Academic term', value: data.term.name },
              {
                label: 'Study group',
                value: schedule.template?.groupNumber ?? 'Advising schedule',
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
