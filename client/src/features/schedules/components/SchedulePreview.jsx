import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { DAYS } from '../../../constants/enums';
import WeekTimetable from '../../home/components/WeekTimetable';
import { schedulesApi } from '../api';

const days = Object.values(DAYS);
const starts = ['08:15', '10:00', '11:45', '13:45', '15:45'];
const ends = ['09:45', '11:30', '13:15', '15:15', '17:15'];

// REQ-31: the home preview uses the same authorized, persisted schedule as the full calendar.
export default function SchedulePreview() {
  const { data, loading, error, reload } = useFetch(() => schedulesApi.mine(), []);
  if (loading) return <LoadingState rows={4} />;
  if (error && error.status !== 403) return <ErrorState error={error} onRetry={reload} />;
  const meetings = (error ? [] : (data?.schedule?.items ?? [])).flatMap((item) =>
    item.slots.flatMap((slot) =>
      slot.meetings.map((meeting) => ({
        code: item.course.code,
        type: slot.type,
        day: days.indexOf(meeting.day),
        slot: starts.indexOf(meeting.startTime),
        endTime: meeting.endTime,
      })),
    ),
  );
  const fitsPreview = meetings.every(
    (meeting) => meeting.day >= 0 && meeting.slot >= 0 && meeting.endTime === ends[meeting.slot],
  );
  return (
    <>
      {fitsPreview ? (
        <WeekTimetable
          blocks={meetings}
          highlightDay={days.findIndex(
            (day) =>
              day ===
              new Intl.DateTimeFormat('en-US', {
                timeZone: 'Africa/Cairo',
                weekday: 'long',
              })
                .format(new Date())
                .toUpperCase(),
          )}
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
