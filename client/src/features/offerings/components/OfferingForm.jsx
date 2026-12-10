import { useRef, useState } from 'react';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DeleteRounded from '@mui/icons-material/DeleteRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import FormDialog from '../../../components/common/FormDialog';
import { barTitleSx } from '../../../components/layout/surfaceTokens';
import TimelineEditor from './TimelineEditor';

dayjs.extend(customParseFormat);
const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const MAJORS = ['CS', 'DMET'];
const SEMESTERS = Array.from({ length: 10 }, (_, i) => i + 1);
const SLOT_TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];
const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];

const newMeeting = () => ({ day: 'MON', startTime: '08:15', endTime: '09:45', room: '' });

// "Lecture group 2"
const slotName = (type, groupNumber) =>
  `${type[0]}${type.slice(1).toLowerCase()} group ${groupNumber}`;

// Error keys this form shows next to an input (the server uses the same paths, e.g.
// "slots.0.meetings.1.endTime"); anything else is listed above the form so it is never lost
const SHOWN_INLINE =
  /^(course|term|instructors(\.\d+)?|eligibleGroups\.\d+\.(major|semester)|assessments\.\d+\.(type|title|date|startTime|endTime|weight)|slots\.\d+\.(type|groupNumber|capacity|meetings)(\.\d+\.(day|startTime|endTime|room))?)$/;

const isWholeNumber = (value) => value !== '' && Number.isInteger(Number(value));

// REQ-22 / REQ-25: the same rules as the server, checked before sending
function validate(formData, { isEditing, existingSlots }) {
  const errors = {};
  if (!isEditing && !formData.course) errors.course = 'Select a course';
  if (!isEditing && !formData.term) errors.term = 'Select a term';

  const groups = new Set();
  formData.eligibleGroups.forEach((group, i) => {
    if (!group.major) errors[`eligibleGroups.${i}.major`] = 'Select a major';
    if (group.semester === '') errors[`eligibleGroups.${i}.semester`] = 'Select a semester';
    const key = `${group.major} ${group.semester}`;
    if (group.major && group.semester !== '' && groups.has(key)) {
      errors[`eligibleGroups.${i}.semester`] = `${key} is already listed`;
    }
    groups.add(key);
  });

  const existing = new Set(existingSlots.map((s) => `${s.type} ${s.groupNumber}`));
  const listed = new Set();
  formData.slots.forEach((slot, i) => {
    if (!isWholeNumber(slot.groupNumber) || Number(slot.groupNumber) < 1) {
      errors[`slots.${i}.groupNumber`] = 'Group number must be 1 or more';
    } else {
      const key = `${slot.type} ${Number(slot.groupNumber)}`;
      const name = slotName(slot.type, Number(slot.groupNumber));
      if (existing.has(key)) errors[`slots.${i}.groupNumber`] = `${name} already exists`;
      else if (listed.has(key)) errors[`slots.${i}.groupNumber`] = `${name} is listed twice`;
      listed.add(key);
    }
    if (!isWholeNumber(slot.capacity)) errors[`slots.${i}.capacity`] = 'Enter a whole number';
    else if (Number(slot.capacity) < 0)
      errors[`slots.${i}.capacity`] = 'Capacity cannot be negative';
    if (!slot.meetings.length) errors[`slots.${i}.meetings`] = 'Add at least one meeting';
    slot.meetings.forEach((m, j) => {
      const path = `slots.${i}.meetings.${j}`;
      if (!m.day) errors[`${path}.day`] = 'Select a day';
      if (!m.startTime) errors[`${path}.startTime`] = 'Enter a start time';
      if (!m.endTime) errors[`${path}.endTime`] = 'Enter an end time';
      else if (m.startTime && m.endTime <= m.startTime) {
        errors[`${path}.endTime`] = 'End time must be later than start time';
      }
      if (!m.room?.trim()) errors[`${path}.room`] = 'Enter a room'; // every group records its room (REQ-22)
    });
  });
  formData.assessments.forEach((assessment, i) => {
    const path = `assessments.${i}`;
    if (!assessment.type) errors[`${path}.type`] = 'Select what this is';
    if (!assessment.title.trim()) errors[`${path}.title`] = 'Enter a title';
    if (!dayjs(assessment.date, 'YYYY-MM-DD', true).isValid())
      errors[`${path}.date`] = 'Enter a valid date in YYYY-MM-DD format';
    if (['MIDTERM', 'FINAL'].includes(assessment.type)) {
      if (!assessment.startTime) errors[`${path}.startTime`] = 'An exam needs a start time';
      if (!assessment.endTime) errors[`${path}.endTime`] = 'An exam needs an end time';
    } else if (Boolean(assessment.startTime) !== Boolean(assessment.endTime)) {
      errors[`${path}.${assessment.startTime ? 'endTime' : 'startTime'}`] =
        'Enter both times, or neither';
    }
    for (const field of ['startTime', 'endTime']) {
      if (assessment[field] && !CLOCK_TIME.test(assessment[field]))
        errors[`${path}.${field}`] = 'Enter a 24-hour time in HH:mm format';
    }
    if (
      CLOCK_TIME.test(assessment.startTime) &&
      CLOCK_TIME.test(assessment.endTime) &&
      assessment.endTime <= assessment.startTime
    )
      errors[`${path}.endTime`] = 'End time must be later than start time';
    if (
      assessment.weight !== '' &&
      (Number(assessment.weight) < 0 || Number(assessment.weight) > 100)
    )
      errors[`${path}.weight`] = 'Weight must be between 0 and 100';
  });
  return errors;
}

