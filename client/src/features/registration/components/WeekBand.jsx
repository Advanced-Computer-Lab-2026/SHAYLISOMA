import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import { DAY_SLOTS } from '../../../constants/app';
import { labelFor } from '../../../constants/labels';
import { monoFamily, palette, sessionTone } from '../../../theme/tokens';
import { minutesFromTime, scheduleDays, weeklyMeetings } from '../../schedules/scheduleCalendar';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];
const SHORT = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };

// The standard period a meeting starts closest to
function periodOf(time) {
  const start = minutesFromTime(time);
  let best = 0;
  DAY_SLOTS.forEach((slot, index) => {
    if (
      Math.abs(minutesFromTime(slot.startTime) - start) <
      Math.abs(minutesFromTime(DAY_SLOTS[best].startTime) - start)
    )
      best = index;
  });
  return best;
}

const sameId = (a, b) => Boolean(a) && Boolean(b) && String(a) === String(b);

/**
 * The week as a band (docs/approved-designs: RegisteredCourses, SlotChanges, Preferences): days
 * down the side, the five periods across, one row per day sharing whatever height it is given.
 * Each class is a block of its session colour with the course name and "Lec · room".
 *
 *   <WeekBand items={schedule.items} highlightCourse={course._id} />
 *
 * `highlightCourse` rings that course's classes and fades the rest; `highlightSlot` does the same
 * for one slot. `cellTone(day, period)` may return { bg, label } to tint an empty cell (preferred
 * or avoided times).
 */
export default function WeekBand({
  items = [],
  highlightCourse,
  highlightSlot,
  cellTone,
  label = 'Your week',
  sx,
}) {
  const meetings = weeklyMeetings(items);
  const cells = new Map();
  for (const meeting of meetings) {
    const key = `${meeting.day}-${periodOf(meeting.startTime)}`;
    cells.set(key, [...(cells.get(key) ?? []), meeting]);
  }
  const focused = Boolean(highlightCourse || highlightSlot);
  const isLit = (meeting) =>
    sameId(meeting.course?._id, highlightCourse) ||
    (highlightSlot && meeting.key.startsWith(`${highlightSlot}-`));

  return (
    <Box
      role="img"
      aria-label={`${label}: ${meetings.length} classes`}
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gap: '4px',
        gridTemplateColumns: `44px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
        gridTemplateRows: `20px repeat(${scheduleDays.length}, minmax(22px, 1fr))`,
        ...sx,
      }}
    >
      <span />
      {DAY_SLOTS.map((slot, index) => (
        <Box
          key={slot.startTime}
          sx={{ fontSize: 12, color: 'text.secondary', textAlign: 'center', whiteSpace: 'nowrap' }}
        >
          {ORDINALS[index]} ·{' '}
          <Box component="span" sx={{ fontFamily: monoFamily }}>
            {slot.startTime}
          </Box>
        </Box>
      ))}
      {scheduleDays.map((day) => [
        <Box
          key={day}
          sx={{ display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: 13 }}
        >
          {labelFor(day).slice(0, 3)}
        </Box>,
        ...DAY_SLOTS.map((slot, period) => {
          const here = cells.get(`${day}-${period}`) ?? [];
          const key = `${day}-${period}`;
          if (!here.length) {
            const tint = cellTone?.(day, period);
            return (
              <Box
                key={key}
                sx={{
                  borderRadius: '8px',
                  bgcolor: tint?.bg ?? 'rgba(17,17,17,.035)',
                  color: tint?.fg,
                  ...(tint?.edge && { outline: `2px solid ${tint.edge}`, outlineOffset: -2 }),
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                }}
              >
                {tint?.label}
              </Box>
            );
          }
          // The highlighted class leads when two share a period (a clash in a draft)
          const meeting = here.find(isLit) ?? here[0];
          const tone = sessionTone(meeting.type);
          const lit = isLit(meeting);
          const tint = cellTone?.(day, period);
          return (
            <Tooltip
              key={key}
              title={here
                .map(
                  (entry) =>
                    `${entry.course?.name ?? entry.course?.code ?? 'Course'} · ${labelFor(entry.type)} · ${entry.startTime}–${entry.endTime} · ${entry.room || 'Room pending'}`,
                )
                .join('\n')}
              slotProps={{ tooltip: { sx: { whiteSpace: 'pre-line' } } }}
            >
              <Box
                sx={{
                  borderRadius: '8px',
                  px: '9px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 0.75,
                  minWidth: 0,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  fontSize: 12.5,
                  fontWeight: 600,
                  bgcolor: tone.bg,
                  color: tone.fg,
                  opacity: focused && !lit ? 0.38 : 1,
                  transition: 'opacity 200ms',
                  ...(lit && {
                    outline: `2px solid ${palette.ink[900]}`,
                    outlineOffset: '-2px',
                  }),
                  // A class sitting on a time the student asked to avoid / prefers
                  ...(tint?.edge &&
                    !lit && { outline: `2px solid ${tint.edge}`, outlineOffset: -2 }),
                }}
              >
                <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {meeting.course?.name ?? meeting.course?.code ?? 'Course'}
                </Box>
                <Box
                  component="span"
                  sx={{ fontFamily: monoFamily, fontSize: 11.5, fontWeight: 500, flexShrink: 0 }}
                >
                  {SHORT[meeting.type] ?? labelFor(meeting.type)}
                  {meeting.room ? ` · ${meeting.room}` : ''}
                  {here.length > 1 ? ` +${here.length - 1}` : ''}
                </Box>
              </Box>
            </Tooltip>
          );
        }),
      ])}
    </Box>
  );
}
