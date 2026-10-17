import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { labelFor } from '../../../constants/labels';
import { FadeIn } from '../../../motion';
import { liquid, liveGradient, monoFamily, sessionTone } from '../../../theme/tokens';
import {
  weeklyMeetings,
  calendarBounds,
  currentCairoDay,
  daysWithoutMeetings,
  meetingsByDay,
  scheduleDays as days,
  minutesFromTime as minutes,
} from '../scheduleCalendar';

const LANE_HEIGHT = 104; // one row of blocks; a day with overlapping meetings gets more lanes
const LANE_GAP = 6;
const SESSION_TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];

// Overlapping meetings on one day (a clash in an advising draft) stack into separate lanes
// instead of hiding each other.
function lanesFor(dayMeetings) {
  const laneEnds = [];
  const placed = [...dayMeetings]
    .sort((a, b) => minutes(a.startTime) - minutes(b.startTime))
    .map((meeting) => {
      let lane = laneEnds.findIndex((end) => end <= minutes(meeting.startTime));
      if (lane === -1) lane = laneEnds.push(0) - 1;
      laneEnds[lane] = minutes(meeting.endTime);
      return { meeting, lane };
    });
  return { placed, count: Math.max(1, laneEnds.length) };
}

// One meeting as a glossy bead of its session colour (the SlotBlock look): course name first,
// the code smaller under it, then type and group, then time and room.
function MeetingBlock({ meeting, sx }) {
  const tone = sessionTone(meeting.type);
  return (
    <Box
      sx={{
        position: 'relative',
        height: '100%',
        borderRadius: '14px',
        px: 1.25,
        py: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '2px',
        minWidth: 0,
        overflow: 'hidden',
        '& > span': { flexShrink: 0 },
        bgcolor: tone.bg,
        backgroundImage: liquid.gloss,
        color: tone.fg,
        border: '1px solid rgba(255,255,255,.35)',
        boxShadow: `${liquid.glossInset}, 0 8px 16px -10px rgba(20,20,30,.35)`,
        transition: 'transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 200ms',
        '&:hover': {
          transform: 'translateY(-2px)',
          boxShadow: `${liquid.glossInset}, 0 14px 22px -12px rgba(20,20,30,.45)`,
        },
        ...sx,
      }}
    >
      <Box
        component="span"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          fontSize: '0.8125rem',
          fontWeight: 600,
          lineHeight: 1.25,
          letterSpacing: '-0.01em',
        }}
      >
        {meeting.course?.name ?? meeting.course?.code ?? 'Course unavailable'}
      </Box>
      {meeting.course?.name && (
        <Box
          component="span"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.625,
            fontFamily: monoFamily,
            fontSize: '0.6875rem',
            fontWeight: 500,
            opacity: 0.85,
            whiteSpace: 'nowrap',
          }}
        >
          <Box
            component="span"
            aria-hidden
            sx={{ width: 5, height: 5, borderRadius: '50%', flexShrink: 0, bgcolor: tone.dot }}
          />
          {meeting.course?.code}
        </Box>
      )}
      <Box
        component="span"
        sx={{ fontSize: '0.6875rem', fontWeight: 500, opacity: 0.85, whiteSpace: 'nowrap' }}
      >
        {labelFor(meeting.type)} · Group {meeting.groupNumber}
      </Box>
      <Box
        component="span"
        sx={{ fontFamily: monoFamily, fontSize: '0.65rem', opacity: 0.8, whiteSpace: 'nowrap' }}
      >
        {meeting.startTime}–{meeting.endTime} · {meeting.room || 'Room pending'}
      </Box>
    </Box>
  );
}

function DayLabel({ day, today }) {
  return (
    <Box
      aria-current={today ? 'date' : undefined}
      sx={{
        ...(today && liquid.tile),
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.5,
        minHeight: 40,
        borderRadius: '14px',
      }}
    >
      {today && (
        <Box
          aria-hidden
          sx={{ width: 7, height: 7, borderRadius: '50%', background: liveGradient, flexShrink: 0 }}
        />
      )}
      <Typography
        sx={{
          fontSize: '0.9375rem',
          fontWeight: today ? 700 : 500,
          color: today ? 'accent.700' : 'text.primary',
        }}
      >
        {labelFor(day)}
      </Typography>
    </Box>
  );
}

function DayOff({ sx }) {
  return (
    <Box
      sx={{
        ...liquid.tile,
        borderRadius: '14px',
        display: 'grid',
        placeItems: 'center',
        py: 1.25,
        ...sx,
      }}
    >
      <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
        Day off
      </Typography>
    </Box>
  );
}

// Phones get a day-by-day list: a timeline across the screen would show only a few hours at a time.
function DayList({ meetings, today }) {
  return (
    <Box role="region" aria-label="Weekly schedule in Cairo time" sx={{ display: 'grid', gap: 2 }}>
      {meetingsByDay(meetings).map(({ day, meetings: dayMeetings }, dayIndex) => (
        <Box key={day} sx={{ display: 'grid', gap: 1 }}>
          <DayLabel day={day} today={dayIndex === today} />
          {dayMeetings.length ? (
            dayMeetings.map((meeting, index) => (
              <FadeIn key={meeting.key} variant="pop" delay={Math.min(0.05 + index * 0.04, 0.3)}>
                <MeetingBlock meeting={meeting} sx={{ minHeight: 84, px: 1.75 }} />
              </FadeIn>
            ))
          ) : (
            <DayOff />
          )}
        </Box>
      ))}
    </Box>
  );
}

