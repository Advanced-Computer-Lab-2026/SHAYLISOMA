import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import FormDialog from '../../../components/common/FormDialog';
import StatusChip from '../../../components/common/StatusChip';
import HistoryRail from '../../../components/common/HistoryRail';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { useToast } from '../../../hooks/useToast';
import { graduationApi } from '../api';

// REQ-110
// REQ-113: review never mounts the Advisor's editor or calls its options endpoint.
export default function PlanReview({ plan, isCoordinator, reload }) {
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  async function decide() {
    if (!note.trim() || note.trim().length > 3000) {
      setError({ fieldErrors: { responseNote: 'Enter a response note of 1–3,000 characters.' } });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await graduationApi.decidePlan(plan._id, {
        version: plan.version,
        decision,
        responseNote: note.trim(),
      });
      toast.success(
        decision === 'APPROVED' ? 'Graduation plan accepted' : 'Plan returned as a private draft',
      );
      setDecision(null);
      if (decision === 'REJECTED') navigate('/graduation-plans');
      else reload();
    } catch (e) {
      setError(e);
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }
  function open(value) {
    setDecision(value);
    setNote('');
    setError(null);
  }
  return (
    <Stack spacing={2}>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">
              {plan.studentDetails?.fullName ?? 'Student unavailable'}
            </Typography>
            <Typography variant="mono">{plan.studentDetails?.studentProfile?.studentId}</Typography>
            <Typography>
              Advisor: {plan.advisorDetails?.fullName} · {plan.advisorDetails?.email}
            </Typography>
            <StatusChip status={plan.status} />
            <Typography>
              Submitted {formatDateTime(plan.submittedAt)} · version {plan.version}
            </Typography>
            <PlanContent snapshot={plan} plan={plan} />
            {plan.status === 'ACCEPTED' && (
              <Alert severity="success">
                The Coordinator confirmed that the student can complete the remaining graduation
                requirements within one year.
              </Alert>
            )}
            {isCoordinator && plan.status === 'SUBMITTED' && (
              <Stack direction="row" spacing={1}>
                <Button variant="contained" disabled={busy} onClick={() => open('APPROVED')}>
                  Accept plan
                </Button>
                <Button disabled={busy} onClick={() => open('REJECTED')}>
                  Reject plan
                </Button>
              </Stack>
            )}
          </Stack>
        </CardContent>
      </Card>
      <PlanHistory plan={plan} />
      <FormDialog
        open={!!decision}
        title={decision === 'APPROVED' ? 'Accept graduation plan?' : 'Return plan for correction?'}
        submitLabel={decision === 'APPROVED' ? 'Accept plan' : 'Reject plan'}
        loading={busy}
        onClose={() => setDecision(null)}
        onSubmit={decide}
        description={
          decision === 'APPROVED'
            ? 'By accepting, you confirm that the student can complete the remaining graduation requirements within one year. Academic checks will run again before acceptance.'
            : 'Rejection returns this plan to its creating Advisor as a private editable draft. The submitted snapshot and your response remain in its history.'
        }
      >
        <TextField
          autoFocus
          multiline
          minRows={3}
          required
          label="Response note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={!!error?.fieldErrors?.responseNote}
          helperText={error?.fieldErrors?.responseNote}
        />
        {error?.message && (
          <Alert severity="error">
            {error.message}
            {error.errors?.map((e, i) => (
              <div key={i}>{e.message}</div>
            ))}
            <Button
              disabled={busy}
              onClick={() => {
                setDecision(null);
                reload();
              }}
            >
              Reload plan
            </Button>
          </Alert>
        )}
      </FormDialog>
    </Stack>
  );
}

function PlanContent({ snapshot, plan }) {
  const termLabel = (id) => {
    const term = plan.termDetails.find((t) => t._id === id);
    return term ? `${labelFor(term.season)} ${term.academicYear}` : id;
  };
  const exit = plan.exitExamDetails.find((e) => e._id === snapshot.exitExamRequest);
  return (
    <Stack spacing={1}>
      <Typography variant="h6">Planned courses</Typography>
      {snapshot.terms.map((id) => (
        <Typography key={id}>{termLabel(id)}</Typography>
      ))}
      {snapshot.items.length === 0 && (
        <Typography>No courses assigned in this snapshot.</Typography>
      )}
      {snapshot.items.map((item) => {
        const course = plan.courseDetails.find((c) => c._id === item.course);
        return (
          <Typography key={item.course} variant="body2">
            <Typography component="span" variant="mono">
              {course?.code ?? item.course}
            </Typography>{' '}
            · {course?.name} · {course?.creditHours ?? '—'} hours · {termLabel(item.term)}
          </Typography>
        );
      })}
      {exit && (
        <Typography>
          Exit exam: {exit.course?.code} · {labelFor(exit.status)} · {exit.responseNote}
        </Typography>
      )}
    </Stack>
  );
}

// REQ-113: earlier decisions and their submitted content survive draft edits and resubmission.
export function PlanHistory({ plan }) {
  if (!plan.reviews.length) return null;
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h6">Submission and decision history</Typography>
          <HistoryRail
            items={[...plan.reviews].reverse().map((review) => ({
              title: `Submission version ${review.submissionVersion} · ${labelFor(review.decision ?? 'SUBMITTED')}`,
              meta: `${formatDateTime(review.submittedAt)}${review.decidedAt ? ` · Decided ${formatDateTime(review.decidedAt)}` : ''}`,
              detail: review.responseNote,
              tone:
                review.decision === 'APPROVED'
                  ? 'success'
                  : review.decision === 'REJECTED'
                    ? 'error'
                    : 'warning',
            }))}
          />
          {[...plan.reviews].reverse().map((review) => (
            <Stack key={review.submissionVersion} spacing={1}>
              <Typography>
                Submission version {review.submissionVersion} · {formatDateTime(review.submittedAt)}
              </Typography>
              <PlanContent snapshot={review} plan={plan} />
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
