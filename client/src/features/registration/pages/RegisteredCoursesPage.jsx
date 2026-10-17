import SchoolRounded from '@mui/icons-material/SchoolRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatCard from '../../../components/common/StatCard';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import ScheduleNotReady from '../../schedules/components/ScheduleNotReady';
import { isScheduleNotReady } from '../../schedules/scheduleErrors';
import StackedRows from '../../schedules/components/StackedRows';
import { registrationApi } from '../api';

function DetailsButton({ course }) {
  return (
    <Button
      component={RouterLink}
      to={`/registered-courses/${course._id}`}
      variant="outlined"
      size="small"
      aria-label={`View details for ${course.code}`}
    >
      View details
    </Button>
  );
}

// The course name leads; the code sits under it, smaller
const columns = [
  {
    field: 'name',
    headerName: 'Course',
    render: (course) => (
      <>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {course.name || 'Name unavailable'}
        </Typography>
        <Typography variant="mono" component="p" sx={{ color: 'text.secondary' }}>
          {course.code}
        </Typography>
      </>
    ),
  },
  { field: 'creditHours', headerName: 'Credit hours', align: 'right', numeric: true },
  {
    field: 'details',
    headerName: 'Assigned slots',
    align: 'right',
    render: (course) => <DetailsButton course={course} />,
  }, // REQ-33
];

// REQ-32
export default function RegisteredCoursesPage() {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { data, loading, error, reload } = useFetch(() => registrationApi.mine());
  const emptyDescription = !data?.term
    ? 'No current academic term is configured. Contact your Coordinator.'
    : !data.hasSchedule
      ? 'You do not have a schedule for the current term yet. Contact your Coordinator or Advisor.'
      : 'Your current schedule has no registered courses.';
  return (
    <PageLayout
      title="Registered courses"
      subtitle="Courses in your current student-visible schedule."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Registered courses' }]}
    >
      {loading ? (
        <LoadingState variant="table" columns={3} />
      ) : isScheduleNotReady(error) ? (
        <ScheduleNotReady />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <FadeIn variant="drop">
            <Box sx={{ maxWidth: { sm: 360 } }}>
              <StatCard
                icon={SchoolRounded}
                label="Total registered credit hours"
                value={data?.totalCreditHours ?? 0}
                sub={`${data?.courses?.length ?? 0} registered courses`}
                tone="live"
              />
            </Box>
          </FadeIn>
          {phone && data?.courses.length ? (
            // Phones: one stacked row per course so no column hides off-screen.
            <StackedRows
              label="Registered courses"
              rows={data.courses}
              renderRow={(course) => (
                <>
                  <Typography variant="body1">{course.name || 'Name unavailable'}</Typography>
                  <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                    {course.code}
                  </Typography>
                  <Stack
                    direction="row"
                    sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {course.creditHours} credit hours
                    </Typography>
                    <DetailsButton course={course} />
                  </Stack>
                </>
              )}
            />
          ) : (
            <DataTable
              columns={columns}
              rows={data?.courses}
              emptyTitle="No registered courses"
              emptyDescription={emptyDescription}
            />
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
