import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { BACHELOR_LIMITS } from './bachelorLimits.js';

function Count({ label, value, limit }) {
  const over = value > limit;
  return (
    <Typography variant="body2" sx={{ color: over ? 'error.main' : 'text.secondary' }}>
      {label}:{' '}
      <Box component="strong" sx={{ color: over ? 'error.main' : 'text.primary' }}>
        {value} / {limit}
      </Box>
    </Typography>
  );
}

/**
 * REQ-60: add the bachelor project to an eligible student's draft and choose Winter or Spring.
 * Eligibility is REQ-59's rule (the server checks it again on save).
 */
export default function BachelorProjectCard({
  eligibility,
  season,
  onChange,
  counts,
  readOnly = false,
}) {
  const canChoose = !readOnly && (eligibility?.isEligible || Boolean(season));

  return (
    <Card>
      <CardContent>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          <Typography variant="h6">Bachelor project</Typography>
          {eligibility && (
            <StatusChip
              status={eligibility.isEligible ? 'APPROVED' : 'REJECTED'}
              label={eligibility.isEligible ? 'Eligible' : 'Not eligible'}
              size="small"
            />
          )}
        </Box>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
          {eligibility?.explanation ?? 'Eligibility could not be loaded.'}
        </Typography>

        {(eligibility?.isEligible || season) && (
          <RadioGroup
            row
            value={season}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Bachelor project"
          >
            <FormControlLabel
              value=""
              control={<Radio />}
              label="Not in this draft"
              disabled={!canChoose}
            />
            {['WINTER', 'SPRING'].map((value) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio />}
                label={`Take it in ${labelFor(value)}`}
                disabled={!canChoose}
              />
            ))}
          </RadioGroup>
        )}

        {season && (
          <Box sx={{ mt: 1.5, display: 'grid', gap: 1 }}>
            {!eligibility?.isEligible && (
              <Alert severity="warning">
                The student is no longer eligible. Remove the project or check the transcript.
              </Alert>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2.5, rowGap: 0.5 }}>
              <Count
                label="Courses with the project"
                value={counts.total}
                limit={BACHELOR_LIMITS.total}
              />
              <Count label="Core" value={counts.core} limit={BACHELOR_LIMITS.core} />
              <Count
                label="Humanities"
                value={counts.humanities}
                limit={BACHELOR_LIMITS.humanities}
              />
            </Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Humanities are German courses, Seminar, Introduction to Management and Project
              Management. Courses taken with the project count as extra hours and follow the
              extra-hours approval and payment flow.
            </Typography>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
