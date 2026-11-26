import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { labelFor } from '../../../constants/labels';
import { FadeIn } from '../../../motion';
import { monoFamily, sessionTone } from '../../../theme/tokens';
import {
  weeklyMeetings,
  currentCairoDay,
  daysWithoutMeetings,
  meetingsByDay,
  scheduleDays as days,
  minutesFromTime as minutes,
} from '../scheduleCalendar';

// A whole week (Sat–Thu) fits one 1440×900 screen with the page header (design-system §3.3):
// days down the left, the five GUC slots across the top, one 72px lane per day. A day with
// overlapping meetings (a clash in an advising draft) gets one more lane per overlap; a day off
// is a dashed row.
const DEFAULT_LANE_HEIGHT = 72;
const LANE_GAP = 6;
const DAY_OFF_HEIGHT = 56;
const CELL_INSET = 4; // half the 8px gap between slot cells
const SESSION_TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];

// The five GUC teaching slots (docs/approved-designs/Schedule.dc.html)
const SLOTS = [
  { label: '1st', start: '08:15', end: '09:45' },
  { label: '2nd', start: '10:00', end: '11:30' },
  { label: '3rd', start: '11:45', end: '13:15' },
  { label: '4th', start: '13:45', end: '15:15' },
  { label: '5th', start: '15:45', end: '17:15' },
];

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// Where a time falls across the five slot columns (0 → 1). A meeting that fills a slot fills its
// column exactly; the short breaks between slots collapse onto the column edge, and anything
// outside the teaching day clamps to the first or last edge.
function slotFraction(time) {
  const minute = minutes(time);
  for (let index = 0; index < SLOTS.length; index += 1) {
    const start = minutes(SLOTS[index].start);
    const end = minutes(SLOTS[index].end);
    if (minute <= start) return index / SLOTS.length;
    if (minute <= end) return (index + (minute - start) / (end - start)) / SLOTS.length;
  }
  return 1;
}

const percent = (fraction) => `${fraction * 100}%`;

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
// On the block itself, so colour is never the only sign of the session type
const SHORT_TYPE = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };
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

// One meeting as a solid block of its session colour: the course name, then "CODE · room"
// (the slot column already says when; the full time and group are in the tooltip).
function MeetingBlock({ meeting, wrapNames }) {
  const tone = sessionTone(meeting.type);
  return (
    <Tooltip title={<MeetingTip meeting={meeting} />} describeChild placement="top">
      {/* focusable, so keyboard users get the same full details as the hover tooltip */}
      <Box
        tabIndex={0}
        sx={{
          '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500', outlineOffset: 2 },
          height: '100%',
          borderRadius: '14px',
          px: 1.5,
          py: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 0.25,
          minWidth: 0,
          overflow: 'hidden',
          bgcolor: tone.bg,
          color: tone.fg,
          cursor: 'default',
        }}
      >
        <Box
          component="span"
          sx={{
            fontSize: '0.875rem',
            fontWeight: 600,
            lineHeight: 1.3,
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: wrapNames ? 2 : 1,
          }}
        >
          {courseName(meeting)}
        </Box>
        <Box
          component="span"
          sx={{
            fontFamily: monoFamily,
            fontSize: '0.75rem',
            lineHeight: 1.3,
            opacity: 0.9,
            // the code and room are what a student looks for: they wrap, never truncate
            overflow: 'hidden',
            display: '-webkit-box',
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: 2,
            overflowWrap: 'anywhere',
          }}
        >
          {SHORT_TYPE[meeting.type]
            ? `${SHORT_TYPE[meeting.type]}${meeting.groupNumber ? ` ${meeting.groupNumber}` : ''} · `
            : ''}
          {meeting.course?.name ? `${meeting.course.code} · ` : ''}
          {meeting.room || 'Room pending'}
        </Box>
        {/* Screen readers always get the whole meeting */}
        <Box component="span" sx={visuallyHidden}>
          {`, ${typeGroup(meeting)}, ${timeRoom(meeting)}`}
        </Box>
      </Box>
    </Tooltip>
  );
}

// Today is GUC red with a dot; a day off is muted
function DayLabel({ day, today, off, sx }) {
  return (
    <Box
      aria-current={today ? 'date' : undefined}
      sx={{ display: 'flex', alignItems: 'center', gap: 0.75, ...sx }}
    >
      {today && (
        <Box
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'accent.700', flexShrink: 0 }}
        />
      )}
      <Typography
        sx={{
          fontSize: '0.9375rem',
          fontWeight: today ? 700 : 600,
          color: today ? 'accent.700' : off ? 'grey.500' : 'text.primary',
        }}
      >
        {labelFor(day)}
      </Typography>
    </Box>
  );
}

// Phones get a day-by-day list: five slot columns would be too narrow to read.
// One compact row per meeting: name and code on the left, time and room on the right.
function DayList({ meetings, today, showDayOffLabel }) {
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
                      borderRadius: '14px',
                      bgcolor: tone.bg,
                      color: tone.fg,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      {/* the whole name wraps on a phone: there is no hover to reveal it */}
                      <Box
                        component="span"
                        sx={{
                          display: 'block',
                          fontSize: '0.875rem',
                          fontWeight: 600,
                          lineHeight: 1.3,
                          overflowWrap: 'anywhere',
                        }}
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
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              px: 1.5,
              minHeight: 40,
              borderRadius: '14px',
              border: '1px dashed rgba(17,17,17,.15)',
            }}
          >
            <DayLabel day={day} today={dayIndex === today} off />
            {showDayOffLabel && (
              <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                Day off
              </Typography>
            )}
          </Stack>
        ),
      )}
    </Box>
  );
}

