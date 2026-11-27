import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { monoFamily, tones } from '../../../theme/tokens';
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
        borderRadius: '16px',
        p: '12px 16px',
        bgcolor: replacement ? tones.green.bg : 'action.hover',
        color: 'text.primary',
      }}
    >
      <Typography sx={{ fontSize: 12.5, opacity: 0.8 }}>{label}</Typography>
      {slot ? (
        <>
          <Typography sx={{ fontWeight: 600, fontSize: 16 }}>{slotName(slot)}</Typography>
          {(slot.meetings ?? []).map((meeting, index) => (
            <Typography key={index} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
              {meetingLine(meeting)}
            </Typography>
          ))}
          {seats && (
            <Typography sx={{ fontFamily: monoFamily, fontSize: 13, opacity: 0.8 }}>
              {seats}
            </Typography>
          )}
        </>
      ) : (
        <Typography sx={{ fontSize: 14, opacity: 0.8, mt: 0.5 }}>{empty}</Typography>
      )}
    </Box>
  );
}
