import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import RadioButtonUncheckedRounded from '@mui/icons-material/RadioButtonUncheckedRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../../components/common/DetailsCard';
import ErrorState from '../../../../components/common/ErrorState';
import LoadingState from '../../../../components/common/LoadingState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { useFetch } from '../../../../hooks/useFetch';
import { formatDateTime } from '../../../../utils/format';
import { schedulesApi } from '../../api';

const Caption = ({ children }) => (
  <Typography
    component="span"
    variant="body2"
    sx={{ display: 'block', color: 'text.secondary', fontWeight: 400, mt: 0.25 }}
  >
    {children}
  </Typography>
);

function semestersLabel({ fromSemester, toSemester }) {
  if (fromSemester === null) return '';
  if (toSemester === null) return `semesters ${fromSemester} and above`;
  return fromSemester === toSemester
    ? `semester ${fromSemester}`
    : `semesters ${fromSemester}–${toSemester}`;
}

/**
 * REQ-59: an advising student's advising reason, system-calculated credit-hour allowance,
 * schedule status and bachelor-project eligibility. Read only (Advisor, Coordinator, Administrator).
 */
export default function AdvisingSummaryCard({ studentId }) {
  const { data, loading, error, reload } = useFetch(
    () => schedulesApi.advisingSummary(studentId),
    [studentId],
  );

  if (loading && !data) {
    return (
      <Card sx={{ p: 2.5 }}>
        <LoadingState variant="details" rows={5} />
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <ErrorState title="We couldn't load the advising summary" error={error} onRetry={reload} />
      </Card>
    );
  }

  const { student, advisingReason, creditHourAllowance: allowance, scheduleStatus } = data;
  const bachelor = data.bachelorProject;

  return (
    <DetailsCard
      title="Advising summary"
      columns={2}
      items={[
        { label: 'Advising reason', value: labelFor(advisingReason) },
        {
          label: 'Academic standing',
          value: (
            <>
              <StatusChip status={student.academicStanding} size="small" />
              <Caption>
                GPA{' '}
                <Typography component="span" variant="mono">
                  {student.gpa ?? '—'}
                </Typography>{' '}
                on the GUC scale (probation is 3.70 or above)
              </Caption>
            </>
          ),
        },
        {
          label: 'Credit-hour allowance (system-calculated)',
          value:
            allowance.allowed === null ? (
              'No allowance before semester 3'
            ) : (
              <>
                {allowance.allowed} credit hours
                <Caption>
                  {allowance.isOnProbation
                    ? `Probation: 25% fewer than the standard ${allowance.standard} for ${semestersLabel(allowance)}, rounded up. No extra hours can be added.`
                    : `Standard for ${semestersLabel(allowance)}. More needs approved extra hours (never above 34 in total).`}
                </Caption>
              </>
            ),
        },
        {
          label: 'Schedule status',
          value: (
            <>
              <StatusChip status={scheduleStatus.workflowStatus} size="small" />
              <Caption>
                {scheduleStatus.blockingStep ? `Waiting on: ${scheduleStatus.blockingStep}. ` : ''}
                Updated {formatDateTime(scheduleStatus.updatedAt)}. Set automatically from completed
                actions.
              </Caption>
            </>
          ),
        },
        {
          label: 'Bachelor-project eligibility',
          fullWidth: true,
          value: (
            <>
              <StatusChip
                status={bachelor.isEligible ? 'APPROVED' : 'REJECTED'}
                label={bachelor.isEligible ? 'Eligible' : 'Not eligible'}
                size="small"
              />
              <Caption>{bachelor.explanation}</Caption>
            </>
          ),
        },
      ]}
    >
      <Box sx={{ mt: 2.5, display: 'grid', gap: 1 }}>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Semester 1–6 courses completed: {bachelor.completedCount} of {bachelor.requiredCount}.
          English courses (all required, including RPW):
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {bachelor.english.map((course) => (
            <Box
              key={course.code}
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
              title={course.name}
            >
              {course.isComplete ? (
                <CheckCircleRounded sx={{ fontSize: 16, color: 'success.main' }} />
              ) : (
                <RadioButtonUncheckedRounded sx={{ fontSize: 16, color: 'error.main' }} />
              )}
              <Typography variant="mono">{course.code}</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {course.isComplete ? 'complete' : 'not complete'}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </DetailsCard>
  );
}
