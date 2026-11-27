import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { Panel, PillTabs } from '../../../../components/layout/surfaces';
import { labelFor } from '../../../../constants/labels';
import { BACHELOR_LIMITS } from './bachelorLimits.js';

const COMPANION_RULE =
  'With the project the student may take up to four courses: two shared spots for core courses and electives, plus two spots for humanities. Humanities are German courses, Seminar, Introduction to Management and Project Management. These courses count as extra hours and follow the extra-hours approval and payment flow.';

const SEASONS = [
  { value: '', label: 'Off' },
  { value: 'WINTER', label: labelFor('WINTER') },
  { value: 'SPRING', label: labelFor('SPRING') },
];

// One limit as a chip; past the limit it turns red and says "over", so colour is never the only sign
function LimitChip({ label, value, limit }) {
  const over = value > limit;
  return (
    <StatusChip
      status={over ? 'REJECTED' : 'NOT_STARTED'}
      label={`${label} ${value}/${limit}${over ? ' · over' : ''}`}
      size="small"
    />
  );
}

/**
 * REQ-60: add the bachelor project to an eligible student's draft and choose Winter or Spring.
 * Sits in the schedule builder next to the checks; a choice is saved straight away by `onChange`.
 * Eligibility is REQ-59's rule, and the server checks it again on every save.
 * `blockedReason` explains why the choice can't be changed right now (it is then read only).
 */
export default function BachelorProjectCard({
  eligibility,
  season = '',
  onChange,
  counts,
  readOnly = false,
  busy = false,
  blockedReason = null,
  companionHours = 0,
  extraHours = 0,
  isOnProbation = false,
}) {
  const isEligible = Boolean(eligibility?.isEligible);
  // REQ-60: the courses with the project count as extra hours (REQ-83–92). The server blocks
  // sending and processing until they are covered; this says so where the project is chosen.
  const extraNeeded = season && companionHours > 0;
  const extraCovered = extraNeeded && !isOnProbation && extraHours >= companionHours;
  // REQ-60: the draft must already fit the companion limits before the project can be added,
  // so say what to remove instead of letting the save fail
  const extra = {
    total: counts.total - BACHELOR_LIMITS.total,
    core: counts.core - BACHELOR_LIMITS.core,
    humanities: counts.humanities - BACHELOR_LIMITS.humanities,
  };
  const tooMany = [
    extra.core > 0 && `${extra.core} core or elective course${extra.core === 1 ? '' : 's'}`,
    extra.humanities > 0 &&
      `${extra.humanities} humanities course${extra.humanities === 1 ? '' : 's'}`,
    extra.core <= 0 &&
      extra.humanities <= 0 &&
      extra.total > 0 &&
      `${extra.total} course${extra.total === 1 ? '' : 's'}`,
  ].filter(Boolean);
  const limitReason =
    !season && tooMany.length
      ? `To add the project, remove ${tooMany.join(' and ')} first. With it the draft may hold ${BACHELOR_LIMITS.total} courses: ${BACHELOR_LIMITS.core} core or elective courses and ${BACHELOR_LIMITS.humanities} humanities.`
      : null;
  const reason = blockedReason ?? limitReason;
  // A not-eligible student can still have the project removed if it was saved earlier
  const canChoose = !readOnly && !reason && (isEligible || Boolean(season));
  const help = [eligibility?.explanation, COMPANION_RULE].filter(Boolean).join(' ');

  return (
    <Panel aria-label="Bachelor project" sx={{ p: '16px 18px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography component="h2" sx={{ fontSize: 13, fontWeight: 600 }}>
          Bachelor project
        </Typography>
        <Tooltip title={help} arrow>
          <IconButton size="small" aria-label={`About the bachelor project: ${help}`}>
            <InfoOutlined sx={{ fontSize: 16, color: 'text.secondary' }} />
          </IconButton>
        </Tooltip>
        {eligibility && (
          <Box sx={{ ml: 'auto' }}>
            <StatusChip
              status={isEligible ? 'APPROVED' : 'REJECTED'}
              label={isEligible ? 'Eligible' : 'Not eligible'}
              size="small"
            />
          </Box>
        )}
      </Box>

      {!eligibility ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
          Eligibility could not be loaded.
        </Typography>
      ) : !isEligible && !season ? (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
          {eligibility.explanation}
        </Typography>
      ) : (
        <>
          {/* What the saved draft holds right now, so adding or removing it is plain to see */}
          <Box sx={{ mt: 1 }} aria-live="polite">
            <StatusChip
              status={season ? 'COMPLETED' : 'NOT_STARTED'}
              label={season ? `In the draft · ${labelFor(season)}` : 'Not in the draft'}
              size="small"
            />
          </Box>
          {canChoose && (
            <PillTabs
              label="Bachelor project season"
              value={season}
              onChange={(value) => {
                if (!busy && value !== season) onChange(value);
              }}
              items={SEASONS}
              sx={{ mt: 1, opacity: busy ? 0.6 : 1 }}
            />
          )}
        </>
      )}

      {reason && !readOnly && (isEligible || season) && (
        <Typography variant="body2" sx={{ color: 'warning.main', mt: 0.75 }}>
          {reason}
        </Typography>
      )}

      {/* The limits show before a season is chosen too, so a breach is seen before saving */}
      {(season || isEligible) && (
        <>
          {!isEligible && (
            <Typography variant="body2" sx={{ color: 'error.main', mt: 1 }}>
              The student is no longer eligible. Remove the project or check the transcript.
            </Typography>
          )}
          {!season && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.25 }}>
              Limits if the project is added:
            </Typography>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: season ? 1.25 : 0.5 }}>
            <LimitChip label="Courses" value={counts.total} limit={BACHELOR_LIMITS.total} />
            <LimitChip
              label="Core and electives"
              value={counts.core}
              limit={BACHELOR_LIMITS.core}
            />
            <LimitChip
              label="Humanities"
              value={counts.humanities}
              limit={BACHELOR_LIMITS.humanities}
            />
          </Box>
        </>
      )}

      {extraNeeded && (
        <Box sx={{ mt: 1.25 }}>
          <StatusChip
            status={extraCovered ? 'COMPLETED' : 'PENDING'}
            label={`Extra hours ${Math.min(extraHours, companionHours)}/${companionHours}${extraCovered ? ' · covered' : ''}`}
            size="small"
          />
          {!extraCovered && (
            <Typography variant="body2" sx={{ color: 'warning.main', mt: 0.75 }}>
              {isOnProbation
                ? 'Courses taken with the project count as extra hours, and probation students cannot get extra hours. Remove the courses or the project.'
                : `Courses taken with the project count as extra hours: ${companionHours} needed, ${extraHours} approved and paid or deferred. Request the extra hours before sending the schedule.`}
            </Typography>
          )}
        </Box>
      )}
    </Panel>
  );
}
