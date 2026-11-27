import CalendarTodayRounded from '@mui/icons-material/CalendarTodayRounded';
import EventSeatOutlined from '@mui/icons-material/EventSeatOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, monoFamily, radius, tones } from '../../../theme/tokens';
import { meetingLine, slotName } from '../slotLabels';

// One side of the comparison: where the student is now, or where she would move
export default function SlotChangeSlotBox({
  label,
  slot,
  seats,
  replacement,
  empty = 'Slot information is unavailable.',
}) {
  return (
    <Box
      sx={{
        minWidth: 0,
        ...glass.tile,
        borderRadius: `${radius.tile}px`,
        px: 1.5,
        py: 1,
        bgcolor: replacement ? (slot ? tones.success.bg : 'action.hover') : tones.info.bg,
        color: 'text.primary',
      }}
    >
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      {slot ? (
        <>
          <Typography variant="body1" sx={{ fontWeight: 600 }}>
            {slotName(slot)}
          </Typography>
          {(slot.meetings ?? []).map((meeting, index) => (
            <Typography
              key={index}
              variant="body2"
              sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75, overflowWrap: 'anywhere' }}
            >
              <CalendarTodayRounded
                fontSize="inherit"
                sx={{ flexShrink: 0, alignSelf: 'center' }}
              />
              {meetingLine(meeting)}
            </Typography>
          ))}
          {seats && (
            <Typography
              variant="body2"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                fontFamily: monoFamily,
                color: 'text.secondary',
              }}
            >
              <EventSeatOutlined fontSize="inherit" />
              {seats}
            </Typography>
          )}
        </>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          {empty}
        </Typography>
      )}
    </Box>
  );
}
