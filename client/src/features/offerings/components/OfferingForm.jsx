import { useState } from 'react';
import {
  Box,
  TextField,
  MenuItem,
  Button,
  IconButton,
  Stack,
  Typography,
  Card,
} from '@mui/material';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import FormDialog from '../../../components/common/FormDialog';

/**
 * Form for creating or updating a Course Offering.
 * Handles nested dynamic arrays for eligibleGroups and slots.
 */
export default function OfferingForm({
  open,
  onClose,
  onSubmit,
  initialData = null,
  loading = false,
  courses = [],
  terms = []
}) {
  const isEditing = !!initialData;

  // Initial state defaults
  const defaultState = {
    course: '',
    term: '',
    instructors: '', // comma-separated string for the UI
    eligibleGroups: [], // [{ major: '', semester: '' }]
    isPublished: false,
    slots: [], // [{ type: 'LECTURE', groupNumber: 1, capacity: 30, meetings: [] }]
  };

  // Initialize state using a lazy initializer to avoid useEffect sync setState
  const [formData, setFormData] = useState(() => {
    if (initialData) {
      return {
        ...initialData,
        instructors: initialData.instructors?.join(', ') || '',
        slots: [], // REQ-25: only NEW slots; existing ones are edited from the details page
      };
    }
    return defaultState;
  });

  const [fieldErrors, setFieldErrors] = useState({});

  // When the form is closed/opened or initialData changes, we need a way to reset.
  // Since this is wrapped in a FormDialog which likely handles its own mounting,
  // the parent should ideally use a key to force a remount when switching records.
  // However, for internal state sync if the dialog stays mounted:
  // We only update state when initialData changes AND the dialog is opening.
  // But the preferred project pattern (seen in CourseForm) is lazy init.
  // If we need the form to reset when initialData changes while open:
  // we can't use useEffect without the lint error.
  // The correct fix is to let the parent control the mount/unmount or use a key.
  // For now, we rely on the lazy initializer and the parent's management of the 'open' prop.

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

  // Eligible Groups management
  const addGroup = () => {
    setFormData(prev => ({
      ...prev,
      eligibleGroups: [...(prev.eligibleGroups || []), { major: '', semester: '' }]
    }));
  };

  const removeGroup = (index) => {
    setFormData(prev => ({
      ...prev,
      eligibleGroups: prev.eligibleGroups.filter((_, i) => i !== index)
    }));
  };

  const updateGroup = (index, field, value) => {
    setFormData(prev => {
      const nextGroups = [...prev.eligibleGroups];
      nextGroups[index] = { ...nextGroups[index], [field]: value };
      return { ...prev, eligibleGroups: nextGroups };
    });
  };

  // Slot management
  const addSlot = () => {
    setFormData(prev => ({
      ...prev,
      slots: [...(prev.slots || []), {
        type: 'LECTURE',
        groupNumber: 1,
        capacity: 30,
        meetings: [{ day: 'MON', startTime: '08:15', endTime: '09:45', room: '' }]
      }]
    }));
  };

  const removeSlot = (index) => {
    setFormData(prev => ({
      ...prev,
      slots: prev.slots.filter((_, i) => i !== index)
    }));
  };

  const updateSlot = (index, field, value) => {
    setFormData(prev => {
      const nextSlots = [...prev.slots];
      nextSlots[index] = { ...nextSlots[index], [field]: value };
      return { ...prev, slots: nextSlots };
    });
  };

  // Meeting management (nested inside slots)
  const addMeeting = (slotIndex) => {
    setFormData(prev => {
      const nextSlots = [...prev.slots];
      nextSlots[slotIndex].meetings = [
        ...(nextSlots[slotIndex].meetings || []),
        { day: 'MON', startTime: '08:15', endTime: '09:45', room: '' }
      ];
      return { ...prev, slots: nextSlots };
    });
  };

  const removeMeeting = (slotIndex, meetingIndex) => {
    setFormData(prev => {
      const nextSlots = [...prev.slots];
      nextSlots[slotIndex].meetings = nextSlots[slotIndex].meetings.filter((_, i) => i !== meetingIndex);
      return { ...prev, slots: nextSlots };
    });
  };

  const updateMeeting = (slotIndex, meetingIndex, field, value) => {
    setFormData(prev => {
      const nextSlots = [...prev.slots];
      const nextMeetings = [...nextSlots[slotIndex].meetings];
      nextMeetings[meetingIndex] = { ...nextMeetings[meetingIndex], [field]: value };
      nextSlots[slotIndex].meetings = nextMeetings;
      return { ...prev, slots: nextSlots };
    });
  };

  const handleSubmit = async () => {
    // Convert instructors string back to array
    const payload = {
      ...formData,
      instructors: formData.instructors
        ? formData.instructors.split(',').map(s => s.trim()).filter(Boolean)
        : [],
    };

    // If editing, we only send changed fields to the backend (partial PATCH)
    let finalPayload = payload;
    if (isEditing) {
      finalPayload = {};
      Object.keys(payload).forEach(key => {
        if (key === 'slots') {
          if (payload.slots.length) finalPayload.slots = payload.slots;
        } else if (JSON.stringify(payload[key]) !== JSON.stringify(initialData[key])) {
          finalPayload[key] = payload[key];
        }
      });
    }

    try {
      await onSubmit(finalPayload);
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
      title={isEditing ? 'Edit offering' : 'Create offering'}
      submitLabel={isEditing ? 'Save changes' : 'Create offering'}
      maxWidth="md"
    >
      <Stack spacing={3}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <TextField
            label="Course"
            select
            fullWidth
            value={formData.course}
            onChange={(e) => handleInputChange('course', e.target.value)}
            error={!!fieldErrors.course}
            helperText={fieldErrors.course}
            disabled={isEditing} // Course usually immutable after creation
          >
            {courses.map(c => <MenuItem key={c._id} value={c._id}>{c.code} - {c.name}</MenuItem>)}
          </TextField>

          <TextField
            label="Academic term"
            select
            fullWidth
            value={formData.term}
            onChange={(e) => handleInputChange('term', e.target.value)}
            error={!!fieldErrors.term}
            helperText={fieldErrors.term}
            disabled={isEditing} // Term usually immutable after creation
          >
            {terms.map(t => <MenuItem key={t._id} value={t._id}>{t.name}</MenuItem>)}
          </TextField>
        </Box>

        <TextField
          label="Instructors (comma separated)"
          fullWidth
          value={formData.instructors}
          onChange={(e) => handleInputChange('instructors', e.target.value)}
          error={!!fieldErrors.instructors}
          helperText={fieldErrors.instructors}
          placeholder="Dr. Smith, Prof. Jones"
        />

        <Box>
          <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2">Eligible Groups</Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addGroup}>Add group</Button>
          </Stack>
          <Stack spacing={2}>
            {formData.eligibleGroups?.map((group, index) => (
              <Stack key={index} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <TextField
                  label="Major"
                  select
                  size="small"
                  value={group.major}
                  onChange={(e) => updateGroup(index, 'major', e.target.value)}
                >
                  {['CS', 'DMET'].map(m => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                </TextField>
                <TextField
                  label="Semester"
                  type="number"
                  size="small"
                  value={group.semester}
                  onChange={(e) => updateGroup(index, 'semester', parseInt(e.target.value, 10))}
                />
                <IconButton onClick={() => removeGroup(index)} color="error">
                  <DeleteRounded />
                </IconButton>
              </Stack>
            ))}
          </Stack>
        </Box>

        {!isEditing && (
          <TextField
            label="Publication Status"
            select
            fullWidth
            value={formData.isPublished}
            onChange={(e) => handleInputChange('isPublished', e.target.value === 'true')}
          >
            <MenuItem value={true}>Published</MenuItem>
            <MenuItem value={false}>Draft</MenuItem>
          </TextField>
        )}

        <Box>
          <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="subtitle2">
              {isEditing ? 'Add new slots' : 'Course Slots'}
            </Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addSlot}>Add slot</Button>
          </Stack>
          <Stack spacing={3}>
            {formData.slots?.map((slot, slotIndex) => (
              <Card variant="outlined" key={slotIndex} sx={{ p: 2 }}>
                <Stack spacing={2}>
                  <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                    <TextField
                      label="Type"
                      select
                      size="small"
                      value={slot.type}
                      onChange={(e) => updateSlot(slotIndex, 'type', e.target.value)}
                    >
                      {['LECTURE', 'TUTORIAL', 'LAB'].map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                    </TextField>
                    <TextField
                      label="Group #"
                      type="number"
                      size="small"
                      value={slot.groupNumber}
                      onChange={(e) => updateSlot(slotIndex, 'groupNumber', parseInt(e.target.value, 10))}
                    />
                    <TextField
                      label="Capacity"
                      type="number"
                      size="small"
                      value={slot.capacity}
                      onChange={(e) => updateSlot(slotIndex, 'capacity', parseInt(e.target.value, 10))}
                    />
                    <IconButton onClick={() => removeSlot(slotIndex)} color="error">
                      <DeleteRounded />
                    </IconButton>
                  </Stack>

                  <Box sx={{ pl: 2 }}>
                    <Stack direction="row" sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>Meetings</Typography>
                      <Button startIcon={<AddRounded />} size="small" onClick={() => addMeeting(slotIndex)}>Add meeting</Button>
                    </Stack>
                    <Stack spacing={1}>
                      {slot.meetings?.map((meeting, meetingIndex) => (
                        <Stack key={meetingIndex} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <TextField
                            label="Day"
                            select
                            size="small"
                            value={meeting.day}
                            onChange={(e) => updateMeeting(slotIndex, meetingIndex, 'day', e.target.value)}
                          >
                            {['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'].map(d => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                          </TextField>
                          <TextField
                            label="Start"
                            type="time"
                            size="small"
                            value={meeting.startTime}
                            onChange={(e) => updateMeeting(slotIndex, meetingIndex, 'startTime', e.target.value)}
                          />
                          <TextField
                            label="End"
                            type="time"
                            size="small"
                            value={meeting.endTime}
                            onChange={(e) => updateMeeting(slotIndex, meetingIndex, 'endTime', e.target.value)}
                          />
                          <TextField
                            label="Room"
                            size="small"
                            value={meeting.room}
                            onChange={(e) => updateMeeting(slotIndex, meetingIndex, 'room', e.target.value)}
                          />
                          <IconButton onClick={() => removeMeeting(slotIndex, meetingIndex)} color="error">
                            <DeleteRounded />
                          </IconButton>
                        </Stack>
                      ))}
                    </Stack>
                  </Box>
                </Stack>
              </Card>
            ))}
          </Stack>
        </Box>
      </Stack>
    </FormDialog>
  );
}
