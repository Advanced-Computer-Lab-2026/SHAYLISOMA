import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import SavingsOutlined from '@mui/icons-material/SavingsOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import TrendingUpRounded from '@mui/icons-material/TrendingUpRounded';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import {
  breakEvenMonthlyCases,
  costRecoveryReason,
  estimateBusinessValue,
  parseAssumptions,
  projectBusinessValue,
} from './businessValue';
import InsightsCards from './InsightsCards';
import { formatNumber as number } from './insightsPresentation';
import { whiteSurface } from './workforceUi';

const labels = {
  monthlyCases: 'Expected cases per month',
  manual: 'Manual minutes per case',
  assisted: 'Delegator-assisted minutes per case',
  hourly: 'Staff hourly cost (EGP)',
  license: 'Illustrative annual license (EGP)',
  operating: 'Other annual costs (EGP)',
};
const tone = (value) =>
  value > 0 ? 'success.main' : value < 0 ? 'warning.main' : 'text.secondary';

export default function BusinessValue({ cases, period, state, update }) {
  const projected = state.mode === 'projected';
  const inputs = state[state.mode];
  const assumptions = parseAssumptions(inputs);
  const estimate = projected
    ? projectBusinessValue(assumptions)
    : estimateBusinessValue(assumptions, cases, period.elapsedDays);
  const breakEven = breakEvenMonthlyCases(assumptions);
  const recoveryNote = costRecoveryReason(estimate, assumptions);
  return (
    <Panel sx={whiteSurface}>
      <PanelTitle>Business value calculator</PanelTitle>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={1}
        sx={{ justifyContent: 'space-between', alignItems: { md: 'center' }, mb: 1 }}
      >
        <ToggleButtonGroup
          size="small"
          color="primary"
          exclusive
          value={state.mode}
          aria-label="Business value mode"
          onChange={(_event, mode) => {
            if (mode) update({ type: 'switch', mode });
          }}
          sx={{
            alignSelf: 'flex-start',
            '& .MuiToggleButton-root': { whiteSpace: 'normal', lineHeight: 1.3 },
          }}
        >
          <ToggleButton value="actual">Actual Usage</ToggleButton>
          <ToggleButton value="projected">Projected University Usage</ToggleButton>
        </ToggleButtonGroup>
        <Button size="small" onClick={() => update({ type: 'reset' })}>
          Reset Assumptions
        </Button>
      </Stack>
      <Alert severity="info" sx={{ mb: 1.5 }}>
        {projected
          ? 'Projected usage applies the example assumptions to your expected monthly volume.'
          : cases +
            ' recorded unique cases from ' +
            period.from +
            ' to ' +
            period.to +
            ' (Cairo). Time and cost estimates use the assumptions below.'}
      </Alert>
      <Typography variant="body2" sx={{ mb: 1.5 }}>
        Estimate how much staff coordination time could be freed and compare its value with annual
        costs. Edit the example assumptions below. These are hypothetical values, with no official
        pricing or measured GUC inputs.
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(3, minmax(0, 1fr))',
          },
          mb: 2,
        }}
      >
        {Object.entries(inputs).map(([field, value]) => (
          <TextField
            key={field}
            size="small"
            type="number"
            label={labels[field]}
            value={value}
            error={
              value !== '' &&
              (!Number.isFinite(Number(value)) ||
                Number(value) < 0 ||
                (field === 'monthlyCases' && !Number.isSafeInteger(Number(value))))
            }
            onChange={(event) => update({ type: 'edit', field, value: event.target.value })}
            slotProps={{ htmlInput: { min: 0, step: field === 'monthlyCases' ? 1 : 'any' } }}
          />
        ))}
      </Box>
      <InsightsCards
        cards={[
          ...(estimate && !projected
            ? [
                {
                  label: 'Estimated period hours saved',
                  value: number(estimate.hours, ' h'),
                  tone: tone(estimate.hours),
                  icon: ScheduleOutlined,
                },
                {
                  label: 'Estimated period time value',
                  value: number(estimate.value, ' EGP'),
                  tone: tone(estimate.value),
                  icon: SavingsOutlined,
                },
              ]
            : []),
          ...(estimate
            ? [
                {
                  label: 'Estimated monthly hours saved',
                  value: number(estimate.monthlyHours, ' h'),
                  tone: tone(estimate.monthlyHours),
                  icon: ScheduleOutlined,
                },
                {
                  label: 'Estimated annual hours saved',
                  value: number(estimate.annualHours, ' h'),
                  tone: tone(estimate.annualHours),
                  icon: ScheduleOutlined,
                },
                {
                  label: 'Coordination time reduction',
                  value: number(estimate.reduction, '%'),
                  tone: tone(estimate.reduction),
                  icon: TrendingUpRounded,
                },
                {
                  label: 'Estimated annual staff time value',
                  value: number(estimate.annualValue, ' EGP'),
                  tone: tone(estimate.annualValue),
                  icon: SavingsOutlined,
                },
                {
                  label: 'Estimated annual net benefit',
                  value: number(estimate.net, ' EGP'),
                  tone: tone(estimate.net),
                  icon: SavingsOutlined,
                },
                {
                  label: 'Estimated ROI',
                  value: number(estimate.roi, '%'),
                  tone: tone(estimate.roi),
                  icon: TrendingUpRounded,
                },
              ]
            : []),
          {
            label: 'Estimated cost recovery',
            value: number(estimate?.paybackMonths, ' months'),
            note: recoveryNote,
            tone: recoveryNote ? 'text.secondary' : 'success.main',
            icon: ScheduleOutlined,
          },
          {
            label: 'Minimum Monthly Cases to Cover Annual Costs',
            value: number(breakEven.value),
            note: breakEven.note,
            icon: TrendingUpRounded,
            tone: breakEven.note ? 'text.secondary' : 'info.main',
          },
        ]}
      />
      {!estimate && (
        <Alert severity="warning" sx={{ mt: 1 }}>
          Enter nonnegative values for both times, staff hourly cost and annual license. Other
          annual costs are optional.
          {projected && ' Expected cases per month must be a nonnegative whole number.'}
        </Alert>
      )}
      <Typography variant="caption" component="p" sx={{ mt: 1.5, color: 'text.secondary' }}>
        Planning estimates value staff time and do not represent measured savings.{' '}
        {projected
          ? 'Annual projections assume 12 months at the entered monthly activity.'
          : 'Annual projections scale the selected period to 365 days at its observed activity rate and require at least one elapsed day. Elapsed period: ' +
            period.elapsedDays.toFixed(2) +
            ' days.'}{' '}
        Cost recovery estimates how many months of staff time value would match one year of
        recurring costs at a steady rate. It is shown only when the annual value covers those costs.
      </Typography>
    </Panel>
  );
}
