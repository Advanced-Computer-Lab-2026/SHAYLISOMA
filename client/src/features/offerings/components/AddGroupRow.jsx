import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DAY_SLOTS } from '../../../constants/app';
import { DAYS } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { monoFamily } from '../../../theme/tokens';
import { periodLabel } from './weekPeriods';

const isWholeNumber = (value) => value !== '' && Number.isInteger(Number(value));

// REQ-25: add one group of a session type in place: group, day, period, room, capacity.
// The new group is shown on the week grid while it is being filled in (`onDraftChange`).
export default function AddGroupRow({ type, label, existing, onAdd, onDraftChange, disabled }) {
  const next = Math.max(0, ...existing.map((slot) => slot.groupNumber)) + 1;
  const [values, setValues] = useState({
    groupNumber: String(next),
    day: DAYS.SAT,
    period: '0',
    room: '',
    capacity: '30',
  });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const draftOf = (draft) => ({
    type,
    groupNumber: Number(draft.groupNumber) || next,
    capacity: Number(draft.capacity) || 0,
    meetings: [
      {
        day: draft.day,
        startTime: DAY_SLOTS[Number(draft.period)].startTime,
        endTime: DAY_SLOTS[Number(draft.period)].endTime,
        room: draft.room.trim(),
      },
    ],
  });

  const change = (field) => (event) => {
    const updated = { ...values, [field]: event.target.value };
    setValues(updated);
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setMessage('');
    onDraftChange?.(draftOf(updated));
  };

  async function submit() {
    const found = {};
    if (!isWholeNumber(values.groupNumber) || Number(values.groupNumber) < 1)
      found.groupNumber = 'Use 1 or more';
    else if (existing.some((slot) => slot.groupNumber === Number(values.groupNumber)))
      found.groupNumber = `${label} group ${values.groupNumber} already exists`;
    if (!isWholeNumber(values.capacity)) found.capacity = 'A whole number';
    else if (Number(values.capacity) < 0) found.capacity = 'Not negative';
    if (!values.room.trim()) found.room = 'Enter a room';
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setMessage('');
    try {
      await onAdd(draftOf(values));
    } catch (error) {
      // The server's paths look like "slots.0.meetings.0.room"; a room clash comes as a message
      const fields = {};
      for (const [path, text] of Object.entries(error.fieldErrors ?? {})) {
        const field = path.split('.').at(-1);
        if (['groupNumber', 'capacity', 'room'].includes(field)) fields[field] = text;
        else if (['day', 'startTime', 'endTime'].includes(field)) fields.period = text;
      }
      if (!Object.keys(fields).length && /room/i.test(error.message ?? '')) fields.room = ' ';
      setErrors(fields);
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const busy = saving || disabled;
  const mono = { htmlInput: { style: { fontFamily: monoFamily } } };
  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gap: 1.25,
          alignItems: 'end',
          gridTemplateColumns: {
            xs: '1fr 1fr',
            md: '80px minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1fr) 90px auto',
          },
          p: 1.5,
          borderRadius: '16px',
          border: '1.5px dashed rgba(17,17,17,.18)',
        }}
      >
        <TextField
          size="small"
          label="Group"
          type="number"
          value={values.groupNumber}
          onChange={change('groupNumber')}
          disabled={busy}
          error={Boolean(errors.groupNumber)}
          slotProps={{ htmlInput: { min: 1, step: 1, style: { fontFamily: monoFamily } } }}
        />
        <TextField
          size="small"
          select
          label="Day"
          value={values.day}
          onChange={change('day')}
          disabled={busy}
        >
          {Object.values(DAYS).map((day) => (
            <MenuItem key={day} value={day}>
              {labelFor(day)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="Time"
          value={values.period}
          onChange={change('period')}
          disabled={busy}
          error={Boolean(errors.period)}
          slotProps={mono}
        >
          {DAY_SLOTS.map((slot, index) => (
            <MenuItem key={slot.index} value={String(index)} sx={{ fontFamily: monoFamily }}>
              {periodLabel(index)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label="Room"
          placeholder="C6.105"
          value={values.room}
          onChange={change('room')}
          disabled={busy}
          error={Boolean(errors.room)}
          slotProps={mono}
        />
        <TextField
          size="small"
          label="Capacity"
          type="number"
          value={values.capacity}
          onChange={change('capacity')}
          disabled={busy}
          error={Boolean(errors.capacity)}
          slotProps={{ htmlInput: { min: 0, step: 1, style: { fontFamily: monoFamily } } }}
        />
        <Button variant="contained" onClick={submit} loading={saving} disabled={disabled}>
          Add {label.toLowerCase()} group
        </Button>
      </Box>
      {(message || Object.values(errors).some((text) => text?.trim())) && (
        <Typography role="alert" sx={{ fontSize: 12.5, color: 'error.main', mt: 0.75 }}>
          {message ||
            Object.values(errors)
              .filter((text) => text?.trim())
              .join(' · ')}
        </Typography>
      )}
    </Box>
  );
}
