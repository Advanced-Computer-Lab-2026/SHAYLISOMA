import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import DataTable from '../../../components/common/DataTable';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { registrationApi } from '../api';

const columns = [
  { field: 'groupNumber', headerName: 'Group' },
  { field: 'day', headerName: 'Day', render: (row) => labelFor(row.day) },
  { field: 'startTime', headerName: 'Start time' },
  { field: 'endTime', headerName: 'End time' },
  { field: 'room', headerName: 'Room', render: (row) => row.room || 'Not specified' },
];

// REQ-33: display every meeting of the selected course's assigned slots only.
export default function RegisteredCourseDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => registrationApi.details(id), [id]);
  return (
    <PageLayout
      title="Assigned course details"
      subtitle="Your assigned lecture, tutorial and lab meetings. Times are in Cairo time."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Registered courses', to: '/registered-courses' },
        { label: 'Assigned course details' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <DetailsCard
            items={[
              { label: 'Course code', value: data.course.code },
              { label: 'Course name', value: data.course.name || 'Name unavailable' },
            ]}
          />
          {['LECTURE', 'TUTORIAL', 'LAB'].map((type) => (
            <Stack key={type} spacing={1}>
              <Typography variant="h6">{labelFor(type)}</Typography>
              <DataTable
                columns={columns}
                rows={data.slots
                  .filter((slot) => slot.type === type)
                  .flatMap((slot) =>
                    slot.meetings.map((meeting, index) => ({
                      ...meeting,
                      _id: `${slot._id}-${index}`,
                      groupNumber: slot.groupNumber,
                    })),
                  )}
                emptyTitle={`No ${type.toLowerCase()} assigned`}
                emptyDescription="Your current schedule has no assigned meetings of this type for this course."
              />
            </Stack>
          ))}
        </Stack>
      )}
    </PageLayout>
  );
}
