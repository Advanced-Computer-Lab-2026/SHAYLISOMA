import TextField from '@mui/material/TextField';
import { useState } from 'react';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';
import { schedulesApi } from '../api';

/**
 * REQ-82: reopen a processed advising schedule with a required reason, through the same endpoint
 * the builder uses. The server checks that it is processed, that the version is current and that
 * the reason is not empty, moves it back to an editable draft and keeps the reason in the history.
 * `version` is the draft version on screen; without it the current one is read first.
 */
export default function ReopenScheduleDialog({ open, studentId, name, version, onClose, onDone }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const missing = touched && !reason.trim();

  function close() {
    if (busy) return;
    setReason('');
    setTouched(false);
    onClose();
  }

  async function reopen() {
    setTouched(true);
    if (!reason.trim() || busy) return;
    setBusy(true);
    try {
      const current = version ?? (await schedulesApi.advising(studentId)).data?.schedule?.version;
      const response = await schedulesApi.reopenAdvising(studentId, current, reason.trim());
      toast.success(response.message ?? `${name ?? 'The'} schedule reopened`);
      setReason('');
      setTouched(false);
      onDone?.();
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormDialog
      open={open}
      title={name ? `Reopen ${name}'s schedule?` : 'Reopen this schedule?'}
      description="It goes back to a draft and is hidden from the student until it is ready again. The reason is kept in the schedule history."
      submitLabel="Reopen"
      loading={busy}
      onSubmit={reopen}
      onClose={close}
    >
      <TextField
        label="Reason"
        required
        multiline
        minRows={2}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        error={missing}
        helperText={
          missing ? 'Give a reason for reopening the schedule' : 'For example: wrong lab group'
        }
        slotProps={{ htmlInput: { maxLength: 1000 } }}
        autoFocus
      />
    </FormDialog>
  );
}
