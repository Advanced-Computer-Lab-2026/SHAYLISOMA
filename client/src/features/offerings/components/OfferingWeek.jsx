import Box from '@mui/material/Box';
import { DAY_SLOTS } from '../../../constants/app';
import { DAYS } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { liquid, monoFamily, palette, sessionTone } from '../../../theme/tokens';
import { ORDINALS, periodOf } from './weekPeriods';

const SHORT = { LECTURE: 'Lecture', TUTORIAL: 'Tutorial', LAB: 'Lab' };

/**
 * Where an offering's groups sit in the week: days down the side, the five periods across, one
 * block per meeting in its session colour. `draft` is a group being added (an outlined block).
 * It stretches to the height it is given.
 */
export default function OfferingWeek({ slots = [], draft, sx }) {
  const cells = new Map();
  const place = (slot, isDraft) =>
    (slot.meetings ?? []).forEach((meeting) => {
      const key = `${meeting.day}-${periodOf(meeting.startTime)}`;
      cells.set(key, [...(cells.get(key) ?? []), { slot, meeting, isDraft }]);
    });
  slots.forEach((slot) => place(slot, false));
  if (draft) place(draft, true);
  const days = Object.values(DAYS);

  return (
    <Box
      role="img"
      aria-label={`Week: ${slots.length} groups`}
      sx={{
        display: 'grid',
        gap: '5px',
        gridTemplateColumns: `38px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
        gridTemplateRows: `22px repeat(${days.length}, minmax(26px, 1fr))`,
        ...sx,
      }}
    >
      <span />
      {DAY_SLOTS.map((slot, index) => (
        <Box
          key={slot.index}
          sx={{ textAlign: 'center', fontSize: 12, color: 'text.secondary', whiteSpace: 'nowrap' }}
        >
          <b>{ORDINALS[index]}</b> {slot.startTime}
        </Box>
      ))}
      {days.map((day) => [
        <Box
          key={day}
          sx={{ display: 'flex', alignItems: 'center', fontWeight: 600, fontSize: 13 }}
        >
          {labelFor(day).slice(0, 3)}
        </Box>,
        ...DAY_SLOTS.map((_, period) => {
          const here = cells.get(`${day}-${period}`) ?? [];
          if (!here.length)
            return <Box key={`${day}-${period}`} sx={{ ...liquid.groove, borderRadius: '10px' }} />;
          const first = here[0];
          const tone = sessionTone(first.slot.type);
          const title = here
            .map(
              ({ slot, meeting, isDraft }) =>
                `${SHORT[slot.type]} group ${slot.groupNumber}${isDraft ? ' (new)' : ''} · ${meeting.startTime}–${meeting.endTime} · ${meeting.room || 'no room'}`,
            )
            .join('\n');
          return (
            <Box
              key={`${day}-${period}`}
              title={title}
              sx={{
                borderRadius: '10px',
                px: 1,
                py: 0.5,
                minWidth: 0,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                fontSize: 12,
                fontWeight: 600,
                lineHeight: 1.25,
                ...(first.isDraft
                  ? {
                      bgcolor: '#FFFFFF',
                      color: palette.accent[700],
                      border: `2px dashed ${palette.accent[600]}`,
                    }
                  : { bgcolor: tone.bg, color: tone.fg }),
              }}
            >
              <Box sx={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {SHORT[first.slot.type]} G{first.slot.groupNumber}
                {first.isDraft ? ' · new' : ''}
                {here.length > 1 ? ` +${here.length - 1}` : ''}
              </Box>
              <Box
                component="small"
                sx={{
                  fontFamily: monoFamily,
                  fontSize: 12,
                  fontWeight: 500,
                  opacity: 0.85,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {first.meeting.room || '—'}
                {!first.isDraft && ` · ${first.slot.assignedCount ?? 0} / ${first.slot.capacity}`}
              </Box>
            </Box>
          );
        }),
      ])}
    </Box>
  );
}
