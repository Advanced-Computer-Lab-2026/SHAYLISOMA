import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { monoFamily } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';

const hours = (value) =>
  value === null || value === undefined ? '—' : `${value} ${value === 1 ? 'hour' : 'hours'}`;

/**
 * "Why these hours cost …" (docs/approved-designs/ApprovedExtraHours): the allowance recorded at
 * submission, the hours asked for, each course's price, and the coordinator's note. The rows
 * share the card's height (and scroll when there are many).
 */
export default function CostExplanation({ request, sx }) {
  const eligibility = request.eligibility ?? {};
  const term = `${labelFor(request.term?.season)} ${request.term?.academicYear ?? ''}`.trim();
  const rows = [
    {
      label: `Standard allowance${eligibility.isOnProbation ? ' (probation)' : ''}`,
      value: hours(eligibility.standardAllowance),
    },
    { label: 'Hours in your saved draft', value: hours(eligibility.scheduledHours) },
    { label: 'Proposed course hours', value: hours(eligibility.proposedHours) },
    { label: 'Maximum total hours', value: hours(eligibility.maximumTotalHours) },
    { label: 'Extra hours approved', value: hours(request.requestedHours) },
    ...(request.courses ?? []).map((course) => ({
      label: (
        <>
          <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13, mr: 0.75 }}>
            {course.code}
          </Box>
          {course.name} · {course.isRepeated ? 'repeated' : 'new'}, {hours(course.requestedHours)} ×{' '}
          {formatMoney(course.pricePerHour)}
        </>
      ),
      value: formatMoney(course.subtotal),
      mono: true,
      key: `course-${course.course}`,
    })),
    {
      label: 'Graduating within one year (Advisor declaration, not verified)',
      value: request.isGraduatingWithinOneYear ? 'Yes' : 'No',
    },
    { label: "Coordinator's note", value: request.responseNote || '—' },
  ];

  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
            Why these hours cost {formatMoney(request.totalCost)}
          </Typography>
          <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25, mb: 1 }}>
            {term}
            {request.advisor?.fullName ? ` · requested by ${request.advisor.fullName}` : ''}
            {request.coordinator?.fullName ? ` · approved by ${request.coordinator.fullName}` : ''}
          </Typography>
        </Box>
        <Button
          component={RouterLink}
          to={`/approved-extra-hours/${request._id}`}
          variant="outlined"
          size="small"
        >
          Full details
        </Button>
      </Box>
      <Box
        sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}
      >
        {rows.map((row) => (
          <Box
            key={row.key ?? row.label}
            sx={{
              flex: '1 0 auto',
              maxHeight: 64,
              minHeight: 38,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 2,
              borderTop: rowRule,
              fontSize: 14,
            }}
          >
            <Box component="span" sx={{ minWidth: 0 }}>
              {row.label}
            </Box>
            <Box
              component="b"
              sx={{
                textAlign: 'right',
                fontWeight: 600,
                ...(row.mono && { fontFamily: monoFamily, fontSize: 13 }),
              }}
            >
              {row.value}
            </Box>
          </Box>
        ))}
      </Box>
    </Panel>
  );
}
