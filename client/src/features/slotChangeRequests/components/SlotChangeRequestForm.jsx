import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { InkPanel } from '../../../components/layout/surfaces';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelFor } from '../../../constants/labels';
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import ClassChip from '../../registration/components/ClassChip';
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
export default function SlotChangeRequestForm({ options, onSubmitted, onRecheck, onSlotChange }) {
  const [originalSlot, setOriginalSlot] = useState('');
  const [preferenceNote, setPreferenceNote] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const [scope, shake] = useShake();
  const toast = useToast();
  const slots = options.slots ?? [];

  const pick = (id) => {
    setOriginalSlot(id);
    setErrors({});
    onSlotChange?.(id);
  };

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
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        maxHeight: '100%',
        // The note box takes the leftover height; with nothing to fill, the card stays short
        alignSelf: options.canSubmit ? 'stretch' : 'start',
      }}
    >
      <Typography sx={{ fontSize: 12.5, color: muted }}>New request</Typography>
      <Typography
        component="h2"
        sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 22, letterSpacing: '-0.03em' }}
      >
        Move a class
      </Typography>
      <Typography sx={{ fontSize: 13, color: muted, mt: 0.5 }}>
        Request a change to one assigned slot. Your assigned schedule stays unchanged when you
        submit.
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
            1 · Which class?
          </Typography>
          <Box
            role="radiogroup"
            aria-labelledby="slot-change-class"
            aria-required="true"
            aria-invalid={Boolean(errors.originalSlot)}
            sx={{
              flex: '0 1 auto',
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
            }}
          >
            {slots.map((slot) => {
              const on = slot._id === originalSlot;
              return (
                <ButtonBase
                  key={slot._id}
                  role="radio"
                  aria-checked={on}
                  disabled={saving}
                  onClick={() => pick(slot._id)}
                  sx={{
                    flexShrink: 0,
                    justifyContent: 'space-between',
                    gap: 1,
                    textAlign: 'left',
                    fontFamily: 'inherit',
                    borderRadius: '14px',
                    px: 1.5,
                    py: 1,
                    bgcolor: on ? '#FFFFFF' : 'rgba(255,255,255,.08)',
                    color: on ? palette.ink[900] : '#FFFFFF',
                    transition: 'background-color 150ms',
                    '&:hover': { bgcolor: on ? '#FFFFFF' : 'rgba(255,255,255,.14)' },
                    '&.Mui-focusVisible': { outline: `2px solid ${palette.ember[500]}` },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Box
                      component="span"
                      sx={{
                        display: 'block',
                        fontSize: 14,
                        fontWeight: 600,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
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
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {slot.course?.code} · {meetingLine(slot)}
                    </Box>
                  </Box>
                  <ClassChip type={slot.type} group={slot.groupNumber} sx={{ flexShrink: 0 }} />
                </ButtonBase>
              );
            })}
          </Box>
          <Typography sx={errors.originalSlot ? errorText : { ...errorText, color: muted }}>
            {errors.originalSlot ?? 'Choose your current lecture, tutorial or lab group.'}
          </Typography>

          <Typography component="label" htmlFor="slot-change-note" sx={step}>
            2 · Preference note (optional)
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
            disabled={saving}
            error={Boolean(errors.preferenceNote)}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            sx={{
              flex: '1 1 72px',
              minHeight: 72,
              '& .MuiInputBase-root': {
                height: '100%',
                alignItems: 'flex-start',
                color: '#FFFFFF',
                bgcolor: 'rgba(255,255,255,.08)',
                borderRadius: '14px',
              },
              '& .MuiInputBase-input': { height: '100% !important', overflowY: 'auto !important' },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(255,255,255,.14)' },
              '& textarea::placeholder': { color: muted, opacity: 1 },
            }}
          />
          <Typography sx={errors.preferenceNote ? errorText : { ...errorText, color: muted }}>
            {errors.preferenceNote ?? 'Up to 2,000 characters.'}
          </Typography>
        </>
      )}
      <Button
        type="submit"
        variant="contained"
        fullWidth
        loading={saving}
        disabled={!options.canSubmit || saving}
        sx={{
          mt: 1.5,
          flexShrink: 0,
          // The board's gold action on the black panel
          bgcolor: palette.ember[500],
          color: palette.ink[900],
          '&:hover': { bgcolor: palette.ember[300] },
          '&.Mui-disabled': { bgcolor: 'rgba(255,255,255,.14)', color: 'rgba(255,255,255,.5)' },
        }}
      >
        Send request to my advisor
      </Button>
    </InkPanel>
  );
}
