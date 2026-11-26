import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Fragment } from 'react';
import { labelFor } from '../../../constants/labels';
import { toneFor } from '../../../theme/statusTones';
import { monoFamily, sessionTone, tones } from '../../../theme/tokens';

const sessionTypes = ['LECTURE', 'TUTORIAL', 'LAB'];

// REQ-31: a compact heading inside the timetable card keeps schedule context beside the week.
export default function SummaryStrip({ lead, stats = [], daysOff = [] }) {
  const processed = lead?.status === 'PROCESSED';
  const tone = lead?.status ? toneFor(lead.status) : null;

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        pb: 2,
        mb: 2,
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Stack
          direction="row"
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.25 }}
        >
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600 }}>
            {lead.value}
          </Typography>
          {tone && (
            <Box
              component="span"
              sx={{
                borderRadius: 999,
                bgcolor: processed ? tones.blue.bg : tone.bg,
                color: processed ? tones.blue.fg : tone.fg,
                px: 1.25,
                py: 0.375,
                fontSize: '0.75rem',
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              {lead.statusLabel ?? labelFor(lead.status)}
            </Box>
          )}
        </Stack>
        <Stack
          direction="row"
          useFlexGap
          sx={{ mt: 0.75, alignItems: 'center', flexWrap: 'wrap', columnGap: 1, rowGap: 0.25 }}
        >
          {stats.map((stat, index) => (
            <Fragment key={stat.label}>
              {index > 0 && (
                <Box component="span" aria-hidden sx={{ color: 'text.disabled' }}>
                  ·
                </Box>
              )}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                <Box
                  component="span"
                  sx={{
                    color: 'text.primary',
                    fontWeight: 600,
                    fontFamily: stat.mono ? monoFamily : undefined,
                  }}
                >
                  {stat.value}
                </Box>{' '}
                {stat.label === 'Term' ? '' : stat.label.toLowerCase()}
              </Typography>
            </Fragment>
          ))}
          {daysOff.length > 0 && (
            <>
              {stats.length > 0 && (
                <Box component="span" aria-hidden sx={{ color: 'text.disabled' }}>
                  ·
                </Box>
              )}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Days off:{' '}
                <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>
                  {daysOff.join(', ')}
                </Box>
              </Typography>
            </>
          )}
        </Stack>
      </Box>
      <Stack
        direction="row"
        useFlexGap
        sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}
        aria-label="Session types"
      >
        {sessionTypes.map((type) => (
          <Stack key={type} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <Box
              sx={{ width: 10, height: 10, borderRadius: '4px', bgcolor: sessionTone(type).bg }}
            />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {labelFor(type)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
