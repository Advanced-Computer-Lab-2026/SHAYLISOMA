import Box from '@mui/material/Box';
import { DAY_SLOTS } from '../../../constants/app';
import { labelFor } from '../../../constants/labels';
import { sessionTone } from '../../../theme/tokens';
import { minutesFromTime, scheduleDays, weeklyMeetings } from '../scheduleCalendar';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];

// The standard period a meeting starts closest to
function periodOf(meeting) {
  const start = minutesFromTime(meeting.startTime);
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

/**
 * A whole week at a glance: days down the side, the five periods across, one coloured cell per
 * session (red lecture, rose tutorial, gold lab). It stretches to the height it is given, so it
 * is the part of a card that takes the leftover space. `dark` is for the ink card.
 *
 *   <MiniWeek items={schedule.items} />
 */
export default function MiniWeek({ items = [], dark = false, sx }) {
  const cells = new Map();
  for (const meeting of weeklyMeetings(items)) {
    const key = `${meeting.day}-${periodOf(meeting)}`;
    cells.set(key, [...(cells.get(key) ?? []), meeting]);
  }
  const muted = dark ? 'rgba(255,255,255,.6)' : 'text.secondary';

  return (
    <Box
      role="img"
      aria-label={`Week: ${weeklyMeetings(items).length} sessions`}
      sx={{
        flex: 1,
        minHeight: 132,
        display: 'grid',
        gap: '3px',
        gridTemplateColumns: `34px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
        gridTemplateRows: `16px repeat(${scheduleDays.length}, minmax(14px, 1fr))`,
        fontSize: 11,
        ...sx,
      }}
    >
      <span />
      {ORDINALS.map((label) => (
        <Box key={label} sx={{ textAlign: 'center', color: muted }}>
          {label}
        </Box>
      ))}
      {scheduleDays.map((day) => [
        <Box
          key={day}
          sx={{ display: 'flex', alignItems: 'center', fontWeight: 600, color: muted }}
        >
          {labelFor(day).slice(0, 3)}
        </Box>,
        ...DAY_SLOTS.map((slot, period) => {
          const here = cells.get(`${day}-${period}`) ?? [];
          return (
            <Box
              key={`${day}-${period}`}
              title={here
                .map((meeting) => `${meeting.course?.code ?? ''} ${labelFor(meeting.type)}`)
                .join(', ')}
              sx={{
                borderRadius: '5px',
                bgcolor: here.length
                  ? sessionTone(here[0].type).bg
                  : dark
                    ? 'rgba(255,255,255,.1)'
                    : 'rgba(17,17,17,.06)',
              }}
            />
          );
        }),
      ])}
    </Box>
  );
}
