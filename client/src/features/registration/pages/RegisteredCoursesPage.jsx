import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { registrationApi } from '../api';

const columns = [
  { field: 'code', headerName: 'Course code' },
  {
    field: 'name',
    headerName: 'Course name',
    render: (course) => course.name || 'Name unavailable',
  },
  { field: 'creditHours', headerName: 'Credit hours' },
  {
    field: 'details',
    headerName: 'Assigned slots',
    render: (course) => (
      <Button
        component={RouterLink}
        to={`/registered-courses/${course._id}`}
        aria-label={`View details for ${course.code}`}
      >
        View details
      </Button>
    ),
  }, // REQ-33
];

// REQ-32
export default function RegisteredCoursesPage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.mine());
  return (
    <PageLayout
      title="Registered courses"
      subtitle="Courses in your current student-visible schedule."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Registered courses' }]}
    >
      {loading ? (
        <LoadingState variant="table" columns={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <DataTable
            columns={columns}
            rows={data?.courses}
            emptyTitle="No registered courses"
            emptyDescription={
              !data?.term
                ? 'No current academic term is configured. Contact your Coordinator.'
                : !data.hasSchedule
                  ? 'You do not have a schedule for the current term yet. Contact your Coordinator or Advisor.'
                  : 'Your current schedule has no registered courses.'
            }
          />
          <Typography variant="h6">
            Total registered credit hours: {data?.totalCreditHours ?? 0}
          </Typography>
        </Stack>
      )}
    </PageLayout>
  );
}