// Form state keeps numbers as strings (an emptied input must not become NaN)
const toGroups = (groups = []) =>
  groups.map((g) => ({ major: g.major ?? '', semester: g.semester ?? '' }));
const fromGroups = (groups) =>
  groups.map((g) => ({ major: g.major, semester: Number(g.semester) }));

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
  terms = [],
  focusTimeline = false,
}) {
  const [original] = useState(initialData);
  const isEditing = !!original;
  const contentRef = useRef(null);

  // Initial state defaults
  const defaultState = {
    course: '',
    term: '',
    instructors: '', // comma-separated string for the UI
    eligibleGroups: [], // [{ major: '', semester: '' }]
    isPublished: false,
    slots: [], // [{ type: 'LECTURE', groupNumber: '1', capacity: '30', meetings: [] }]
    assessments: [],
  };

  // Initialize state using a lazy initializer to avoid useEffect sync setState
  // (the parent mounts the form only while it is open, so it starts fresh every time)
  const [formData, setFormData] = useState(() => {
    if (initialData) {
      return {
        ...initialData,
        instructors: initialData.instructors?.join(', ') || '',
        eligibleGroups: toGroups(initialData.eligibleGroups),
        assessments: (initialData.assessments ?? []).map((assessment) => ({
          ...assessment,
          startTime: assessment.startTime ?? '',
          endTime: assessment.endTime ?? '',
          weight: assessment.weight ?? '',
        })),
        slots: [], // REQ-25: only NEW slots; existing ones are edited from the details page
      };
    }
    return defaultState;
  });

  const [fieldErrors, setFieldErrors] = useState({});

  const error = (key) => fieldErrors[key];
  const clearError = (...keys) => {
    if (!keys.some((key) => fieldErrors[key])) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      keys.forEach((key) => delete next[key]);
      return next;
    });
  };
  // Removing a row shifts the rows below it, so their errors no longer line up: drop that list's errors
  const clearErrorsUnder = (prefix) =>
    setFieldErrors((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => !key.startsWith(prefix))),
    );

  // Brings the first highlighted input into view (long forms scroll inside the dialog)
  const revealFirstError = () =>
    requestAnimationFrame(() => {
      const invalid = contentRef.current?.querySelector(
        '[aria-invalid="true"], [data-error="true"]',
      );
      invalid?.scrollIntoView({ block: 'center' });
      if (invalid?.matches('input')) invalid.focus({ preventScroll: true });
    });

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearError(field);
  };

  // Eligible Groups management
  const addGroup = () => {
    setFormData((prev) => ({
      ...prev,
      eligibleGroups: [...(prev.eligibleGroups || []), { major: '', semester: '' }],
    }));
  };

  const removeGroup = (index) => {
    setFormData((prev) => ({
      ...prev,
      eligibleGroups: prev.eligibleGroups.filter((_, i) => i !== index),
    }));
    clearErrorsUnder('eligibleGroups.');
  };

  const updateGroup = (index, field, value) => {
    setFormData((prev) => {
      const nextGroups = [...prev.eligibleGroups];
      nextGroups[index] = { ...nextGroups[index], [field]: value };
      return { ...prev, eligibleGroups: nextGroups };
    });
    clearError(`eligibleGroups.${index}.${field}`);
  };

  // Slot management
  const addSlot = () => {
    setFormData((prev) => ({
      ...prev,
      slots: [
        ...(prev.slots || []),
        {
          type: 'LECTURE',
          groupNumber: '1',
          capacity: '30',
          meetings: [newMeeting()],
        },
      ],
    }));
  };

  const removeSlot = (index) => {
    setFormData((prev) => ({
      ...prev,
      slots: prev.slots.filter((_, i) => i !== index),
    }));
    clearErrorsUnder('slots.');
  };

  const updateSlot = (index, field, value) => {
    setFormData((prev) => {
      const nextSlots = [...prev.slots];
      nextSlots[index] = { ...nextSlots[index], [field]: value };
      return { ...prev, slots: nextSlots };
    });
    // A new type or group number may resolve a "group already exists" error
    clearError(`slots.${index}.${field}`, `slots.${index}.groupNumber`);
  };

  // Meeting management (nested inside slots)
  const updateMeetings = (slotIndex, change) => {
    setFormData((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, i) =>
        i === slotIndex ? { ...slot, meetings: change(slot.meetings) } : slot,
      ),
    }));
  };

  const addMeeting = (slotIndex) => {
    updateMeetings(slotIndex, (meetings) => [...meetings, newMeeting()]);
    clearError(`slots.${slotIndex}.meetings`);
  };

  const removeMeeting = (slotIndex, meetingIndex) => {
    updateMeetings(slotIndex, (meetings) => meetings.filter((_, i) => i !== meetingIndex));
    clearErrorsUnder(`slots.${slotIndex}.meetings.`);
  };

  const updateMeeting = (slotIndex, meetingIndex, field, value) => {
    updateMeetings(slotIndex, (meetings) =>
      meetings.map((m, i) => (i === meetingIndex ? { ...m, [field]: value } : m)),
    );
    const path = `slots.${slotIndex}.meetings.${meetingIndex}`;
    // Start and end are checked together ("end after start")
    clearError(
      `${path}.${field}`,
      ...(field.endsWith('Time') ? [`${path}.startTime`, `${path}.endTime`] : []),
    );
  };

  const handleSubmit = async () => {
    const errors = validate(formData, { isEditing, existingSlots: original?.slots ?? [] });
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      revealFirstError();
      return;
    }

    // Convert instructors string back to array, and the numeric inputs back to numbers
    const payload = {
      ...formData,
      instructors: formData.instructors
        ? formData.instructors
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      eligibleGroups: fromGroups(formData.eligibleGroups),
      slots: formData.slots.map((slot) => ({
        ...slot,
        groupNumber: Number(slot.groupNumber),
        capacity: Number(slot.capacity),
      })),
      assessments: formData.assessments.map((assessment) => ({
        ...assessment,
        startTime: assessment.startTime || null,
        endTime: assessment.endTime || null,
        weight: assessment.weight === '' ? null : Number(assessment.weight),
      })),
    };

    // If editing, we only send changed fields to the backend (partial PATCH)
    let finalPayload = payload;
    if (isEditing) {
      finalPayload = {};
      const initial = {
        ...original,
        assessments: original.assessments ?? [],
        eligibleGroups: fromGroups(toGroups(original.eligibleGroups)),
      };
      ['instructors', 'eligibleGroups', 'isPublished', 'assessments'].forEach((key) => {
        if (JSON.stringify(payload[key]) !== JSON.stringify(initial[key])) {
          finalPayload[key] = payload[key];
        }
      });
      if (payload.slots.length) finalPayload.slots = payload.slots;
      if (!Object.keys(finalPayload).length) {
        onClose();
        return;
      }
    }

    try {
      await onSubmit(finalPayload, finalPayload.assessments && original?.updatedAt);
      onClose();
    } catch (error) {
      // The parent shows the server's message as a toast; its field errors go next to the inputs
      setFieldErrors(error.fieldErrors || {});
      revealFirstError();
    }
  };

  const unplaced = Object.entries(fieldErrors).filter(([key]) => !SHOWN_INLINE.test(key));
  const courseOptions = courses.map((c) => (
    <MenuItem key={c._id} value={c._id}>
      {c.code} - {c.name}
    </MenuItem>
  ));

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
      <Stack spacing={3} ref={contentRef} sx={{ minWidth: 0 }}>
        {unplaced.length > 0 && (
          <Alert severity="error">
            {unplaced.map(([key, message]) => (
              <div key={key}>{message}</div>
            ))}
          </Alert>
        )}

        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <TextField
            label="Course"
            select
            fullWidth
            required={!isEditing}
            value={formData.course}
            onChange={(e) => handleInputChange('course', e.target.value)}
            error={!!error('course')}
            helperText={error('course')}
            disabled={isEditing} // Course usually immutable after creation
          >
            {courseOptions}
          </TextField>

          <TextField
            label="Academic term"
            select
            fullWidth
            required={!isEditing}
            value={formData.term}
            onChange={(e) => handleInputChange('term', e.target.value)}
            error={!!error('term')}
            helperText={error('term')}
            disabled={isEditing} // Term usually immutable after creation
          >
            {terms.map((t) => (
              <MenuItem key={t._id} value={t._id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
        </Box>

        <TextField
          label="Instructors (comma separated)"
          fullWidth
          value={formData.instructors}
          onChange={(e) => handleInputChange('instructors', e.target.value)}
          error={!!error('instructors')}
          helperText={error('instructors')}
          placeholder="Dr. Smith, Prof. Jones"
        />

        <TimelineEditor
          assessments={formData.assessments}
          onChange={(assessments, path) => {
            setFormData((prev) => ({ ...prev, assessments }));
            if (path) clearErrorsUnder(path);
            else clearErrorsUnder('assessments');
          }}
          autoFocus={focusTimeline}
          error={error}
        />

        <Box>
          <Stack
            direction="row"
            sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="subtitle2" sx={barTitleSx('gold')}>
              Eligible groups
            </Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addGroup}>
              Add group
            </Button>
          </Stack>
          <Stack spacing={2}>
            {formData.eligibleGroups?.map((group, index) => (
              <Box
                key={index}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr 1fr auto', sm: '180px 180px auto' },
                  justifyContent: { xs: 'stretch', sm: 'start' },
                  gap: 1,
                  alignItems: 'start',
                }}
              >
                <TextField
                  label="Major"
                  select
                  size="small"
                  value={group.major}
                  onChange={(e) => updateGroup(index, 'major', e.target.value)}
                  error={!!error(`eligibleGroups.${index}.major`)}
                  helperText={error(`eligibleGroups.${index}.major`)}
                >
                  {MAJORS.map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Semester"
                  select
                  size="small"
                  value={group.semester}
                  onChange={(e) => updateGroup(index, 'semester', e.target.value)}
                  error={!!error(`eligibleGroups.${index}.semester`)}
                  helperText={error(`eligibleGroups.${index}.semester`)}
                >
                  {SEMESTERS.map((s) => (
                    <MenuItem key={s} value={s}>
                      {s}
                    </MenuItem>
                  ))}
                </TextField>
                <IconButton
                  onClick={() => removeGroup(index)}
                  color="error"
                  aria-label={`Remove eligible group ${index + 1}`}
                >
                  <DeleteRounded />
                </IconButton>
              </Box>
            ))}
          </Stack>
        </Box>

        {!isEditing && (
          <TextField
            label="Publication status"
            select
            fullWidth
            value={formData.isPublished}
            // the menu values are booleans; a select may also hand back their string form
            onChange={(e) =>
              handleInputChange('isPublished', e.target.value === true || e.target.value === 'true')
            }
          >
            <MenuItem value={true}>Published</MenuItem>
            <MenuItem value={false}>Draft</MenuItem>
          </TextField>
        )}

        <Box>
          <Stack
            direction="row"
            sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Typography variant="subtitle2" sx={barTitleSx('red')}>
              {isEditing ? 'Add new slots' : 'Course slots'}
            </Typography>
            <Button startIcon={<AddRounded />} size="small" onClick={addSlot}>
              Add slot
            </Button>
          </Stack>
          <Stack spacing={3}>
            {formData.slots?.map((slot, slotIndex) => {
              const path = `slots.${slotIndex}`;
              const hasError = Object.keys(fieldErrors).some((key) => key.startsWith(`${path}.`));
              return (
                <Card
                  variant="outlined"
                  key={slotIndex}
                  sx={{
                    p: { xs: 1.5, sm: 2 },
                    overflow: 'visible',
                    borderColor: hasError ? 'error.main' : undefined,
                  }}
                >
                  <Stack spacing={2}>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                      Slot {slotIndex + 1}
                    </Typography>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr 1fr auto', sm: '2fr 1fr 1fr auto' },
                        gap: 1.5,
                        alignItems: 'start',
                        // Phones: the type takes the first row, group and capacity the second
                        '& > .slot-type': { gridColumn: { xs: '1 / 3', sm: 'auto' } },
                        '& > .slot-remove': {
                          gridRow: { xs: 1, sm: 'auto' },
                          gridColumn: { xs: 3, sm: 4 },
                        },
                      }}
                    >
                      <TextField
                        className="slot-type"
                        label="Type"
                        select
                        size="small"
                        value={slot.type}
                        onChange={(e) => updateSlot(slotIndex, 'type', e.target.value)}
                        error={!!error(`${path}.type`)}
                        helperText={error(`${path}.type`)}
                      >
                        {SLOT_TYPES.map((t) => (
                          <MenuItem key={t} value={t}>
                            {t[0] + t.slice(1).toLowerCase()}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        label="Group #"
                        type="number"
                        size="small"
                        value={slot.groupNumber}
                        onChange={(e) => updateSlot(slotIndex, 'groupNumber', e.target.value)}
                        error={!!error(`${path}.groupNumber`)}
                        helperText={error(`${path}.groupNumber`)}
                        slotProps={{ htmlInput: { min: 1, step: 1 } }}
                      />
                      <TextField
                        label="Capacity"
                        type="number"
                        size="small"
                        value={slot.capacity}
                        onChange={(e) => updateSlot(slotIndex, 'capacity', e.target.value)}
                        error={!!error(`${path}.capacity`)}
                        helperText={error(`${path}.capacity`)}
                        slotProps={{ htmlInput: { min: 0, step: 1 } }}
                      />
                      <IconButton
                        className="slot-remove"
                        onClick={() => removeSlot(slotIndex)}
                        color="error"
                        aria-label={`Remove slot ${slotIndex + 1}`}
                      >
                        <DeleteRounded />
                      </IconButton>
                    </Box>

                    <Box sx={{ pl: { xs: 0, sm: 2 } }}>
                      <Stack
                        direction="row"
                        sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          Meetings
                        </Typography>
                        <Button
                          startIcon={<AddRounded />}
                          size="small"
                          onClick={() => addMeeting(slotIndex)}
                        >
                          Add meeting
                        </Button>
                      </Stack>
                      {error(`${path}.meetings`) && (
                        <Typography
                          variant="caption"
                          color="error"
                          role="alert"
                          data-error="true"
                          sx={{ display: 'block', mb: 1 }}
                        >
                          {error(`${path}.meetings`)}
                        </Typography>
                      )}
                      <Stack spacing={1.5}>
                        {slot.meetings?.map((meeting, meetingIndex) => {
                          const meetingPath = `${path}.meetings.${meetingIndex}`;
                          const field = (name) => ({
                            error: !!error(`${meetingPath}.${name}`),
                            helperText: error(`${meetingPath}.${name}`),
                          });
                          return (
                            <Box
                              key={meetingIndex}
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                  xs: '1fr 1fr',
                                  sm: '100px 1fr 1fr 1.3fr auto',
                                },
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
                                // Narrower side padding on phones so "08:15 AM" isn't clipped inside the slot card
                                '& input[type="time"]': { px: { xs: 1, sm: 1.75 } },
                              }}
                            >
                              <TextField
                                className="meeting-day"
                                label="Day"
                                select
                                size="small"
                                value={meeting.day}
                                onChange={(e) =>
                                  updateMeeting(slotIndex, meetingIndex, 'day', e.target.value)
                                }
                                {...field('day')}
                              >
                                {DAYS.map((d) => (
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
                                onChange={(e) =>
                                  updateMeeting(
                                    slotIndex,
                                    meetingIndex,
                                    'startTime',
                                    e.target.value,
                                  )
                                }
                                {...field('startTime')}
                                slotProps={{ inputLabel: { shrink: true } }}
                              />
                              <TextField
                                className="meeting-end"
                                label="End"
                                type="time"
                                size="small"
                                value={meeting.endTime}
                                onChange={(e) =>
                                  updateMeeting(slotIndex, meetingIndex, 'endTime', e.target.value)
                                }
                                {...field('endTime')}
                                slotProps={{ inputLabel: { shrink: true } }}
                              />
                              <TextField
                                className="meeting-room"
                                label="Room"
                                size="small"
                                value={meeting.room}
                                onChange={(e) =>
                                  updateMeeting(slotIndex, meetingIndex, 'room', e.target.value)
                                }
                                {...field('room')}
                              />
                              <IconButton
                                className="meeting-remove"
                                onClick={() => removeMeeting(slotIndex, meetingIndex)}
                                color="error"
                                aria-label={`Remove meeting ${meetingIndex + 1} of slot ${slotIndex + 1}`}
                              >
                                <DeleteRounded />
                              </IconButton>
                            </Box>
                          );
                        })}
                      </Stack>
                    </Box>
                  </Stack>
                </Card>
              );
            })}
          </Stack>
        </Box>
      </Stack>
    </FormDialog>
  );
}
