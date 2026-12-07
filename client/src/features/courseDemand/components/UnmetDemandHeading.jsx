import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

const explanation =
  'Partial data. Counts use valid pending extra-hours requests only. Unsuccessful registration attempts are unavailable, and scheduling preferences do not identify courses.';

export default function UnmetDemandHeading() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 0.25 }}>
      <Box sx={{ textAlign: 'right' }}>
        Unmet demand
        <Typography component="span" variant="caption" sx={{ display: 'block', lineHeight: 1.15 }}>
          Partial data
        </Typography>
      </Box>
      <Tooltip title={explanation} describeChild>
        <IconButton size="small" aria-label="About unmet demand">
          <InfoOutlined sx={{ fontSize: 15 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
