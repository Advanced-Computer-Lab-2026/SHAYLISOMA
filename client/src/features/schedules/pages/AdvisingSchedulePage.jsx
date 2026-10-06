// REQ-58
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';

import WeeklySchedule from '../components/WeeklySchedule.jsx';
import { useToast } from '../../../hooks/useToast.js';
import { labelFor } from '../../../constants/labels.js';
import { PREFERENCE_KINDS } from '../../../constants/enums.js';

function formatPreferenceValue(item) {
  return `${labelFor(PREFERENCE_KINDS, item.kind)}: ${item.value}`;
}

function sortPreferences(items = []) {
  return [...items].sort((a, b) => a.priority - b.priority);
}

function getSlotLabel(slot) {
  const course = slot.course;
  const type = slot.type?.toLowerCase() ?? 'slot';

  return `${course?.code ?? 'Unknown'} — ${type} ${slot.groupNumber ?? ''}`;
}

function getSlotScheduleItem(slot) {
  return {
    course: slot.course,
    slots: [slot],
  };
}

export default function AdvisingSchedulePage() {
  const { id } = useParams();
  const { toast } = useToast();

  const [data, setData] = useState(null);
  const [options, setOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [selectedSlotIds, setSelectedSlotIds] = useState([]);
  const [version, setVersion] = useState(undefined);

  async function loadPage() {
    setLoading(true);
    setError('');

    try {
      const [scheduleResponse, optionsResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
      ]);

      const scheduleResult = scheduleResponse.data;
      const optionsResult = optionsResponse.data;

      setData(scheduleResult.data);
      setOptions(optionsResult.data?.slots ?? []);

      const existingItems =
        scheduleResult.data?.schedule?.items ?? [];

      const existingSlotIds = existingItems.flatMap(
        (item) =>
          (item.slots ?? []).map((slot) =>
            String(slot._id ?? slot),
          ),
      );

      setSelectedSlotIds(existingSlotIds);
      setVersion(
        scheduleResult.data?.schedule?.version,
      );
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ??
        'Failed to load the advising schedule';

      setError(message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPage();
  }, [id]);

  const preference = data?.preference ?? null;
  const student = data?.student;
  const term = data?.term;

  const selectedSlots = useMemo(
    () =>
      options.filter((slot) =>
        selectedSlotIds.includes(String(slot._id)),
      ),
    [options, selectedSlotIds],
  );

  const selectedCourses = useMemo(() => {
    const map = new Map();

    selectedSlots.forEach((slot) => {
      if (slot.course?._id) {
        map.set(String(slot.course._id), slot.course);
      }
    });

    return [...map.values()];
  }, [selectedSlots]);

  const totalCreditHours = selectedCourses.reduce(
    (total, course) =>
      total + Number(course.creditHours ?? 0),
    0,
  );

  const groupedOptions = useMemo(() => {
    const groups = new Map();

    options.forEach((slot) => {
      const courseId = String(
        slot.course?._id ?? slot.course?.code,
      );

      if (!groups.has(courseId)) {
        groups.set(courseId, {
          course: slot.course,
          slots: [],
        });
      }

      groups.get(courseId).slots.push(slot);
    });

    return [...groups.values()];
  }, [options]);

  function handleCourseSlotChange(courseId, slotId) {
    setSelectedSlotIds((current) => {
      const withoutCourse = current.filter((selectedId) => {
        const selectedSlot = options.find(
          (slot) => String(slot._id) === String(selectedId),
        );

        return (
          String(selectedSlot?.course?._id) !==
          String(courseId)
        );
      });

      if (!slotId) {
        return withoutCourse;
      }

      return [...withoutCourse, slotId];
    });
  }

  async function handleSave() {
    setSaving(true);

    try {
      const response = await schedulesApi.saveAdvising(id, {
        slotIds: selectedSlotIds,
        ...(version !== undefined ? { version } : {}),
      });

      const result = response.data?.data;

      setData(result);
      setVersion(result?.schedule?.version);

      toast.success('Advising schedule saved successfully');
    } catch (requestError) {
      const message =
        requestError.response?.data?.message ??
        'Failed to save the advising schedule';

      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Box
      sx={{
        display: 'flex',
        justifyContent: 'center',
        py: 6,
      }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        {error}
      </Alert>
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>
          Advising Schedule
        </Typography>

        <Typography sx={{ color: 'text.secondary' }}>
          Create or update the draft schedule for{' '}
          {student?.fullName ?? 'this student'}.
        </Typography>
      </Box>

      {term && (
        <Alert severity="info">
          {term.season} {term.academicYear}
          {term.advisingDeadline
            ? ` • Advising deadline: ${new Date(
                term.advisingDeadline,
              ).toLocaleString()}`
            : ''}
        </Alert>
      )}

      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Student
          </Typography>

          <Typography>
            <strong>Name:</strong>{' '}
            {student?.fullName ?? '—'}
          </Typography>

          <Typography>
            <strong>Student ID:</strong>{' '}
            {student?.studentProfile?.studentId ?? '—'}
          </Typography>

          <Typography>
            <strong>Major:</strong>{' '}
            {student?.studentProfile?.major ?? '—'}
          </Typography>

          <Typography>
            <strong>Semester:</strong>{' '}
            {student?.studentProfile?.currentSemester ?? '—'}
          </Typography>
        </Stack>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            Latest Scheduling Preferences
          </Typography>

          {!preference ? (
            <Alert severity="info">
              This student has not submitted any scheduling
              preferences. You can still create a schedule.
            </Alert>
          ) : (
            <>
              <Typography sx={{ color: 'text.secondary' }}>
                Last updated:{' '}
                {preference.updatedAt
                  ? new Date(
                      preference.updatedAt,
                    ).toLocaleString()
                  : '—'}
              </Typography>

              {preference.note && (
                <Alert severity="info">
                  <strong>Student note:</strong>{' '}
                  {preference.note}
                </Alert>
              )}

              <Stack
                direction="row"
                spacing={1}
                sx={{ flexWrap: 'wrap' }}
                useFlexGap
              >
                {sortPreferences(
                  preference.items,
                ).map((item) => (
                  <Chip
                    key={`${item.kind}-${item.value}-${item.priority}`}
                    label={`#${item.priority} ${formatPreferenceValue(
                      item,
                    )}`}
                  />
                ))}
              </Stack>

              <Alert severity="warning">
                Student preferences are preferences only.
                They do not override mandatory courses,
                prerequisites, offerings, capacity, clashes,
                credit-hour limits, or approved extra-hour
                rules.
              </Alert>
            </>
          )}
        </Stack>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Draft Schedule
            </Typography>

            <Typography sx={{ color: 'text.secondary' }}>
              Select one available slot for each course you
              want in the advising draft.
            </Typography>
          </Box>

          <Alert severity="info">
            Selected credit hours:{' '}
            <strong>{totalCreditHours}</strong>
          </Alert>

          {groupedOptions.length === 0 ? (
            <Alert severity="warning">
              No published course slots are currently
              available for this student.
            </Alert>
          ) : (
            groupedOptions.map(
              ({ course, slots }) => {
                const selectedSlot = selectedSlots.find(
                  (slot) =>
                    String(slot.course?._id) ===
                    String(course?._id),
                );

                return (
                  <FormControl
                    key={String(course?._id)}
                    fullWidth
                  >
                    <InputLabel>
                      {course?.code} —{' '}
                      {course?.name}
                    </InputLabel>

                    <Select
                      label={`${course?.code} — ${course?.name}`}
                      value={
                        selectedSlot
                          ? String(selectedSlot._id)
                          : ''
                      }
                      onChange={(event) =>
                        handleCourseSlotChange(
                          course?._id,
                          event.target.value,
                        )
                      }
                    >
                      <MenuItem value="">
                        <em>Do not include</em>
                      </MenuItem>

                      {slots.map((slot) => (
                        <MenuItem
                          key={String(slot._id)}
                          value={String(slot._id)}
                        >
                          {getSlotLabel(slot)}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                );
              },
            )
          )}

          <Divider />

          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Selected slots
            </Typography>

            {selectedSlots.length === 0 ? (
              <Typography sx={{ color: 'text.secondary' }}>
                No slots selected.
              </Typography>
            ) : (
              <Stack spacing={1} sx={{ mt: 1 }}>
                {selectedSlots.map((slot) => (
                  <Chip
                    key={String(slot._id)}
                    label={getSlotLabel(slot)}
                    variant="outlined"
                  />
                ))}
              </Stack>
            )}
          </Box>

          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? (
              <CircularProgress size={22} />
            ) : (
              'Save Draft Schedule'
            )}
          </Button>
        </Stack>
      </Paper>

      {selectedSlots.length > 0 && (
        <Paper sx={{ p: 3 }}>
          <Typography
            variant="h6"
            sx={{
                fontWeight: 700,
                mb: 2,
            }}
          >
            Schedule Preview
          </Typography>

          <WeeklySchedule
            items={selectedSlots.map(
              getSlotScheduleItem,
            )}
          />
        </Paper>
      )}
    </Stack>
  );
}