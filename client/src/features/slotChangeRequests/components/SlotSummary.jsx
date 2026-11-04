import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../constants/labels';

// REQ-40, REQ-41: a slot group can have several meetings; show every one.
export default function SlotSummary({ slot }) {
  if (!slot) return <Typography variant="body2">Slot information is unavailable.</Typography>;
  return (
    <Stack spacing={0.5}>
      <Typography variant="body2">
        {slot.course?.code ?? 'Course unavailable'} · {slot.course?.name}
      </Typography>
      <Typography variant="body2">
        {labelFor(slot.type)} · Group {slot.groupNumber}
      </Typography>
      {(slot.meetings ?? []).map((meeting, index) => (
        <Typography key={index} variant="mono" sx={{ overflowWrap: 'anywhere' }}>
          {labelFor(meeting.day)} {meeting.startTime}–{meeting.endTime}
          {meeting.room ? ` · ${meeting.room}` : ''}
        </Typography>
      ))}
    </Stack>
  );
}
