// Owner: Person 8 — REQ-79 (every validation issue), REQ-80 (Ready for Student Review),
// REQ-81 (process) and REQ-82 (reopen with a reason), with the step the schedule is at.
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../components/common/FormDialog';
import StatusChip from '../../../../components/common/StatusChip';
import { useToast } from '../../../../hooks/useToast';
import { schedulesApi } from '../../api';

const EDITABLE = ['NOT_STARTED', 'DRAFT', 'REOPENED'];
const PROCESSABLE = [
  'READY_FOR_STUDENT_REVIEW',
  'READY_TO_PROCESS',
  'DEFERRED_TO_NEXT_INSTALLMENT',
];
// REQ-81: what processing is waiting for in each blocked status
const WAITING_FOR = {
  CHANGE_REQUEST_PENDING: 'A slot-change request is pending. Decide it before processing.',
  PENDING_APPROVAL: 'A request is waiting for coordinator approval.',
  AWAITING_PAYMENT_CHOICE: 'The student hasn’t chosen how to pay for the extra hours yet.',
};

export default function ScheduleReviewCard({ studentId, data, validation, onChanged }) {
  const toast = useToast();
  const [dialog, setDialog] = useState(null); // 'ready' | 'process' | 'reopen'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const status = data?.student?.studentProfile?.workflowStatus;
  const schedule = data?.schedule;
  const processed = Boolean(schedule?.processedAt);
  const issues = validation?.issues ?? [];
  const deadlineLock = data?.lock && EDITABLE.includes(status) ? data.lock : null;

  async function act(request, success) {
    setBusy(true);
    try {
      const response = await request();
      toast.success(response.message ?? success);
      setDialog(null);
      setReason('');
      await onChanged();
    } catch (requestError) {
      toast.error(requestError.message);
      await onChanged();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <Stack
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', mb: 1.5, flexWrap: 'wrap' }}
          useFlexGap
        >
          <Typography variant="h6">Review and processing</Typography>
          {status && <StatusChip status={status} size="small" />}
        </Stack>

        {!processed && EDITABLE.includes(status) && (
          <>
            {issues.length === 0 ? (
              <Alert severity="success" icon={<CheckCircleRounded />}>
                No validation issues. The schedule can go to the student for review.
              </Alert>
            ) : (
              <>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Fix {issues.length === 1 ? 'this issue' : `these ${issues.length} issues`} before
                  sending the schedule to the student:
                </Typography>
                <List dense aria-label="Validation issues">
                  {issues.map((issue, index) => (
                    <ListItem key={`${issue.code}-${index}`} disableGutters>
                      <ListItemIcon sx={{ minWidth: 32, color: 'error.main' }}>
                        <ErrorOutlineRounded fontSize="small" />
                      </ListItemIcon>
                      <ListItemText primary={issue.message} />
                    </ListItem>
                  ))}
                </List>
              </>
            )}
            {deadlineLock && (
              <Alert severity="warning" sx={{ mt: 1.5 }}>
                {deadlineLock}
              </Alert>
            )}
            <Button
              variant="contained"
              sx={{ mt: 2 }}
              disabled={!validation?.canMarkReady || Boolean(deadlineLock)}
              onClick={() => setDialog('ready')}
            >
              Mark Ready for Student Review
            </Button>
          </>
        )}

        {!processed && PROCESSABLE.includes(status) && (
          <>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              The student can see this schedule read-only and may request slot changes. Process it
              to make it final.
            </Typography>
            <Button variant="contained" sx={{ mt: 2 }} onClick={() => setDialog('process')}>
              Process schedule
            </Button>
          </>
        )}

        {!processed && WAITING_FOR[status] && (
          <Alert severity="info">
            {WAITING_FOR[status]} The schedule can be processed after that.
          </Alert>
        )}

        {processed && (
          <>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              This schedule is final. Reopen it to make changes; it is hidden from the student until
              it is marked Ready for Student Review again.
            </Typography>
            <Button
              variant="outlined"
              color="error"
              sx={{ mt: 2 }}
              onClick={() => setDialog('reopen')}
            >
              Reopen schedule
            </Button>
          </>
        )}
      </CardContent>

      <ConfirmDialog
        open={dialog === 'ready'}
        title="Send the schedule to the student?"
        message="The student will see it read-only and can request slot changes before it is processed. You can't edit it while it is with them."
        confirmLabel="Mark ready"
        loading={busy}
        onConfirm={() =>
          act(
            () => schedulesApi.markAdvisingReady(studentId, schedule.version),
            'Sent to the student',
          )
        }
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'process'}
        title="Process this schedule?"
        message="This finalises the schedule. The student can download it and can no longer request slot changes."
        confirmLabel="Process"
        loading={busy}
        onConfirm={() =>
          act(() => schedulesApi.processAdvising(studentId, schedule.version), 'Schedule processed')
        }
        onClose={() => setDialog(null)}
      />
      <FormDialog
        open={dialog === 'reopen'}
        title="Reopen this schedule?"
        description="It goes back to a draft and is hidden from the student until it is ready again. The reason is kept in the schedule history."
        submitLabel="Reopen"
        loading={busy}
        onSubmit={() => {
          if (!reason.trim()) return;
          act(
            () => schedulesApi.reopenAdvising(studentId, schedule.version, reason.trim()),
            'Schedule reopened',
          );
        }}
        onClose={() => setDialog(null)}
      >
        <TextField
          label="Reason"
          required
          multiline
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={dialog === 'reopen' && reason.length > 0 && !reason.trim()}
          helperText="For example: wrong lab group"
          autoFocus
        />
      </FormDialog>
    </Card>
  );
}
