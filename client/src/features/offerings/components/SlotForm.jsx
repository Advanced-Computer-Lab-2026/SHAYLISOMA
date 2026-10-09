import { useState } from 'react';
import {
  Box,
  TextField,
  MenuItem,
  Button,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';

/**
 * Form for updating an individual course slot.
 */
export default function SlotForm({
  open,
  onClose,
  onSubmit,
  initialData = null,
  loading = false,
}) {
  const toast = useToast();

  // Initialize state using a lazy initializer to avoid useEffect sync setState
  // Keep numeric fields as strings to avoid NaN in controlled inputs
  const [formData, setFormData] = useState(() => ({
    groupNumber: initialData?.groupNumber !== undefined ? String(initialData.groupNumber) : '1',
    capacity: initialData?.capacity !== undefined ? String(initialData.capacity) : '30',
    meetings: (initialData?.meetings || []).map(m => ({ ...m })),
  }));

  const [fieldErrors, setFieldErrors] = useState({});

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const addMeeting = () => {
    setFormData(prev => ({
      ...prev,
      meetings: [...(prev.meetings || []), { day: 'MON', startTime: '08:15', endTime: '09:45', room: '' }]
    }));
  };

  const removeMeeting = (index) => {
    setFormData(prev => ({
      ...prev,
      meetings: prev.meetings.filter((_, i) => i !== index)
    }));
  };

  const updateMeeting = (meetingIndex, field, value) => {
    setFormData(prev => {
      const nextMeetings = prev.meetings.map((m, i) =>
        i === meetingIndex ? { ...m, [field]: value } : m
      );
      return { ...prev, meetings: nextMeetings };
    });
  };

  const handleSubmit = async () => {
    // 1. Client-side validation
    const errors = {};
    formData.meetings?.forEach((m, i) => {
      if (!m.day) errors[`meetings.${i}.day`] = 'Day is required';
      if (!m.startTime) errors[`meetings.${i}.startTime`] = 'Start time is required';
      if (!m.endTime) errors[`meetings.${i}.endTime`] = 'End time is required';
      if (!m.room) errors[`meetings.${i}.room`] = 'Room is required';
      if (m.startTime && m.endTime && m.startTime >= m.endTime) {
        errors[`meetings.${i}.endTime`] = 'End time must be after start time';
      }
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error('Please fix the highlighted fields');
      return;
    }

    // 2. Partial PATCH: only send changed fields
    const payload = {};

    const currentGroupNumber = formData.groupNumber === '' ? undefined : Number(formData.groupNumber);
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

    try {
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setFieldErrors(error.fieldErrors || {});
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
    >
      <Stack spacing={3}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
          <TextField
            label="Group #"
            type="number"
            size="small"
            value={formData.groupNumber}
            onChange={(e) => handleInputChange('groupNumber', e.target.value)}
            error={!!fieldErrors.groupNumber}
            helperText={fieldErrors.groupNumber}
          />
          <TextField
            label="Capacity"
            type="number"
            size="small"
            value={formData.capacity}
            onChange={(e) => handleInputChange('capacity', e.target.value)}
            error={!!fieldErrors.capacity}
            helperText={fieldErrors.capacity}
          />
        </Box>

        <Box>
          <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2">Meetings</Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addMeeting}>Add meeting</Button>
          </Stack>
          <Stack spacing={1}>
            {formData.meetings?.map((meeting, index) => (
              <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TextField
                  label="Day"
                  select
                  size="small"
                  value={meeting.day}
                  onChange={(e) => updateMeeting(index, 'day', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.day`]}
                  helperText={fieldErrors[`meetings.${index}.day`]}
                >
                  {['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'].map(d => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                </TextField>
                <TextField
                  label="Start"
                  type="time"
                  size="small"
                  value={meeting.startTime}
                  onChange={(e) => updateMeeting(index, 'startTime', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.startTime`]}
                  helperText={fieldErrors[`meetings.${index}.startTime`]}
                />
                <TextField
                  label="End"
                  type="time"
                  size="small"
                  value={meeting.endTime}
                  onChange={(e) => updateMeeting(index, 'endTime', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.endTime`]}
                  helperText={fieldErrors[`meetings.${index}.endTime`]}
                />
                <TextField
                  label="Room"
                  size="small"
                  value={meeting.room}
                  onChange={(e) => updateMeeting(index, 'room', e.target.value)}
                  error={!!fieldErrors[`meetings.${index}.room`]}
                  helperText={fieldErrors[`meetings.${index}.room`]}
                />
                <IconButton onClick={() => removeMeeting(index)} color="error">
                  <DeleteRounded />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        </Box>
      </Stack>
    </FormDialog>
  );
}