// REQ-31: render all meetings, including several meetings in a lecture/tutorial group.
// Days run down the left and Cairo time across the top; real start/end times place each block
// (the miniature homepage grid is not the data source).
// `framed={false}` drops the glass card, for a timetable that already sits inside one.
export default function WeeklySchedule({ items, framed = true }) {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const meetings = weeklyMeetings(items);
  const { first, last } = calendarBounds(meetings);
  const span = last - first;
  const at = (time) => `${((minutes(time) - first) / span) * 100}%`;
  const width = (start, end) => `${((minutes(end) - minutes(start)) / span) * 100}%`;
  const hours = Array.from({ length: Math.floor(span / 60) + 1 }, (_, index) => first + index * 60);
  const daysOff = daysWithoutMeetings(meetings);
  const today = currentCairoDay();
  let blockIndex = 0;
  return (
    <Box component={framed ? Card : 'div'} sx={framed ? { p: { xs: 2, md: 3 } } : undefined}>
      <Stack
        direction="row"
        useFlexGap
        sx={{
          mb: 2.5,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography sx={{ fontSize: '0.9375rem', color: 'text.secondary' }}>
          Days off:{' '}
          <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
            {[...daysOff.map(labelFor), 'Friday'].join(', ')}
          </Box>
        </Typography>
        {/* Session colours: the same in every timetable */}
        <Stack direction="row" spacing={1.75} aria-hidden>
          {SESSION_TYPES.map((type) => (
            <Stack key={type} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: '4px',
                  bgcolor: sessionTone(type).bg,
                  backgroundImage: liquid.gloss,
                  boxShadow: liquid.glossInset,
                }}
              />
              <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                {labelFor(type)}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Stack>
      {phone ? (
        <DayList meetings={meetings} today={today} />
      ) : (
        <Box sx={{ overflowX: 'auto', mx: -1, px: 1, pb: 0.5 }}>
          <Box
            role="region"
            aria-label="Weekly schedule in Cairo time"
            tabIndex={0}
            sx={{
              display: 'grid',
              gridTemplateColumns: '120px minmax(0, 1fr)',
              columnGap: 1.5,
              rowGap: 1,
              minWidth: 1040,
              pr: 2.5, // room for the last hour label
              borderRadius: '14px',
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            <Typography
              variant="overline"
              sx={{ alignSelf: 'end', color: 'text.secondary', lineHeight: 1.6 }}
            >
              Cairo time
            </Typography>
            {/* Time runs left → right: one tick per hour from the first meeting's hour */}
            <Box sx={{ position: 'relative', height: 28 }}>
              {hours.map((minute) => (
                <Typography
                  key={minute}
                  variant="mono"
                  sx={{
                    position: 'absolute',
                    bottom: 4,
                    left: `${((minute - first) / span) * 100}%`,
                    transform: 'translateX(-50%)',
                    fontSize: '0.75rem',
                    color: 'text.secondary',
                    whiteSpace: 'nowrap',
                  }}
                >{`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(first % 60).padStart(2, '0')}`}</Typography>
              ))}
            </Box>
            {days.map((day, dayIndex) => {
              const { placed, count } = lanesFor(meetings.filter((m) => m.day === day));
              const off = daysOff.includes(day);
              return [
                <DayLabel key={`${day}-label`} day={day} today={dayIndex === today} />,
                <Box
                  key={day}
                  sx={{
                    position: 'relative',
                    height: count * LANE_HEIGHT + (count - 1) * LANE_GAP,
                    borderRadius: '14px',
                  }}
                >
                  {off ? (
                    <DayOff sx={{ position: 'absolute', inset: 0, py: 0 }} />
                  ) : (
                    <>
                      {/* An empty glass well with faint hour lines behind the blocks */}
                      <Box
                        aria-hidden
                        sx={{
                          ...liquid.groove,
                          position: 'absolute',
                          inset: 0,
                          borderRadius: '14px',
                          opacity: 0.55,
                        }}
                      />
                      {hours.slice(1, -1).map((minute) => (
                        <Box
                          key={minute}
                          aria-hidden
                          sx={{
                            position: 'absolute',
                            top: 6,
                            bottom: 6,
                            left: `${((minute - first) / span) * 100}%`,
                            borderLeft: '1px dashed rgba(17,17,17,.08)',
                          }}
                        />
                      ))}
                      {placed.map(({ meeting, lane }) => (
                        <FadeIn
                          key={meeting.key}
                          variant="pop"
                          delay={Math.min(0.08 + blockIndex++ * 0.035, 0.6)}
                          sx={{
                            position: 'absolute',
                            top: lane * (LANE_HEIGHT + LANE_GAP),
                            height: LANE_HEIGHT,
                            left: `calc(${at(meeting.startTime)} + 2px)`,
                            width: `calc(${width(meeting.startTime, meeting.endTime)} - 4px)`,
                          }}
                        >
                          <MeetingBlock meeting={meeting} />
                        </FadeIn>
                      ))}
                    </>
                  )}
                </Box>,
              ];
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
}
