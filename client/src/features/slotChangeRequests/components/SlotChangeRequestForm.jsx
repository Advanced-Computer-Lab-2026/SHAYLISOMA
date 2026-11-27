import Autocomplete from '@mui/material/Autocomplete';
import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelFor } from '../../../constants/labels';
import { monoFamily, radius } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import { requestFormErrors } from '../requestForm';

const muted = 'text.secondary';
const errorText = { fontSize: 12.5, color: 'error.main', mt: 0.5 };

const meetingLine = (slot) =>
  (slot.meetings ?? [])
    .map(
      (meeting) =>
        `${labelFor(meeting.day).slice(0, 3)} ${meeting.startTime}${meeting.room ? ` · ${meeting.room}` : ''}`,
    )
    .join(', ');

// REQ-40
export default function SlotChangeRequestForm({
  options,
  isChecking,
  optionsError,
  onSubmitted,
  onRecheck,
  onSlotChange,
}) {
  const [originalSlot, setOriginalSlot] = useState('');
  const [preferenceNote, setPreferenceNote] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [scope, shake] = useShake();
  const toast = useToast();
  const slots = options.slots ?? [];
  const selectedSlot = slots.find((slot) => slot._id === originalSlot);
  const pickedSlot = selectedSlot?._id ?? '';
  const hasPendingRequest = selectedSlot?.hasPendingRequest ?? false;
  const isDisabled = saving || isChecking || Boolean(optionsError);

  const pick = (id) => {
    setOriginalSlot(id);
    setErrors({});
    onSlotChange?.(id);
  };

  async function submit(event) {
    event.preventDefault();
    if (submitting.current || isDisabled || !options.canSubmit || hasPendingRequest) return;
    const fields = { originalSlot: pickedSlot, preferenceNote };
    const fieldErrors = requestFormErrors(fields, slots);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) {
      shake();
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      await slotChangeRequestsApi.create({
        originalSlot: pickedSlot,
        preferenceNote: preferenceNote.trim(),
      });
      toast.success('Slot-change request submitted');
      setOriginalSlot('');
      setPreferenceNote('');
      onSlotChange?.('');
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
    <Box
      sx={{ display: 'grid', gap: 2 }}
      component="form"
      ref={scope}
      onSubmit={submit}
      noValidate
      aria-label="Submit a slot-change request"
      aria-busy={isChecking || saving}
    >
      {options.term?.advisingDeadline && (
        <Typography sx={{ fontSize: 13, mt: 0.75 }}>
          Advising deadline:{' '}
          <Box component="b" sx={{ color: 'text.primary' }}>
            {formatDateTime(options.term.advisingDeadline)}
          </Box>{' '}
          (Cairo)
        </Typography>
      )}

      {!options.canSubmit ? (
        <Box
          role="status"
          sx={{
            mt: 1.75,
            p: '12px 14px',
            borderRadius: `${radius.tile}px`,
            bgcolor: 'action.hover',
            fontSize: 13.5,
          }}
        >
          {options.reason}
        </Box>
      ) : (
        <>
          <Autocomplete
            options={slots}
            value={selectedSlot ?? null}
            disabled={isDisabled}
            onChange={(_event, slot) => pick(slot?._id ?? '')}
            getOptionKey={(slot) => slot._id}
            isOptionEqualToValue={(slot, value) => slot._id === value._id}
            getOptionLabel={(slot) =>
              [
                slot.course?.code,
                slot.course?.name,
                `${labelFor(slot.type)} ${slot.groupNumber}`,
                meetingLine(slot),
              ]
                .filter(Boolean)
                .join(' · ')
            }
            renderOption={({ key, ...props }, slot) => (
              <li key={key} {...props}>
                <Box sx={{ minWidth: 0, py: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {slot.course?.name || slot.course?.code} · {labelFor(slot.type)}{' '}
                    {slot.groupNumber}
                  </Typography>
                  <Typography variant="caption" sx={{ color: muted, fontFamily: monoFamily }}>
                    {slot.course?.code} · {meetingLine(slot)}
                  </Typography>
                </Box>
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Assigned class"
                placeholder="Search by course, group or day"
                required
                error={Boolean(errors.originalSlot)}
                helperText={errors.originalSlot}
              />
            )}
          />
          {hasPendingRequest && (
            <Typography role="status" sx={{ ...errorText, color: 'warning.main' }}>
              You already have a pending slot-change request for this class. Please wait for your
              advisor to review it.
            </Typography>
          )}

          <TextField
            id="slot-change-note"
            label="Preference note (optional)"
            fullWidth
            multiline
            minRows={2}
            placeholder="You may mention a preferred group or day."
            value={preferenceNote}
            onChange={(event) => {
              setPreferenceNote(event.target.value);
              setErrors({});
            }}
            disabled={saving || hasPendingRequest}
            error={Boolean(errors.preferenceNote)}
            helperText={errors.preferenceNote ?? 'Up to 2,000 characters.'}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            sx={{
              '& .MuiInputBase-root': { alignItems: 'flex-start' },
            }}
          />
        </>
      )}
      {optionsError && (
        <Box role="alert" sx={{ mt: 1 }}>
          <Typography variant="body2">Couldn’t refresh your assigned classes.</Typography>
          <Button color="inherit" size="small" disabled={isChecking} onClick={onRecheck}>
            Try again
          </Button>
        </Box>
      )}
      <Button
        type="submit"
        variant="contained"
        loading={saving}
        disabled={!options.canSubmit || isDisabled || hasPendingRequest}
        sx={{ justifySelf: { xs: 'stretch', sm: 'end' } }}
      >
        Send request
      </Button>
    </Box>
  );
}
