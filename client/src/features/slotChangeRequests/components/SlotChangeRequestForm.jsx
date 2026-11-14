import { useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import { requestFormErrors } from '../requestForm';
import SlotSummary from './SlotSummary';

// REQ-40
export default function SlotChangeRequestForm({ options, onSubmitted, onRecheck }) {
  const [originalSlot, setOriginalSlot] = useState('');
  const [preferenceNote, setPreferenceNote] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [scope, shake] = useShake();
  const toast = useToast();
  const slots = options.slots ?? [];

  async function submit(event) {
    event.preventDefault();
    if (submitting.current || !options.canSubmit) return;
    const fields = { originalSlot, preferenceNote };
    const fieldErrors = requestFormErrors(fields, slots);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) {
      shake();
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await slotChangeRequestsApi.create({ originalSlot, preferenceNote: preferenceNote.trim() });
      toast.success('Slot-change request submitted');
      setOriginalSlot('');
      setPreferenceNote('');
      onSubmitted();
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      toast.error(error);
      shake();
      onRecheck();
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent>
        <Box component="form" ref={scope} onSubmit={submit} noValidate>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              Submit a slot-change request
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Request a change to one assigned slot. Your assigned schedule stays unchanged when you
              submit.
            </Typography>
            {options.term?.advisingDeadline && (
              <Typography variant="body2">
                Advising deadline: {formatDateTime(options.term.advisingDeadline)} (Cairo)
              </Typography>
            )}
            {!options.canSubmit && <Alert severity="info">{options.reason}</Alert>}
            {options.canSubmit && (
              <>
                <TextField
                  select
                  required
                  fullWidth
                  label="Assigned slot"
                  value={originalSlot}
                  onChange={(event) => {
                    setOriginalSlot(event.target.value);
                    setErrors({});
                  }}
                  disabled={saving}
                  error={Boolean(errors.originalSlot)}
                  helperText={
                    errors.originalSlot ?? 'Choose your current lecture, tutorial or lab group.'
                  }
                >
                  {slots.map((slot) => (
                    <MenuItem key={slot._id} value={slot._id}>
                      {slot.course.code} · {labelFor(slot.type)} · Group {slot.groupNumber}
                    </MenuItem>
                  ))}
                </TextField>
                {originalSlot && (
                  <SlotSummary slot={slots.find((slot) => slot._id === originalSlot)} />
                )}
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  label="Preference note (optional)"
                  value={preferenceNote}
                  onChange={(event) => {
                    setPreferenceNote(event.target.value);
                    setErrors({});
                  }}
                  disabled={saving}
                  error={Boolean(errors.preferenceNote)}
                  helperText={
                    errors.preferenceNote ??
                    'Up to 2,000 characters. You may mention a preferred group or day.'
                  }
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                />
              </>
            )}
            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                type="submit"
                variant="contained"
                loading={saving}
                disabled={!options.canSubmit || saving}
              >
                Submit request
              </Button>
            </Box>
          </Stack>
        </Box>
      </CardContent>
    </Card>
  );
}
