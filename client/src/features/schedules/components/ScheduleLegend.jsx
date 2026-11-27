import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../constants/labels';
import { sessionTone } from '../../../theme/tokens';

const SESSION_TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];

export default function ScheduleLegend() {
  return (
    <Stack direction="row" spacing={1.75} aria-hidden>
      {SESSION_TYPES.map((type) => (
        <Stack key={type} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 12, height: 12, borderRadius: '4px', bgcolor: sessionTone(type).bg }} />
          <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
            {labelFor(type)}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}
