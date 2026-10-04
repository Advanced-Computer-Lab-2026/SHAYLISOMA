import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { DAYS } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { glass, subjectFor } from '../../../theme/tokens';

// REQ-31: render all meetings, including several meetings in a lecture/tutorial group.
// Real start/end times drive position; the miniature homepage grid is not the data source.
export default function WeeklySchedule({ items }) {
  const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const meetings = items.flatMap((item) =>
    item.slots.filter(Boolean).flatMap((slot) =>
      slot.meetings.map((meeting, index) => ({
        ...meeting,
        course: item.course,
        type: slot.type,
        groupNumber: slot.groupNumber,
        key: `${slot._id}-${index}`,
      })),
    ),
  );
  const first = Math.min(8 * 60, ...meetings.map((m) => minutes(m.startTime)));
  const last = Math.max(18 * 60, ...meetings.map((m) => minutes(m.endTime)));
  const scale = 1.6;
  const days = Object.values(DAYS);
  const daysOff = days.filter((day) => !meetings.some((m) => m.day === day));
  return (
    <Card sx={{ p: 2 }}>
      <Typography variant="body2" sx={{ mb: 2, color: 'text.secondary' }}>
        Days off: {[...daysOff.map(labelFor), 'Friday'].join(', ')}
      </Typography>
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
                  const tint = subjectFor(meeting.course?.code);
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
                        bgcolor: tint.bg,
                        color: tint.fg,
                      }}
                    >
                      <Typography variant="mono">
                        {meeting.course?.code ?? 'Course unavailable'}
                      </Typography>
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
    </Card>
  );
}
