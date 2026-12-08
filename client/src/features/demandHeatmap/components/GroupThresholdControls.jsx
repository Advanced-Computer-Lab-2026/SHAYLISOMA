import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { parseGroupThresholds } from '../groupUtilization';

// EF-13
export default function GroupThresholdControls({ thresholds, onApply }) {
  const [under, setUnder] = useState(String(thresholds.under));
  const [over, setOver] = useState(String(thresholds.over));
  const parsed = parseGroupThresholds(under, over);

  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault();
        if (parsed) onApply(parsed);
      }}
      sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}
    >
      <TextField
        label="Underutilized below (%)"
        size="small"
        type="number"
        value={under}
        onChange={(event) => setUnder(event.target.value)}
        slotProps={{ htmlInput: { min: 0, max: 100, step: 'any' } }}
        error={!parsed}
      />
      <TextField
        label="Oversubscribed at or above (%)"
        size="small"
        type="number"
        value={over}
        onChange={(event) => setOver(event.target.value)}
        slotProps={{ htmlInput: { min: 0, max: 100, step: 'any' } }}
        error={!parsed}
      />
      <Button type="submit" disabled={!parsed}>
        Apply thresholds
      </Button>
      <Typography role="status" variant="caption" sx={{ width: '100%' }}>
        {parsed
          ? `Applied thresholds: below ${thresholds.under}% or at least ${thresholds.over}% occupancy.`
          : 'Enter two percentages from 0 to 100 with the lower threshold below the upper threshold.'}
      </Typography>
    </Box>
  );
}
