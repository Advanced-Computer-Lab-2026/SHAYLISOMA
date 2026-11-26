import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { InkPanel } from '../../../components/layout/surfaces';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelFor } from '../../../constants/labels';
import { displayFamily, monoFamily, palette, tones } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import { requestFormErrors } from '../requestForm';

const muted = 'rgba(255,255,255,.7)';
const step = { fontSize: 12.5, color: muted, mt: 1.75, mb: 0.75 };
const errorText = { fontSize: 12.5, color: '#FF9F9F', mt: 0.5 };

const meetingLine = (slot) =>
  (slot.meetings ?? [])
    .map(
      (meeting) =>
        `${labelFor(meeting.day).slice(0, 3)} ${meeting.startTime}${meeting.room ? ` · ${meeting.room}` : ''}`,
    )
    .join(', ');

// REQ-40
// The page's black focal panel (docs/approved-designs/SlotChanges): 1 · which class, 2 · a note.
// The student names the class to move; the advisor picks the replacement, so there is no
// "move it to" choice here. `onSlotChange` lets the page ring the picked class in the week.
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
    <InkPanel
      component="form"
      ref={scope}
      onSubmit={submit}
      noValidate
      aria-label="Submit a slot-change request"
      aria-busy={isChecking || saving}
    >
      <Typography sx={{ fontSize: 12.5, color: muted }}>New request</Typography>
      <Typography
        component="h2"
        sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 22, letterSpacing: '-0.03em' }}
      >
        Move a class
      </Typography>
      <Typography sx={{ fontSize: 13, color: muted, mt: 0.5 }}>
        Choose the class you want to move and tell your advisor what would work better.
      </Typography>
      {options.term?.advisingDeadline && (
        <Typography sx={{ fontSize: 13, mt: 0.75 }}>
          Advising deadline:{' '}
          <Box component="b" sx={{ color: palette.ember[500] }}>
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
            borderRadius: '14px',
            bgcolor: 'rgba(255,255,255,.08)',
            fontSize: 13.5,
          }}
        >
          {options.reason}
        </Box>
      ) : (
        <>
          <Typography id="slot-change-class" sx={step}>
            Assigned class
          </Typography>
          <RadioGroup
            value={pickedSlot}
            onChange={(_event, id) => pick(id)}
            aria-labelledby="slot-change-class"
            aria-required="true"
            aria-invalid={Boolean(errors.originalSlot)}
            aria-describedby="slot-change-class-help"
            sx={{
              maxHeight: 320,
              overflowY: 'auto',
              gap: 0.75,
            }}
          >
            {slots.map((slot) => {
              const on = slot._id === pickedSlot;
              return (
                <FormControlLabel
                  key={slot._id}
                  value={slot._id}
                  disabled={isDisabled}
                  control={
                    <Radio
                      size="small"
                      sx={{
                        color: muted,
                        '&.Mui-checked': { color: 'accent.700' },
                        '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[500]}` },
                      }}
                    />
                  }
                  sx={{
                    flexShrink: 0,
                    m: 0,
                    borderRadius: '14px',
                    pr: 1.5,
                    py: 1,
                    bgcolor: on ? '#FFFFFF' : 'rgba(255,255,255,.08)',
                    color: on ? palette.ink[900] : '#FFFFFF',
                    '& .MuiFormControlLabel-label': { flex: 1, minWidth: 0 },
                    '&:hover': { bgcolor: on ? '#FFFFFF' : 'rgba(255,255,255,.14)' },
                  }}
                  label={
                    <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                        <Box
                          component="span"
                          sx={{
                            display: 'block',
                            fontSize: 14,
                            fontWeight: 600,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {slot.course?.name || slot.course?.code}
                        </Box>
                        <Box
                          component="span"
                          sx={{
                            display: 'block',
                            fontFamily: monoFamily,
                            fontSize: 12,
                            opacity: 0.75,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          {slot.course?.code} · {meetingLine(slot)}
                        </Box>
                      </Box>
                      <Box component="span" sx={{ flexShrink: 0 }}>
                        {labelFor(slot.type)} {slot.groupNumber}
                      </Box>
                    </Box>
                  }
                />
              );
            })}
          </RadioGroup>
          <Typography
            id="slot-change-class-help"
            role={errors.originalSlot ? 'alert' : undefined}
            sx={errors.originalSlot ? errorText : { ...errorText, color: muted }}
          >
            {errors.originalSlot ?? 'Choose your current lecture, tutorial or lab group.'}
          </Typography>
          {hasPendingRequest && (
            <Typography role="status" sx={{ ...errorText, color: tones.warning.solid }}>
              You already have a pending slot-change request for this class. Please wait for your
              advisor to review it.
            </Typography>
          )}

          <Typography component="label" htmlFor="slot-change-note" sx={step}>
            Preference note (optional)
          </Typography>
          <TextField
            id="slot-change-note"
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
            slotProps={{
              htmlInput: { maxLength: 2000, 'aria-describedby': 'slot-change-note-help' },
            }}
            sx={{
              '& .MuiInputBase-root': {
                alignItems: 'flex-start',
                color: '#FFFFFF',
                caretColor: '#FFFFFF',
                '&, &.Mui-focused': { bgcolor: 'rgba(255,255,255,.08)' },
                borderRadius: '14px',
              },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.14)' },
              '& textarea::placeholder': { color: muted, opacity: 1 },
            }}
          />
          <Typography
            id="slot-change-note-help"
            role={errors.preferenceNote ? 'alert' : undefined}
            sx={errors.preferenceNote ? errorText : { ...errorText, color: muted }}
          >
            {errors.preferenceNote ?? 'Up to 2,000 characters.'}
          </Typography>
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
        fullWidth
        loading={saving}
        disabled={!options.canSubmit || isDisabled || hasPendingRequest}
        sx={{
          mt: 1.5,
          flexShrink: 0,
          bgcolor: 'primary.contrastText',
          color: 'primary.main',
          '&:hover': { bgcolor: 'grey.100' },
          '&.Mui-disabled': { opacity: 1, backgroundColor: 'grey.300', color: 'grey.800' },
        }}
      >
        Send request to my advisor
      </Button>
    </InkPanel>
  );
}
