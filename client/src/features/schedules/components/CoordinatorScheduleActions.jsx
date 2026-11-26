import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { Panel } from '../../../components/layout/surfaces';
import { ADVISING_WORKFLOW_STATUSES as S } from '../../../constants/enums';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { schedulesApi } from '../api';
import ReopenScheduleDialog from './ReopenScheduleDialog';

const PROCESSABLE = [
  S.READY_FOR_STUDENT_REVIEW,
  S.READY_TO_PROCESS,
  S.DEFERRED_TO_NEXT_INSTALLMENT,
];
// REQ-81: what processing waits for in each blocked status (the server refuses with the same)
const WAITING_FOR = {
  [S.CHANGE_REQUEST_PENDING]:
    'A slot-change request is pending. Approve or reject it before processing the schedule.',
  [S.PENDING_APPROVAL]: 'A request is waiting for approval. Processing is available after it.',
  [S.AWAITING_PAYMENT_CHOICE]:
    'The student hasn’t chosen how to pay for the extra hours yet. Processing is available after that.',
};
const builder = (id) => `/advising-schedules/${id}`;

/**
 * REQ-80–82 for the Coordinator, on a student's read-only schedule: one next step for the
 * schedule's status, and why when it can't be taken. The timetable stays read-only; editing
 * happens in the existing builder, and Process / Reopen call the same endpoints it does. The
 * checks come from the existing validation endpoint (REQ-79), so nothing is decided here that the
 * server does not decide again.
 */
export default function CoordinatorScheduleActions({ studentId, student, schedule, onChanged }) {
  const toast = useToast();
  const status = student?.studentProfile?.workflowStatus;
  const name = student?.fullName?.split(' ')[0];
  const hasDraft = Boolean(schedule);
  // Only a schedule in a processing state needs the checks; the others are decided by status
  const needsChecks = hasDraft && !schedule.processedAt && PROCESSABLE.includes(status);
  const checks = useFetch(
    () => (needsChecks ? schedulesApi.advisingValidation(studentId) : { data: null }),
    [studentId, needsChecks, schedule?.version],
  );
  const [dialog, setDialog] = useState(null); // 'process' | 'reopen'
  const [busy, setBusy] = useState(false);

  // REQ-81: processing is offered only when nothing blocks it: no validation issue and no open
  // slot-change request (the server checks both again when the button is pressed)
  const issues = checks.data?.issues ?? [];
  const blockers = checks.data?.processBlockers ?? [];
  const reasons = [...new Set([...blockers, ...issues.map((issue) => issue.message)])];
  const canProcess = needsChecks && Boolean(checks.data) && reasons.length === 0;

  async function process() {
    setBusy(true);
    try {
      const response = await schedulesApi.processAdvising(
        studentId,
        checks.data?.version ?? schedule.version,
      );
      toast.success(response.message ?? 'Schedule processed');
      setDialog(null);
      onChanged?.();
    } catch (error) {
      // e.g. a slot-change request arrived meanwhile: the server says why, and the checks reload
      toast.error(error);
      setDialog(null);
      checks.reload();
    } finally {
      setBusy(false);
    }
  }

  let title;
  let text;
  let action = null;
  let secondary = null;
  if (!hasDraft || status === S.NOT_STARTED) {
    title = 'No advising schedule yet';
    text = `Build ${name ? `${name}’s` : 'the'} schedule in the schedule builder. The draft is created when it opens.`;
    action = (
      <Button variant="contained" component={RouterLink} to={`${builder(studentId)}?start=1`}>
        Build schedule
      </Button>
    );
  } else if (schedule.processedAt || status === S.PROCESSED) {
    title = 'Schedule processed';
    text =
      'The schedule is final: the student can view and download it, and can no longer request slot changes. Reopen it to make changes.';
    action = (
      <Button variant="outlined" onClick={() => setDialog('reopen')}>
        Reopen schedule
      </Button>
    );
  } else if ([S.DRAFT, S.REOPENED].includes(status)) {
    title = status === S.REOPENED ? 'Reopened for changes' : 'Draft in progress';
    text = 'Finish the draft in the schedule builder, then send it to the student for review.';
    action = (
      <Button variant="contained" component={RouterLink} to={builder(studentId)}>
        Continue editing
      </Button>
    );
  } else if (WAITING_FOR[status]) {
    title = 'Processing is waiting';
    text = WAITING_FOR[status];
    if (status === S.CHANGE_REQUEST_PENDING) {
      action = (
        <Button variant="contained" component={RouterLink} to="/advising-slot-change-requests">
          Decide change request
        </Button>
      );
    }
    secondary = (
      <Button component={RouterLink} to={builder(studentId)}>
        Open schedule builder
      </Button>
    );
  } else if (needsChecks) {
    title = canProcess ? 'Ready to process' : 'Processing unavailable';
    text = checks.loading
      ? 'Checking the schedule…'
      : checks.error
        ? 'The checks could not be loaded, so processing is not offered. Try again.'
        : canProcess
          ? 'Every check passed. Processing finalises the schedule for the student.'
          : `Fix ${reasons.length === 1 ? 'this' : `these ${reasons.length} issues`} before processing:`;
    action = checks.error ? (
      <Button variant="outlined" onClick={checks.reload}>
        Try again
      </Button>
    ) : (
      <Button
        variant="contained"
        disabled={!canProcess}
        loading={checks.loading}
        onClick={() => setDialog('process')}
      >
        Process schedule
      </Button>
    );
    if (!canProcess && !checks.loading && !checks.error) {
      secondary = (
        <Button component={RouterLink} to={builder(studentId)}>
          Open schedule builder
        </Button>
      );
    }
  } else {
    return null;
  }

  return (
    <Panel aria-label="Schedule actions" sx={{ p: { xs: 2, sm: '16px 22px' } }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        <Box sx={{ minWidth: 0, flex: '1 1 320px' }} role="status" aria-live="polite">
          <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
            {needsChecks && checks.loading && !checks.data ? (
              <Skeleton sx={{ maxWidth: 260 }} />
            ) : (
              text
            )}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
          {secondary}
          {action}
        </Box>
      </Box>
      {/* REQ-79/81: every reason processing is unavailable, each once */}
      {needsChecks && !canProcess && reasons.length > 0 && !checks.loading && (
        <Box
          component="ul"
          aria-label="Why processing is unavailable"
          sx={{
            m: 0,
            mt: 1.5,
            pt: 1.25,
            pl: 2.25,
            borderTop: rowRule,
            display: 'grid',
            gap: 0.5,
            fontSize: 13,
          }}
        >
          {reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </Box>
      )}

      <ConfirmDialog
        open={dialog === 'process'}
        title="Process this schedule?"
        message="This finalises the schedule. The student can download it and can no longer request slot changes."
        confirmLabel="Process"
        loading={busy}
        onConfirm={process}
        onClose={() => setDialog(null)}
      />
      <ReopenScheduleDialog
        open={dialog === 'reopen'}
        studentId={studentId}
        name={student?.fullName}
        version={schedule?.version}
        onClose={() => setDialog(null)}
        onDone={() => {
          setDialog(null);
          onChanged?.();
        }}
      />
    </Panel>
  );
}
