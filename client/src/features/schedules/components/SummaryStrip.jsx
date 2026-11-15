import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { labelFor } from '../../../constants/labels';
import { toneFor } from '../../../theme/statusTones';
import { displayFamily, liquid, monoFamily, tones } from '../../../theme/tokens';

const label = { display: 'block', fontSize: '0.75rem', lineHeight: 1.4 };
const value = (mono) => ({
  display: 'block',
  fontFamily: mono ? monoFamily : displayFamily,
  fontWeight: 600,
  fontSize: mono ? '1rem' : '1.125rem',
  lineHeight: 1.35,
  letterSpacing: mono ? 0 : '-0.02em',
  whiteSpace: 'nowrap',
});

/**
 * The schedule pages' summary row (docs/approved-designs/Schedule.dc.html): one black focal chip
 * (what this schedule is, and its state as a solid status pill), then small glass stat chips.
 *
 *   <SummaryStrip lead={{ label: 'Tutorial', value: 'Group 1 · Tutorial 1', status: 'PROCESSED' }}
 *                 stats={[{ label: 'Courses', value: 6 }]} />
 */
export default function SummaryStrip({ lead, stats = [], sx }) {
  const tone = lead?.status ? toneFor(lead.status) : null;
  // Ink on the light solids (green, gold, grey); white on the reds
  const whiteText = tone && [tones.blue.solid, tones.red.solid].includes(tone.solid);
  return (
    <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, ...sx }}>
      {lead && (
        <Box
          sx={{
            borderRadius: '18px',
            bgcolor: 'grey.900',
            color: 'common.white',
            px: 2.25,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 2.75,
          }}
        >
          <Box component="span">
            <Box component="span" sx={{ ...label, color: 'grey.400' }}>
              {lead.label}
            </Box>
            <Box component="span" sx={value(false)}>
              {lead.value}
            </Box>
          </Box>
          {tone && (
            <Box
              component="span"
              sx={{
                bgcolor: tone.solid,
                color: whiteText ? 'common.white' : 'grey.900',
                fontWeight: 700,
                fontSize: '0.75rem',
                borderRadius: 999,
                px: 1.25,
                py: 0.5,
                whiteSpace: 'nowrap',
              }}
            >
              {lead.statusLabel ?? labelFor(lead.status)}
            </Box>
          )}
        </Box>
      )}
      {stats.map((stat) => (
        <Box
          key={stat.label}
          sx={{ ...liquid.tile, borderRadius: '18px', px: 2.25, py: 1.5, minWidth: 0 }}
        >
          <Box component="span" sx={{ ...label, color: 'text.secondary' }}>
            {stat.label}
          </Box>
          <Box component="span" sx={value(stat.mono)}>
            {stat.value}
          </Box>
        </Box>
      ))}
    </Stack>
  );
}
