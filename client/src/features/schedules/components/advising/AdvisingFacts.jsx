import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { liquid, radius } from '../../../../theme/tokens';
import { formatShortDateTime } from '../../../../utils/format';

// REQ-59: what each advising reason means (the rules from the requirements sheet)
const REASON_HELP = {
  PROBATION: 'GPA is 3.70 or above on the GUC scale (lower is better).',
  MORE_THAN_TWO_FAILED: 'Failed more than two courses in one season.',
  UNATTENDED_COURSES: 'Has courses marked as unattended.',
  UNDECLARED_MAJOR: 'Has not declared a CS or DMET major yet.',
  TRANSFER: 'Transferred from another major or university.',
};

function semestersLabel({ fromSemester, toSemester }) {
  if (fromSemester === null) return '';
  if (toSemester === null) return `semesters ${fromSemester} and above`;
  return fromSemester === toSemester
    ? `semester ${fromSemester}`
    : `semesters ${fromSemester}–${toSemester}`;
}

// One fact: a small label with an info button, the value large, one short line under it.
// The long explanation sits in the tooltip so the four facts can be read at a glance.
function Fact({ label, help, value, sub }) {
  return (
    <Box
      sx={{
        ...liquid.tile,
        borderRadius: `${radius.tile}px`,
        p: 2,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, minHeight: 24 }}>
        <Typography variant="overline" component="h3" sx={{ lineHeight: 1.2 }}>
          {label}
        </Typography>
        {help && (
          <Tooltip title={help} arrow>
            <IconButton size="small" aria-label={`About ${label.toLowerCase()}: ${help}`}>
              <InfoOutlined sx={{ fontSize: 16, color: 'text.secondary' }} />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      <Box sx={{ minHeight: 30, display: 'flex', alignItems: 'center', minWidth: 0 }}>{value}</Box>
      {sub && (
        <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {sub}
        </Typography>
      )}
    </Box>
  );
}

const bigValue = { fontSize: 20, fontWeight: 600, lineHeight: 1.2, overflowWrap: 'anywhere' };

/**
 * REQ-59: an advising student's advising reason, system-calculated credit-hour allowance,
 * schedule status and bachelor-project eligibility, as one row of four facts.
 * `summary` is the GET /advising-schedules/:id/summary payload. Read only.
 */
export default function AdvisingFacts({ summary }) {
  const { student, advisingReason, creditHourAllowance: allowance, scheduleStatus } = summary;
  const bachelor = summary.bachelorProject;
  const hasAllowance = allowance.allowed !== null && allowance.allowed !== undefined;

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(0, 1fr))',
            lg: 'repeat(4, minmax(0, 1fr))',
          },
        }}
      >
        <Fact
          label="Advising reason"
          help={REASON_HELP[advisingReason]}
          value={<Typography sx={bigValue}>{labelFor(advisingReason) || '—'}</Typography>}
          sub={
            <Box
              component="span"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
            >
              <StatusChip status={student.academicStanding} size="small" />
              <Typography variant="mono" component="span">
                GPA {student.gpa ?? '—'}
              </Typography>
            </Box>
          }
        />

        <Fact
          label="Credit-hour allowance"
          help={
            !hasAllowance
              ? 'Students get an allowance from semester 3.'
              : allowance.isOnProbation
                ? `Probation: 25% fewer than the standard ${allowance.standard} for ${semestersLabel(allowance)}, rounded up. No extra hours can be added.`
                : `Standard for ${semestersLabel(allowance)}. More needs approved extra hours, never above 34 in total.`
          }
          value={
            <Typography sx={bigValue}>
              {hasAllowance ? `${allowance.allowed} hours` : '—'}
            </Typography>
          }
          sub={
            !hasAllowance
              ? 'None before semester 3'
              : allowance.isOnProbation
                ? `Probation: reduced from ${allowance.standard}`
                : 'Calculated by the system'
          }
        />

        <Fact
          label="Schedule status"
          help="Set automatically from the draft, approvals, payment choice and processing. It can't be chosen by hand."
          value={<StatusChip status={scheduleStatus.workflowStatus} />}
          sub={
            scheduleStatus.blockingStep
              ? `Waiting on: ${scheduleStatus.blockingStep}`
              : scheduleStatus.updatedAt
                ? `Updated ${formatShortDateTime(scheduleStatus.updatedAt)}`
                : null
          }
        />

        <Fact
          label="Bachelor project"
          help={bachelor.explanation}
          value={
            <StatusChip
              status={bachelor.isEligible ? 'APPROVED' : 'REJECTED'}
              label={bachelor.isEligible ? 'Eligible' : 'Not eligible'}
            />
          }
          sub={`Semesters 1–6: ${bachelor.completedCount} of ${bachelor.requiredCount} courses`}
        />
      </Box>

      {bachelor.english?.length > 0 && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 1,
            rowGap: 0.75,
          }}
        >
          <Typography variant="body2" sx={{ color: 'text.secondary', mr: 0.5 }}>
            English courses for the bachelor project, including RPW:
          </Typography>
          {bachelor.english.map((course) => (
            <Tooltip key={course.code} title={course.name}>
              <span>
                <StatusChip
                  status={course.isComplete ? 'COMPLETED' : 'NOT_STARTED'}
                  label={`${course.code} · ${course.isComplete ? 'Complete' : 'Not complete'}`}
                  size="small"
                />
              </span>
            </Tooltip>
          ))}
        </Box>
      )}
    </Box>
  );
}
