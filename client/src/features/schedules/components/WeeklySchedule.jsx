import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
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

// A whole week (Sat–Thu) fits one 1440×900 screen with the page header (design-system §3.3):
// one lane per day row, ~60px tall. A day with overlapping meetings (a clash in an advising
// draft) gets one more lane per overlap; a day off is a slim row.
const LANE_HEIGHT = 60;
const LANE_GAP = 4;
const DAY_OFF_HEIGHT = 34;
const SESSION_TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// Overlapping meetings on one day stack into separate lanes instead of hiding each other.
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

const courseName = (meeting) =>
  meeting.course?.name ?? meeting.course?.code ?? 'Course unavailable';
const timeRoom = (meeting) =>
  `${meeting.startTime}–${meeting.endTime} · ${meeting.room || 'Room pending'}`;
const typeGroup = (meeting) => `${labelFor(meeting.type)} · Group ${meeting.groupNumber}`;

// Everything about a meeting, for the hover tooltip
function MeetingTip({ meeting }) {
  return (
    <Box sx={{ display: 'grid', gap: 0.25 }}>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {courseName(meeting)}
      </Box>
      {meeting.course?.name && (
        <Box component="span" sx={{ fontFamily: monoFamily }}>
          {meeting.course.code}
        </Box>
      )}
      <Box component="span">{typeGroup(meeting)}</Box>
      <Box component="span" sx={{ fontFamily: monoFamily }}>
        {timeRoom(meeting)}
      </Box>
    </Box>
  );
}

const line = {
  display: 'block',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

// One meeting as a flat block of its session colour (the SlotBlock look): course name, the code
// smaller under it with the room, then the time when the block is wide enough (all of it is also
// in the tooltip).
function MeetingBlock({ meeting }) {
  const tone = sessionTone(meeting.type);
  return (
    <Tooltip title={<MeetingTip meeting={meeting} />} describeChild placement="top">
      <Box
        sx={{
          height: '100%',
          borderRadius: '12px',
          px: 1,
          py: 0.5,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          minWidth: 0,
          overflow: 'hidden',
          containerType: 'inline-size',
          bgcolor: tone.bg,
          color: tone.fg,
          cursor: 'default',
        }}
      >
        <Box
          component="span"
          sx={{ ...line, fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1.25 }}
        >
          {courseName(meeting)}
        </Box>
        {/* The code always; the room and the time once the block is wide enough for them */}
        <Box
          component="span"
          sx={{
            ...line,
            fontFamily: monoFamily,
            fontSize: '0.75rem',
            lineHeight: 1.3,
            opacity: 0.9,
          }}
        >
          {meeting.course?.name && meeting.course.code}
          <Box
            component="span"
            aria-hidden
            sx={{
              display: meeting.course?.name ? 'none' : 'inline',
              '@container (min-width: 118px)': { display: 'inline' },
            }}
          >
            {meeting.course?.name ? ' · ' : ''}
            {meeting.room || 'Room pending'}
          </Box>
        </Box>
        <Box
          component="span"
          aria-hidden
          sx={{
            ...line,
            display: 'none',
            fontFamily: monoFamily,
            fontSize: '0.75rem',
            lineHeight: 1.3,
            opacity: 0.85,
            '@container (min-width: 84px)': { display: 'block' },
          }}
        >
          {meeting.startTime}–{meeting.endTime}
        </Box>
        {/* Screen readers always get the whole meeting */}
        <Box component="span" sx={visuallyHidden}>
          {`, ${typeGroup(meeting)}, ${timeRoom(meeting)}`}
        </Box>
      </Box>
    </Tooltip>
  );
}

function DayLabel({ day, today, sx }) {
  return (
    <Box
      aria-current={today ? 'date' : undefined}
      sx={{
        ...(today && liquid.tile),
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.25,
        borderRadius: '12px',
        ...sx,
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
          fontWeight: today ? 600 : 500,
          color: today ? 'accent.700' : 'text.primary',
        }}
      >
        {labelFor(day)}
      </Typography>
    </Box>
  );
}

// Phones get a day-by-day list: a timeline across the screen would show only a few hours.
// One compact row per meeting: name and code on the left, time and room on the right.
function DayList({ meetings, today }) {
  return (
    <Box
      role="region"
      aria-label="Weekly schedule in Cairo time"
      sx={{ display: 'grid', gap: 1.5 }}
    >
      {meetingsByDay(meetings).map(({ day, meetings: dayMeetings }, dayIndex) =>
        dayMeetings.length ? (
          <Box key={day} sx={{ display: 'grid', gap: 0.75 }}>
            <DayLabel day={day} today={dayIndex === today} sx={{ minHeight: 30, px: 0.5 }} />
            {dayMeetings.map((meeting, index) => {
              const tone = sessionTone(meeting.type);
              return (
                <FadeIn key={meeting.key} variant="pop" delay={Math.min(0.05 + index * 0.04, 0.3)}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) auto',
                      columnGap: 1.5,
                      alignItems: 'center',
                      px: 1.5,
                      py: 0.875,
                      borderRadius: '12px',
                      bgcolor: tone.bg,
                      color: tone.fg,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Box
                        component="span"
                        sx={{ ...line, fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.3 }}
                      >
                        {courseName(meeting)}
                      </Box>
                      <Box
                        component="span"
                        sx={{ ...line, fontSize: '0.75rem', lineHeight: 1.35, opacity: 0.9 }}
                      >
                        <Box component="span" sx={{ fontFamily: monoFamily }}>
                          {meeting.course?.code}
                        </Box>{' '}
                        · {typeGroup(meeting)}
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'right', fontFamily: monoFamily, fontSize: '0.75rem' }}>
                      <Box component="span" sx={{ display: 'block', fontWeight: 600 }}>
                        {meeting.startTime}–{meeting.endTime}
                      </Box>
                      <Box component="span" sx={{ display: 'block', opacity: 0.9 }}>
                        {meeting.room || 'Room pending'}
                      </Box>
                    </Box>
                  </Box>
                </FadeIn>
              );
            })}
          </Box>
        ) : (
          <Stack
            key={day}
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', px: 0.5, minHeight: 30 }}
          >
            <DayLabel day={day} today={dayIndex === today} sx={{ px: 0 }} />
            <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>Day off</Typography>
          </Stack>
        ),
      )}
    </Box>
  );
}

