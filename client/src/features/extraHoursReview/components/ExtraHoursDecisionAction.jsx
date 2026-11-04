import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { extraHoursReviewApi } from '../api';
import { canRecordDecision, decisionNoteError } from '../coordinatorDecision';

// REQ-87: same decision endpoint and dialog, now available from the existing request details.
export default function ExtraHoursDecisionAction({ request, onDecided }) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState('APPROVED');
  const [responseNote, setResponseNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const toast = useToast();
  const [scope, shake] = useShake();

  async function submit() {
    const noteError = decisionNoteError(responseNote);
    if (noteError) {
      setErrors({ responseNote: noteError });
      shake();
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      const result = await extraHoursReviewApi.decide(request._id, {
        decision,
        responseNote: responseNote.trim(),
      });
      toast.success(result.message);
      setOpen(false);
      onDecided();
    } catch (error) {
      setErrors({ ...error.fieldErrors, form: error.message });
      toast.error(error);
      shake();
    } finally {
      setSaving(false);
    }
  }

  if (!canRecordDecision(request)) return null;
  return (
    <>
      <Button variant="contained" onClick={() => setOpen(true)}>
        Record decision
      </Button>
      <FormDialog
        open={open}
        title="Record Coordinator decision"
        submitLabel="Confirm decision"
        loading={saving}
        onClose={() => setOpen(false)}
        onSubmit={submit}
        description="Approval rechecks eligibility and itemized cost. The student can then view the approved request; approval does not activate hours or add courses."
      >
        <Box ref={scope} sx={{ display: 'grid', gap: 2 }}>
          {errors.form && <Alert severity="error">{errors.form}</Alert>}
          <TextField
            select
            label="Decision"
            value={decision}
            disabled={saving}
            onChange={(event) => setDecision(event.target.value)}
          >
            <MenuItem value="APPROVED">Approve</MenuItem>
            <MenuItem value="REJECTED">Reject</MenuItem>
          </TextField>
          <TextField
            label="Response note"
            multiline
            minRows={3}
            value={responseNote}
            disabled={saving}
            error={Boolean(errors.responseNote)}
            helperText={errors.responseNote || 'Required, up to 2,000 characters'}
            onChange={(event) => setResponseNote(event.target.value)}
          />
        </Box>
      </FormDialog>
    </>
  );
}
