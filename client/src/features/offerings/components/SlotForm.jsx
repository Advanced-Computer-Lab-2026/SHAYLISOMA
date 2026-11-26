import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';
import { barTitleSx } from '../../../components/layout/surfaceTokens';

/**
 * Form for updating an individual course slot.
 */
export default function SlotForm({ open, onClose, onSubmit, initialData = null, loading = false }) {
  const toast = useToast();

  // Initialize state using a lazy initializer to avoid useEffect sync setState
  // Keep numeric fields as strings to avoid NaN in controlled inputs
  const [formData, setFormData] = useState(() => ({
    groupNumber: initialData?.groupNumber !== undefined ? String(initialData.groupNumber) : '1',
    capacity: initialData?.capacity !== undefined ? String(initialData.capacity) : '30',
    meetings: (initialData?.meetings || []).map((m) => ({ ...m })),
  }));

  const [fieldErrors, setFieldErrors] = useState({});
  // A server refusal that belongs to no single field (e.g. a schedule it would break)
  const [formError, setFormError] = useState('');

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const addMeeting = () => {
    setFormData((prev) => ({
      ...prev,
      meetings: [
        ...(prev.meetings || []),
        { day: 'MON', startTime: '08:15', endTime: '09:45', room: '' },
      ],
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.meetings;
      return next;
    });
  };

  const removeMeeting = (index) => {
    setFormData((prev) => ({
      ...prev,
      meetings: prev.meetings.filter((_, i) => i !== index),
    }));
    // The rows below move up, so their errors no longer line up
    setFieldErrors((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith('meetings.'))),
    );
  };

  const updateMeeting = (meetingIndex, field, value) => {
    setFormData((prev) => {
      const nextMeetings = prev.meetings.map((m, i) =>
        i === meetingIndex ? { ...m, [field]: value } : m,
      );
      return { ...prev, meetings: nextMeetings };
    });
    const path = `meetings.${meetingIndex}`;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[`${path}.${field}`];
      if (field.endsWith('Time')) delete next[`${path}.endTime`];
      return next;
    });
  };

  const handleSubmit = async () => {
    // 1. Client-side validation
    const errors = {};
    const isWholeNumber = (value) => value !== '' && Number.isInteger(Number(value));
    if (!isWholeNumber(formData.groupNumber) || Number(formData.groupNumber) < 1) {
      errors.groupNumber = 'Use a whole number, 1 or more';
    }
    if (!isWholeNumber(formData.capacity)) errors.capacity = 'Enter a whole number';
    else if (Number(formData.capacity) < 0) errors.capacity = 'Capacity cannot be negative';
    if (!formData.meetings?.length) errors.meetings = 'Add at least one meeting';
    formData.meetings?.forEach((m, i) => {
      // same wording as the offering form; every group records its room (REQ-22)
      if (!m.day) errors[`meetings.${i}.day`] = 'Select a day';
      if (!m.startTime) errors[`meetings.${i}.startTime`] = 'Enter a start time';
      if (!m.endTime) errors[`meetings.${i}.endTime`] = 'Enter an end time';
      if (m.startTime && m.endTime && m.startTime >= m.endTime) {
        errors[`meetings.${i}.endTime`] = 'End time must be later than start time';
      }
      if (!m.room?.trim()) errors[`meetings.${i}.room`] = 'Enter a room';
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error('Please fix the highlighted fields');
      return;
    }

    // 2. Partial PATCH: only send changed fields
    const payload = {};

    const currentGroupNumber =
      formData.groupNumber === '' ? undefined : Number(formData.groupNumber);
    const currentCapacity = formData.capacity === '' ? undefined : Number(formData.capacity);

    if (currentGroupNumber !== undefined && currentGroupNumber !== initialData?.groupNumber) {
      payload.groupNumber = currentGroupNumber;
    }
    if (currentCapacity !== undefined && currentCapacity !== initialData?.capacity) {
      payload.capacity = currentCapacity;
    }
    if (JSON.stringify(formData.meetings) !== JSON.stringify(initialData?.meetings)) {
      payload.meetings = formData.meetings;
    }

    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }

    setFormError('');
    try {
      await onSubmit(payload);
      onClose();
    } catch (error) {
      const fields = { ...(error.fieldErrors || {}) };
      // Point the server's capacity / group refusals at their inputs; anything else (a
      // schedule the change would break, a duplicate group) shows at the top of the dialog
      if (!Object.keys(fields).length) {
        if (/capacity/i.test(error.message)) fields.capacity = error.message;
        else if (/group number|already exists/i.test(error.message))
          fields.groupNumber = error.message;
        else setFormError(error.message);
      }
      setFieldErrors(fields);
    }
  };

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      onSubmit={handleSubmit}
      loading={loading}
      title="Edit slot"
      submitLabel="Save changes"
      maxWidth="md" // same width as the offering form, so the time inputs aren't cut off
    >
      <Stack spacing={3}>
        {formError && <Alert severity="error">{formError}</Alert>}
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2, alignItems: 'start' }}>
          <TextField
            label="Group #"
            type="number"
            size="small"
            value={formData.groupNumber}
            onChange={(e) => handleInputChange('groupNumber', e.target.value)}
            error={!!fieldErrors.groupNumber}
            helperText={fieldErrors.groupNumber}
            slotProps={{ htmlInput: { min: 1, step: 1 } }}
          />
          <TextField
            label="Capacity"
            type="number"
            size="small"
            value={formData.capacity}
            onChange={(e) => handleInputChange('capacity', e.target.value)}
            error={!!fieldErrors.capacity}
            helperText={fieldErrors.capacity}
            slotProps={{ htmlInput: { min: 0, step: 1 } }}
          />
        </Box>

        <Box>
          <Stack
            direction="row"
            sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="subtitle2" sx={barTitleSx('red')}>
              Meetings
            </Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addMeeting}>
              Add meeting
            </Button>
          </Stack>
          {fieldErrors.meetings && (
            <Typography
              variant="caption"
              color="error"
              role="alert"
              sx={{ display: 'block', mb: 1 }}
            >
              {fieldErrors.meetings}
            </Typography>
          )}
          <Stack spacing={1.5}>
            {formData.meetings?.map((meeting, index) => (
              <Box
                key={index}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr', sm: '100px 1fr 1fr 1.3fr auto' },
                  // Phones: day (and remove), then start and end, then room, so the time inputs keep their width
                  gridTemplateAreas: {
                    xs: '"day remove" "start end" "room room"',
                    sm: '"day start end room remove"',
                  },
                  gap: 1,
                  alignItems: 'start',
                  '& > .meeting-day': { gridArea: 'day' },
                  '& > .meeting-start': { gridArea: 'start' },
                  '& > .meeting-end': { gridArea: 'end' },
                  '& > .meeting-room': { gridArea: 'room' },
                  '& > .meeting-remove': {
                    gridArea: 'remove',
                    justifySelf: { xs: 'end', sm: 'auto' },
                  },
                }}
              >
                <TextField
                  className="meeting-day"
                  label="Day"
                  select
                  size="small"
                  value={meeting.day}
                  onChange={(e) => updateMeeting(index, 'day', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.day`]}
                  helperText={fieldErrors[`meetings.${index}.day`]}
                >
                  {['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'].map((d) => (
                    <MenuItem key={d} value={d}>
                      {d}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  className="meeting-start"
                  label="Start"
                  type="time"
                  size="small"
                  value={meeting.startTime}
                  onChange={(e) => updateMeeting(index, 'startTime', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.startTime`]}
                  helperText={fieldErrors[`meetings.${index}.startTime`]}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  className="meeting-end"
                  label="End"
                  type="time"
                  size="small"
                  value={meeting.endTime}
                  onChange={(e) => updateMeeting(index, 'endTime', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.endTime`]}
                  helperText={fieldErrors[`meetings.${index}.endTime`]}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  className="meeting-room"
                  label="Room"
                  size="small"
                  value={meeting.room}
                  onChange={(e) => updateMeeting(index, 'room', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.room`]}
                  helperText={fieldErrors[`meetings.${index}.room`]}
                />
                <IconButton
                  className="meeting-remove"
                  onClick={() => removeMeeting(index)}
                  color="error"
                  aria-label={`Remove meeting ${index + 1}`}
                >
                  <DeleteRounded />
                </IconButton>
              </Box>
            ))}
          </Stack>
        </Box>
      </Stack>
    </FormDialog>
  );
}
