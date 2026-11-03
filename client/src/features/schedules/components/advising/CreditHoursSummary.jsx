import AddCircleOutlineRounded from '@mui/icons-material/AddCircleOutlineRounded';
import ChecklistRounded from '@mui/icons-material/ChecklistRounded';
import HourglassBottomRounded from '@mui/icons-material/HourglassBottomRounded';
import RuleRounded from '@mui/icons-material/RuleRounded';
import Box from '@mui/material/Box';
import StatCard from '../../../../components/common/StatCard';

/**
 * REQ-73: the selected, allowed, extra and remaining credit hours while the draft is built.
 * `selected` follows the advisor's picks live (before saving); `allowed` and `extra` come from
 * the server (REQ-59 allowance, active extra hours from REQ-91/92).
 */
export default function CreditHoursSummary({
  selected,
  allowed,
  extra = 0,
  isOnProbation,
  semester,
}) {
  const hasAllowance = allowed !== null && allowed !== undefined;
  const limit = hasAllowance ? allowed + extra : null;
  const remaining = hasAllowance ? limit - selected : null;
  const over = remaining !== null && remaining < 0;

  return (
    <Box
      component="section"
      aria-label="Credit hours"
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
      }}
    >
      <StatCard
        icon={ChecklistRounded}
        tone="live"
        label="Selected"
        value={selected}
        suffix={hasAllowance ? `/ ${limit}` : undefined}
        progress={hasAllowance && limit > 0 ? selected / limit : undefined}
        sub="Every course in the draft"
      />
      <StatCard
        icon={RuleRounded}
        label="Allowed"
        value={hasAllowance ? allowed : '—'}
        sub={
          !hasAllowance
            ? 'No allowance before semester 3'
            : isOnProbation
              ? `Probation: 25% fewer hours (semester ${semester})`
              : `Standard for semester ${semester}`
        }
      />
      <StatCard
        icon={AddCircleOutlineRounded}
        label="Extra"
        value={extra}
        sub={
          isOnProbation
            ? 'Probation students cannot get extra hours'
            : 'Approved extra hours, once paid or deferred'
        }
      />
      <StatCard
        icon={HourglassBottomRounded}
        tone={over ? 'red' : remaining === 0 ? 'orange' : 'green'}
        label="Remaining"
        value={!hasAllowance ? '—' : over ? `Over by ${-remaining}` : remaining}
        sub={
          !hasAllowance
            ? '—'
            : over
              ? 'Remove courses before saving'
              : remaining === 0
                ? 'No hours left for more courses'
                : 'Hours left for more courses'
        }
      />
    </Box>
  );
}
