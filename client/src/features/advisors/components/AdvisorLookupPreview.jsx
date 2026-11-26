import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, radius } from '../../../theme/tokens';

export default function AdvisorLookupPreview({ advisor, status }) {
  return (
    <Box
      aria-live="polite"
      sx={{
        ...glass.tile,
        borderRadius: radius.tile + 'px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 1,
        px: 2,
        py: 1.5,
      }}
    >
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Matched advisor
        </Typography>
        <Typography variant="h6">{advisor.fullName}</Typography>
        <Typography component="div" variant="mono" sx={{ color: 'text.secondary' }}>
          {advisor.email}
        </Typography>
      </Box>
      {status}
    </Box>
  );
}
