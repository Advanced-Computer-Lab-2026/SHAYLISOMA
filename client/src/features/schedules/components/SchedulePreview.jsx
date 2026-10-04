import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import WeekTimetable from '../../home/components/WeekTimetable';
import { schedulesApi } from '../api';
import { weeklyMeetings, compactTimetable, currentCairoDay } from '../scheduleCalendar';

// REQ-31: the home preview uses the same authorized, persisted schedule as the full calendar.
export default function SchedulePreview() {
  const { data, loading, error, reload } = useFetch(() => schedulesApi.mine(), []);
  if (loading) return <LoadingState rows={4} />;
  if (error && error.status !== 403) return <ErrorState error={error} onRetry={reload} />;
  const { blocks, fits } = compactTimetable(
    weeklyMeetings(error ? [] : (data?.schedule?.items ?? [])),
  );
  return (
    <>
      {fits ? (
        <WeekTimetable
          blocks={blocks}
          highlightDay={currentCairoDay()}
          emptyText="Your timetable will appear after assignment or when your advising schedule is ready for review."
        />
      ) : (
        <Typography sx={{ color: 'text.secondary' }}>
          Your schedule includes meeting times outside the compact grid. Open the weekly schedule to
          see every meeting.
        </Typography>
      )}
      <Button component={RouterLink} to="/my-schedule" variant="outlined">
        Open weekly schedule
      </Button>
    </>
  );
}
