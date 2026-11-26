import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { DAYS } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { SessionPill } from '../../courses/components/SessionPills';

// Chronological agenda keeps every meeting readable, including meetings at the same time.
export default function OfferingWeek({ slots = [], draft }) {
  const meetings = [
    ...slots.flatMap((slot) =>
      (slot.meetings ?? []).map((meeting, index) => ({
        slot,
        meeting,
        key: slot._id + '-' + index,
        isDraft: false,
      })),
    ),
    ...(draft?.meetings ?? []).map((meeting, index) => ({
      slot: draft,
      meeting,
      key: 'draft-' + index,
      isDraft: true,
    })),
  ];
  return (
    <Box aria-label="Weekly timetable" sx={{ display: 'grid', gap: 1.25 }}>
      {Object.values(DAYS).map((day) => {
        const entries = meetings
          .filter((entry) => entry.meeting.day === day)
          .sort(
            (a, b) =>
              a.meeting.startTime.localeCompare(b.meeting.startTime) ||
              a.meeting.endTime.localeCompare(b.meeting.endTime) ||
              a.slot.groupNumber - b.slot.groupNumber,
          );
        return (
          <Box
            key={day}
            component="section"
            aria-label={labelFor(day)}
            sx={{ borderTop: rowRule, pt: 1.25 }}
          >
            <Typography component="h3" variant="h6">
              {labelFor(day)}
            </Typography>
            {entries.length ? (
              <Box component="ul" sx={{ m: 0, mt: 0.75, p: 0, listStyle: 'none' }}>
                {entries.map(({ slot, meeting, key, isDraft }) => (
                  <Box
                    key={key}
                    component="li"
                    sx={{
                      display: 'grid',
                      gap: 1,
                      py: 0.75,
                      alignItems: 'baseline',
                      overflowWrap: 'anywhere',
                      gridTemplateColumns: {
                        xs: 'repeat(2, minmax(0, 1fr))',
                        sm: 'minmax(0, 1.3fr) minmax(0, 1fr) minmax(0, 1.4fr) minmax(0, 1fr)',
                      },
                      '& + &': { borderTop: rowRule },
                    }}
                  >
                    <Box
                      sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', alignItems: 'baseline' }}
                    >
                      <SessionPill type={slot.type}>{labelFor(slot.type)}</SessionPill>
                      <Typography variant="body2">
                        Group {slot.groupNumber}
                        {isDraft ? ' · draft' : ''}
                      </Typography>
                    </Box>
                    <Typography variant="mono">
                      {meeting.startTime}–{meeting.endTime}
                    </Typography>
                    <Typography variant="body2">{meeting.room || 'No room'}</Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {isDraft
                        ? 'Capacity ' + slot.capacity
                        : (slot.assignedCount ?? 0) + ' / ' + slot.capacity + ' seats'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                No meetings
              </Typography>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
