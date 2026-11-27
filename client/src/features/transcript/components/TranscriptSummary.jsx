import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ACADEMIC_STANDING } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { palette, tones } from '../../../theme/tokens';

const metricSx = {
  fontWeight: 600,
  color: 'text.primary',
  fontVariantNumeric: 'tabular-nums',
};

// REQ-54: keep the student's identity and required academic details together.
export default function TranscriptSummary({ student, summary }) {
  const profile = student?.studentProfile;
  const standing = summary?.academicStanding;
  const standingTone = standing === ACADEMIC_STANDING.PROBATION ? tones.red : tones.green;

  return (
    <Stack
      component="section"
      aria-label="Academic summary"
      direction={{ xs: 'column', lg: 'row' }}
      useFlexGap
      spacing={{ xs: 0.75, lg: 3 }}
      sx={{
        alignItems: { lg: 'baseline' },
        justifyContent: 'space-between',
        px: { xs: 0, sm: 0.5 },
      }}
    >
      <Box>
        <Typography variant="h5" component="h2">
          {student?.fullName ?? '—'}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
          <Typography component="span" variant="mono">
            {profile?.studentId ?? '—'}
          </Typography>
          {' · '}
          {labelFor(profile?.major)}
          {' · Semester '}
          {summary?.currentSemester ?? '—'}
          {' · Advisor '}
          {profile?.assignedAdvisor?.fullName ?? 'not assigned'}
        </Typography>
      </Box>
      <Stack
        direction="row"
        useFlexGap
        spacing={{ xs: 1.5, sm: 2.5 }}
        sx={{ flexWrap: 'wrap', alignItems: 'center' }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          GPA{' '}
          <Box component="span" sx={{ ...metricSx, color: palette.ember[700] }}>
            {summary?.gpa?.toFixed(2) ?? '—'}
          </Box>
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          <Box component="span" sx={metricSx}>
            {summary?.completedHours ?? 0}
          </Box>{' '}
          completed credits
        </Typography>
        {standing && (
          <Typography
            variant="body2"
            sx={{
              color: standingTone.fg,
              bgcolor: standingTone.bg,
              fontWeight: 600,
              borderRadius: 999,
              px: 1.25,
              py: 0.375,
            }}
          >
            {labelFor(standing)}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