const hourLabel = (minute) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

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
    <Box component={framed ? Card : 'div'} sx={framed ? { p: { xs: 2, md: 2.5 } } : undefined}>
      <Stack
        direction="row"
        useFlexGap
        sx={{
          mb: 1.5,
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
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
                sx={{ width: 12, height: 12, borderRadius: '4px', bgcolor: sessionTone(type).bg }}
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
              gridTemplateColumns: '108px minmax(0, 1fr)',
              columnGap: 1,
              rowGap: 0.75,
              minWidth: 760,
              pr: 2, // room for the last hour label
              borderRadius: '12px',
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            <Typography
              sx={{
                alignSelf: 'end',
                fontSize: '0.75rem',
                color: 'text.secondary',
                lineHeight: 1.6,
                pl: 1.25,
              }}
            >
              Cairo time
            </Typography>
            {/* Time runs left → right: one tick per hour from the first meeting's hour */}
            <Box sx={{ position: 'relative', height: 20 }}>
              {hours.map((minute) => (
                <Typography
                  key={minute}
                  variant="mono"
                  sx={{
                    position: 'absolute',
                    bottom: 2,
                    left: `${((minute - first) / span) * 100}%`,
                    transform: 'translateX(-50%)',
                    fontSize: '0.75rem',
                    color: 'text.secondary',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {hourLabel(minute)}
                </Typography>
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
                    height: off ? DAY_OFF_HEIGHT : count * LANE_HEIGHT + (count - 1) * LANE_GAP,
                    borderRadius: '12px',
                  }}
                >
                  {/* An empty glass well with faint hour lines behind the blocks */}
                  <Box
                    aria-hidden
                    sx={{
                      ...liquid.groove,
                      position: 'absolute',
                      inset: 0,
                      borderRadius: '12px',
                      opacity: 0.55,
                    }}
                  />
                  {off ? (
                    <Typography
                      sx={{
                        position: 'absolute',
                        inset: 0,
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: '0.8125rem',
                        fontWeight: 500,
                        color: 'text.secondary',
                      }}
                    >
                      Day off
                    </Typography>
                  ) : (
                    <>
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
