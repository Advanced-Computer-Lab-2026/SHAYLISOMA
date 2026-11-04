import { useRef, useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useToast } from '../../../hooks/useToast';
import { slotChangeRequestsApi } from '../api';

// REQ-48: staff confirm explicitly; the server revalidates every selected group.
export default function SlotChangeDecisionForm({ requestId, alternatives, canApprove, onChanged }) {
  const [replacementSlot, setReplacementSlot] = useState('');
  const [responseNote, setResponseNote] = useState('');
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const submitting = useRef(false);
  const toast = useToast();
  const selected = alternatives.find((slot) => slot._id === replacementSlot);

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    try {
      const body = { responseNote: responseNote.trim() };
      if (decision === 'approve') body.replacementSlot = replacementSlot;
      await slotChangeRequestsApi[decision](requestId, body);
      toast.success(`Slot-change request ${decision === 'approve' ? 'approved' : 'rejected'}`);
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      toast.error(error);
    } finally {
      setDecision(null);
      setSaving(false);
      submitting.current = false;
      onChanged();
    }
  }

  return (
    <Stack spacing={2}>
      <Typography variant="h6" component="h2">
        Process Pending request
      </Typography>
      {!canApprove && (
        <Alert severity="info">
          Approval requires the original slot in the current unprocessed schedule, Ready for Student
          Review. You can still reject this Pending request.
        </Alert>
      )}
      <TextField
        select
        fullWidth
        label="Replacement group"
        value={replacementSlot}
        onChange={(event) => setReplacementSlot(event.target.value)}
        disabled={!canApprove || saving}
        error={Boolean(errors.replacementSlot)}
        helperText={
          errors.replacementSlot ?? 'Choose a feasible alternative from the comparison above.'
        }
      >
        {alternatives.map((slot) => (
          <MenuItem key={slot._id} value={slot._id} disabled={!slot.isFeasible}>
            {slot.course.code} · Group {slot.groupNumber} · {slot.remainingCapacity} seats
            {!slot.isFeasible ? ` · ${slot.reasons.join(' ')}` : ''}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        fullWidth
        multiline
        minRows={2}
        label="Response note (optional)"
        value={responseNote}
        onChange={(event) => setResponseNote(event.target.value)}
        disabled={saving}
        error={Boolean(errors.responseNote)}
        helperText={errors.responseNote ?? 'Up to 2,000 characters.'}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
      <Stack direction="row" spacing={1}>
        <Button
          variant="contained"
          disabled={saving || !canApprove || !selected?.isFeasible}
          onClick={() => setDecision('approve')}
        >
          Approve
        </Button>
        <Button disabled={saving} onClick={() => setDecision('reject')}>
          Reject
        </Button>
      </Stack>
      <ConfirmDialog
        open={Boolean(decision)}
        title={
          decision === 'approve' ? 'Approve this slot change?' : 'Reject this slot-change request?'
        }
        message={
          decision === 'approve'
            ? `Move the student to group ${selected?.groupNumber}. The schedule and both seat counts will change together.`
            : 'The request will be Rejected. The schedule and seat counts will remain unchanged.'
        }
        confirmLabel={decision === 'approve' ? 'Approve request' : 'Reject request'}
        loading={saving}
        onConfirm={submit}
        onClose={() => setDecision(null)}
      />
    </Stack>
  );
}
