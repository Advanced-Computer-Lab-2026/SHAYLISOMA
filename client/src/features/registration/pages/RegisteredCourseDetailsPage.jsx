import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import LoadingState from '../../../components/common/LoadingState';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { sessionTone } from '../../../theme/tokens';
import ScheduleNotReady from '../../schedules/components/ScheduleNotReady';
import { isScheduleNotReady } from '../../schedules/scheduleErrors';
import StackedRows from '../../schedules/components/StackedRows';
import SummaryStrip from '../../schedules/components/SummaryStrip';
import { registrationApi } from '../api';

const columns = [
  {
    field: 'day',
    headerName: 'Day',
    render: (row) => (
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {labelFor(row.day)}
      </Typography>
    ),
  },
  { field: 'groupNumber', headerName: 'Group' },
  {
    field: 'startTime',
    headerName: 'Start time',
    render: (row) => <Typography variant="mono">{row.startTime}</Typography>,
  },
  {
    field: 'endTime',
    headerName: 'End time',
    render: (row) => <Typography variant="mono">{row.endTime}</Typography>,
  },
  {
    field: 'room',
    headerName: 'Room',
    render: (row) =>
      row.room ? <Typography variant="mono">{row.room}</Typography> : 'Not specified',
  },
];

// Section heading with a flat square of the session colour (lecture red, tutorial rose, lab gold)
function SessionHeading({ type }) {
  const tone = sessionTone(type);
  return (
    <Typography
      variant="h6"
      component="h2"
      sx={{
        alignSelf: 'flex-start',
        px: 1.75,
        py: 0.5,
        borderRadius: 999,
        bgcolor: tone.bg,
        color: tone.fg,
      }}
    >
      {labelFor(type)}
    </Typography>
  );
}

// REQ-33: display every meeting of the selected course's assigned slots only.
export default function RegisteredCourseDetailsPage() {
  const { id } = useParams();
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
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
      ) : isScheduleNotReady(error) ? (
        <ScheduleNotReady />
      ) : error?.status === 404 || error?.status === 400 ? (
        // A mistyped link or a course that isn't in this student's schedule: nothing to retry
        <EmptyState
          title="Course not found in your registration"
          description="Pick the course from your registered courses."
          action={
            <Button component={RouterLink} to="/registered-courses">
              Back to Registered courses
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <SummaryStrip
            lead={{ label: data.course.code, value: data.course.name || 'Name unavailable' }}
            stats={[
              {
                label: 'Sessions a week',
                value: data.slots.flatMap((slot) => slot.meetings).length,
              },
              {
                label: 'Groups',
                value:
                  data.slots
                    .map((slot) => `${labelFor(slot.type)} ${slot.groupNumber}`)
                    .join(' · ') || '—',
              },
            ]}
          />
          {['LECTURE', 'TUTORIAL', 'LAB'].map((type) => {
            const rows = data.slots
              .filter((slot) => slot.type === type)
              .flatMap((slot) =>
                slot.meetings.map((meeting, index) => ({
                  ...meeting,
                  _id: `${slot._id}-${index}`,
                  groupNumber: slot.groupNumber,
                })),
              );
            // A course without labs (or tutorials) simply has none: don't show an empty card
            const hours = data.course[`${type.toLowerCase()}Hours`];
            if (!rows.length && !hours) return null;
            return (
              <Stack key={type} spacing={1}>
                <SessionHeading type={type} />
                {phone && rows.length ? (
                  // Phones: one stacked row per meeting so the room never hides off-screen.
                  <StackedRows
                    label={`${labelFor(type)} meetings`}
                    rows={rows}
                    renderRow={(row) => (
                      <>
                        <Typography variant="body1">
                          {labelFor(row.day)} · Group {row.groupNumber}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          <Typography component="span" variant="mono">
                            {row.startTime}–{row.endTime}
                          </Typography>{' '}
                          · Room {row.room || 'not specified'}
                        </Typography>
                      </>
                    )}
                  />
                ) : (
                  <DataTable
                    columns={columns}
                    rows={rows}
                    emptyTitle={`No ${type.toLowerCase()} assigned`}
                    emptyDescription="Your current schedule has no assigned meetings of this type for this course."
                  />
                )}
              </Stack>
            );
          })}
        </Stack>
      )}
    </PageLayout>
  );
}
