import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatedNumber } from '../../../../motion';
import { displayFamily, progressColor, palette, tones } from '../../../../theme/tokens';

const row = {
  display: 'flex',
  justifyContent: 'space-between',
  fontSize: '0.8125rem',
  py: 0.75,
  borderTop: '1px solid rgba(255,255,255,.1)',
};

/**
 * REQ-58: the advising draft's focal card (black): credit hours against the allowance with a
 * red → gold bar, then mandatory courses included, sessions picked and clashes.
 */
export default function DraftSummaryCard({
  totalCreditHours,
  allowance,
  overAllowance,
  mandatoryIncluded,
  mandatoryTotal,
  sessionsPicked,
  clashes,
}) {
  const fill = allowance ? Math.min(100, (totalCreditHours / allowance) * 100) : 0;
  return (
    <Box
      component="section"
      aria-label="Draft summary"
      sx={{ borderRadius: '24px', bgcolor: 'grey.900', color: 'common.white', px: 2.75, py: 2.5 }}
    >
      <Typography sx={{ fontSize: '0.8125rem', color: 'grey.400' }}>Credit hours</Typography>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 700,
          fontSize: '2.75rem',
          letterSpacing: '-0.04em',
          lineHeight: 1.1,
          color: overAllowance ? tones.red.solid : 'common.white',
        }}
      >
        <AnimatedNumber value={totalCreditHours} />
        {allowance !== null && (
          <Box
            component="span"
            sx={{ fontSize: '1.125rem', color: 'grey.400', fontWeight: 500, ml: 0.75 }}
          >
            / {allowance}
          </Box>
        )}
      </Typography>
      {allowance !== null && (
        <Box
          role="progressbar"
          aria-label="Selected credit hours"
          aria-valuemin={0}
          aria-valuemax={allowance}
          aria-valuenow={totalCreditHours}
          sx={{
            height: 8,
            borderRadius: 999,
            bgcolor: 'rgba(255,255,255,.12)',
            mt: 1.25,
            mb: 1.75,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${fill}%`,
              borderRadius: 999,
              background: overAllowance ? tones.red.solid : progressColor,
              transition: 'width 300ms ease',
            }}
          />
        </Box>
      )}
      <Box sx={row}>
        <span>Mandatory included</span>
        <Box component="b" sx={{ color: palette.ember[500] }}>
          {mandatoryTotal ? `${mandatoryIncluded} / ${mandatoryTotal}` : 'None due'}
        </Box>
      </Box>
      <Box sx={row}>
        <span>Sessions picked</span>
        <b>{sessionsPicked}</b>
      </Box>
      <Box sx={row}>
        <span>Clashes</span>
        <Box component="b" sx={{ color: clashes ? tones.red.solid : tones.green.solid }}>
          {clashes ? clashes : 'None'}
        </Box>
      </Box>
    </Box>
  );
}
