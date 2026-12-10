import { Box, Stack, Typography } from '@mui/material';
import { Panel } from '../../../components/layout/surfaces';
import MetricInfo from './MetricInfo';
import { whiteSurface } from './workforceUi';

export default function InsightsCards({ cards }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          sm: 'repeat(2, minmax(0, 1fr))',
          lg: 'repeat(4, minmax(0, 1fr))',
        },
      }}
    >
      {cards.map(({ label, value, note, tone = 'info.main', icon: Icon }) => (
        <Panel key={label} sx={{ ...whiteSurface, minWidth: 0, p: 1.75 }}>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            {Icon && <Icon fontSize="small" aria-hidden sx={{ color: tone }} />}
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {label}
            </Typography>
            <MetricInfo label={label} />
          </Stack>
          <Typography
            variant="h4"
            sx={{
              my: 0.5,
              color: tone,
              fontWeight: 600,
              overflowWrap: 'anywhere',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {value}
          </Typography>
          {note && (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {note}
            </Typography>
          )}
        </Panel>
      ))}
    </Box>
  );
}