// REQ-31: render all meetings, including several meetings in a lecture/tutorial group.
// Days run down the left and the five GUC slots across the top; real start/end times place each
// block, and overlapping meetings stack into extra lanes (clash lanes).
// `framed={false}` drops the glass card, for a timetable that already sits inside one.
// `laneHeight` lets a page whose main job is the week grow it to fill the screen.
// `summary={false}` drops the days-off / colour legend line when the page already shows it.
export default function WeeklySchedule({
  items,
  framed = true,
  summary = true,
  header,
  showDayOffLabel = true,
  laneHeight: LANE_HEIGHT = DEFAULT_LANE_HEIGHT,
  wrapNames = false, // a document (the printable schedule) shows whole course names
  minWidth = 760, // a narrow column passes less so all five periods stay in view
}) {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const meetings = weeklyMeetings(items);
  const daysOff = daysWithoutMeetings(meetings);
  const today = currentCairoDay();
  let blockIndex = 0;
  return (
    <Box
      component={framed ? Card : 'div'}
      sx={framed ? { px: { xs: 2, md: 2.75 }, py: { xs: 2, md: 2.25 } } : undefined}
    >
      {header}
      {summary && (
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
      )}
      {phone ? (
        <DayList meetings={meetings} today={today} showDayOffLabel={showDayOffLabel} />
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Box
            role="region"
            aria-label="Weekly schedule in Cairo time"
            tabIndex={0}
            sx={{
              display: 'grid',
              gridTemplateColumns: '106px minmax(0, 1fr)',
              rowGap: 1,
              minWidth,
              borderRadius: '12px',
              '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
            }}
          >
            <Box aria-hidden />
            {/* The five slots across the top: ordinal, then the start time */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
              {SLOTS.map((slot) => (
                <Typography
                  key={slot.label}
                  sx={{ textAlign: 'center', fontSize: '0.8125rem', lineHeight: '26px' }}
                >
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {slot.label}
                  </Box>{' '}
                  <Box component="span" sx={{ fontFamily: monoFamily, color: 'text.secondary' }}>
                    {slot.start}
                  </Box>
                </Typography>
              ))}
            </Box>
            {days.map((day, dayIndex) => {
              const { placed, count } = lanesFor(meetings.filter((m) => m.day === day));
              const off = daysOff.includes(day);
              const height = count * LANE_HEIGHT + (count - 1) * LANE_GAP;
              return [
                <DayLabel key={`${day}-label`} day={day} today={dayIndex === today} off={off} />,
                off ? (
                  <Box
                    key={day}
                    aria-label={showDayOffLabel ? undefined : `${labelFor(day)} is a day off`}
                    sx={{
                      height: DAY_OFF_HEIGHT,
                      mx: `${CELL_INSET}px`,
                      borderRadius: '14px',
                      border: '1px dashed rgba(17,17,17,.15)',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '0.875rem',
                      color: 'grey.500',
                    }}
                  >
                    {showDayOffLabel && 'Day off'}
                  </Box>
                ) : (
                  <Box key={day} sx={{ position: 'relative', height }}>
                    {/* An empty well for every slot of every lane, behind the blocks */}
                    {Array.from({ length: count }, (_, lane) =>
                      SLOTS.map((slot, index) => (
                        <Box
                          key={`${lane}-${slot.label}`}
                          aria-hidden
                          sx={{
                            position: 'absolute',
                            top: lane * (LANE_HEIGHT + LANE_GAP),
                            height: LANE_HEIGHT,
                            left: `calc(${percent(index / SLOTS.length)} + ${CELL_INSET}px)`,
                            width: `calc(${percent(1 / SLOTS.length)} - ${CELL_INSET * 2}px)`,
                            borderRadius: '14px',
                            bgcolor: 'rgba(17,17,17,.04)',
                          }}
                        />
                      )),
                    )}
                    {placed.map(({ meeting, lane }) => {
                      const from = slotFraction(meeting.startTime);
                      const to = Math.max(slotFraction(meeting.endTime), from + 0.04);
                      return (
                        <FadeIn
                          key={meeting.key}
                          variant="pop"
                          delay={Math.min(0.08 + blockIndex++ * 0.035, 0.6)}
                          sx={{
                            position: 'absolute',
                            top: lane * (LANE_HEIGHT + LANE_GAP),
                            height: LANE_HEIGHT,
                            left: `calc(${percent(from)} + ${CELL_INSET}px)`,
                            width: `calc(${percent(to - from)} - ${CELL_INSET * 2}px)`,
                          }}
                        >
                          <MeetingBlock meeting={meeting} wrapNames={wrapNames} />
                        </FadeIn>
                      );
                    })}
                  </Box>
                ),
              ];
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
}
