import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { labelFor } from '../../../constants/labels';
import { glass, sessionTone } from '../../../theme/tokens';
import {
  weeklyMeetings,
  calendarBounds,
  daysWithoutMeetings,
  meetingsByDay,
  scheduleDays as days,
  minutesFromTime as minutes,
} from '../scheduleCalendar';

function MeetingDetails({ meeting }) {
  return (
    <>
      <Typography variant="mono">{meeting.course?.code ?? 'Course unavailable'}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>
        {meeting.course?.name}
      </Typography>
      <Typography variant="body2">
        {labelFor(meeting.type)} · Group {meeting.groupNumber}
      </Typography>
      <Typography variant="mono">
        {meeting.startTime}–{meeting.endTime}
      </Typography>
      <Typography variant="body2">{meeting.room || 'Room pending'}</Typography>
    </>
  );
}

// Phones get a day-by-day list: a six-column grid would show only about 1.5 days at a time.
function DayList({ meetings }) {
  return (
    <Box role="region" aria-label="Weekly schedule in Cairo time" sx={{ display: 'grid', gap: 2 }}>
      {meetingsByDay(meetings).map(({ day, meetings: dayMeetings }) => (
        <Box key={day} sx={{ display: 'grid', gap: 1 }}>
          <Typography variant="h6">{labelFor(day)}</Typography>
          {dayMeetings.length ? (
            dayMeetings.map((meeting) => {
              const tint = sessionTone(meeting.type);
              return (
                <Box
                  key={meeting.key}
                  sx={{ ...glass.tile, border: 'none', p: 1.5, bgcolor: tint.bg, color: tint.fg }}
                >
                  <MeetingDetails meeting={meeting} />
                </Box>
              );
            })
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Day off
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

// REQ-31: render all meetings, including several meetings in a lecture/tutorial group.
// Real start/end times drive position; the miniature homepage grid is not the data source.
export default function WeeklySchedule({ items }) {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const meetings = weeklyMeetings(items);
  const { first, last } = calendarBounds(meetings);
  const scale = 1.6;
  const daysOff = daysWithoutMeetings(meetings);
  return (
    <Card sx={{ p: 2 }}>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        Days off: {[...daysOff.map(labelFor), 'Friday'].join(', ')}
      </Typography>
      {phone ? (
        <DayList meetings={meetings} />
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Box
            role="region"
            aria-label="Weekly schedule in Cairo time"
            tabIndex={0}
            sx={{
              display: 'grid',
              gridTemplateColumns: '64px repeat(6, minmax(145px, 1fr))',
              minWidth: 940,
            }}
          >
            <Typography variant="overline">Cairo time</Typography>
            {days.map((day) => (
              <Typography key={day} variant="h6" sx={{ textAlign: 'center', pb: 2 }}>
                {labelFor(day)}
              </Typography>
            ))}
            <Box sx={{ position: 'relative', height: (last - first) * scale }}>
              {Array.from({ length: Math.floor((last - first) / 60) + 1 }, (_, index) => (
                <Typography
                  key={index}
                  variant="mono"
                  sx={{ position: 'absolute', top: index * 60 * scale, color: 'text.secondary' }}
                >{`${String(Math.floor((first + index * 60) / 60)).padStart(2, '0')}:${String(first % 60).padStart(2, '0')}`}</Typography>
              ))}
            </Box>
            {days.map((day) => (
              <Box
                key={day}
                sx={{
                  position: 'relative',
                  height: (last - first) * scale,
                  borderLeft: 1,
                  borderColor: 'divider',
                }}
              >
                {meetings
                  .filter((m) => m.day === day)
                  .map((meeting) => {
                    const tint = sessionTone(meeting.type);
                    return (
                      <Box
                        key={meeting.key}
                        sx={{
                          ...glass.tile,
                          position: 'absolute',
                          left: 4,
                          right: 4,
                          top: (minutes(meeting.startTime) - first) * scale,
                          minHeight:
                            (minutes(meeting.endTime) - minutes(meeting.startTime)) * scale - 4,
                          p: 1,
                          border: 'none',
                          borderRadius: '10px',
                          bgcolor: tint.bg,
                          color: tint.fg,
                        }}
                      >
                        <MeetingDetails meeting={meeting} />
                      </Box>
                    );
                  })}
                {daysOff.includes(day) && (
                  <Typography
                    variant="body2"
                    sx={{ p: 2, color: 'text.secondary', textAlign: 'center' }}
                  >
                    Day off
                  </Typography>
                )}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </Card>
  );
}
