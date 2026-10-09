// REQ-57
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

import { useToast } from '../../../hooks/useToast.js';
import {
  getMySchedulingPreferences,
  saveMySchedulingPreferences,
} from '../api.js';
import {
  DAYS,
  PREFERENCE_KINDS,
} from '../../../constants/enums.js';
import {
  labelFor,
  optionsFor,
} from '../../../constants/labels.js';

const MAX_PREFERENCES = 50;

const EMPTY_ITEM = {
  kind: PREFERENCE_KINDS.PREFERRED_DAY,
  value: '',
  priority: 1,
};

function createItem(priority = 1) {
  return {
    ...EMPTY_ITEM,
    priority,
  };
}

function formatDeadline(deadline) {
  if (!deadline) return 'No deadline available';

  return new Date(deadline).toLocaleString();
}

function isDeadlinePassed(deadline) {
  if (!deadline) return false;
  return new Date() > new Date(deadline);
}

function getValueOptions(kind) {
  switch (kind) {
    case PREFERENCE_KINDS.PREFERRED_DAY:
    case PREFERENCE_KINDS.AVOIDED_DAY:
    case PREFERENCE_KINDS.DAY_OFF:
      return optionsFor(DAYS);

    default:
      return [];
  }
}

function getKindLabel(kind) {
  return labelFor(kind);
}

// Kept in priority order in state, so the list index is always the item being edited
const byPriority = (list = []) =>
  [...list].sort((a, b) => Number(a.priority) - Number(b.priority));

function isDayKind(kind) {
  return [
    PREFERENCE_KINDS.PREFERRED_DAY,
    PREFERENCE_KINDS.AVOIDED_DAY,
    PREFERENCE_KINDS.DAY_OFF,
  ].includes(kind);
}

function isTimeKind(kind) {
  return [
    PREFERENCE_KINDS.PREFERRED_TIME,
    PREFERENCE_KINDS.AVOIDED_TIME,
  ].includes(kind);
}

function isGroupKind(kind) {
  return kind === PREFERENCE_KINDS.PREFERRED_GROUP;
}

function validateItems(items) {
  const priorities = items.map((item) => item.priority);

  if (new Set(priorities).size !== priorities.length) {
    return 'Each preference must have a unique priority.';
  }

  for (const item of items) {
    if (!item.value) {
      return 'Every preference must have a value.';
    }

    if (isTimeKind(item.kind)) {
      const timeRangePattern =
        /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

      if (!timeRangePattern.test(item.value)) {
        return 'Time ranges must use HH:mm-HH:mm format.';
      }

      const [start, end] = item.value.split('-');

      if (start >= end) {
        return 'The end time must be later than the start time.';
      }
    }

    if (isGroupKind(item.kind) && !/^\d+$/.test(item.value)) {
      return 'Group number must be a positive integer.';
    }
  }

  return null;
}

export default function SchedulingPreferencesPage() {
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');
  const [term, setTerm] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const deadlinePassed = useMemo(
    () => isDeadlinePassed(term?.advisingDeadline),
    [term?.advisingDeadline],
  );

  useEffect(() => {
    async function loadPreferences() {
      try {
        setLoading(true);
        setError('');

        const { data } = await getMySchedulingPreferences();

        setTerm(data?.term ?? null);
        setItems(byPriority(data?.preference?.items));
        setNote(data?.preference?.note ?? '');
      } catch (err) {
        const message =
          err?.response?.data?.message ||
          err?.message ||
          'Failed to load scheduling preferences.';

        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadPreferences();
  }, []);

  function addPreference() {
    if (items.length >= MAX_PREFERENCES) {
      toast.error(`You can add at most ${MAX_PREFERENCES} preferences.`);
      return;
    }

    const nextPriority =
      items.length === 0
        ? 1
        : Math.max(...items.map((item) => item.priority)) + 1;

    setItems((current) => [
      ...current,
      createItem(nextPriority),
    ]);
  }

  function removePreference(index) {
    setItems((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function updatePreference(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (field === 'kind') {
          return {
            ...item,
            kind: value,
            value: '',
          };
        }

        return {
          ...item,
          [field]:
            field === 'priority' ? Number(value) : value,
        };
      }),
    );
  }

  async function handleSave() {
    const validationError = validateItems(items);

    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);

      const { data } = await saveMySchedulingPreferences({
        items: items.map(({ kind, value, priority }) => ({ kind, value, priority })),
        note,
      });

      setItems(byPriority(data?.items));
      setNote(data?.note ?? '');

      toast.success('Scheduling preferences saved successfully.');
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save scheduling preferences.';

      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>Loading scheduling preferences...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" fontWeight={700}>
            Scheduling Preferences
          </Typography>

          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ mt: 1 }}
          >
            Tell us how you would prefer your advising schedule to
            look. These preferences are considered when possible,
            but they are not guarantees.
          </Typography>
        </Box>

        {error && (
          <Alert severity="error">
            {error}
          </Alert>
        )}

        {term && (
          <Alert severity={deadlinePassed ? 'warning' : 'info'}>
            <strong>
              Advising deadline:
            </strong>{' '}
            {formatDeadline(term.advisingDeadline)}

            {deadlinePassed && (
              <>
                {' '}
                You can no longer update your scheduling
                preferences.
              </>
            )}
          </Alert>
        )}

        <Card>
          <CardContent>
            <Stack spacing={3}>
              <Box>
                <Typography variant="h6" fontWeight={600}>
                  Your Preferences
                </Typography>

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mt: 0.5 }}
                >
                  Priority 1 is your highest-priority preference.
                </Typography>
              </Box>

              <Divider />

              {items.length === 0 ? (
                <Alert severity="info">
                  You have not submitted any scheduling preferences.
                  You can still receive an advising schedule.
                </Alert>
              ) : (
                <Stack spacing={2}>
                  {items.map((item, index) => {
                      const valueOptions = getValueOptions(item.kind);

                      return (
                        <Card
                          key={index}
                          variant="outlined"
                        >
                          <CardContent>
                            <Stack spacing={2}>
                              <Stack
                                direction={{
                                  xs: 'column',
                                  md: 'row',
                                }}
                                spacing={2}
                                sx={{
                                  alignItems: {
                                    xs: 'stretch',
                                    md: 'center',
                                  },
                                }}
                              >
                                <FormControl
                                  fullWidth
                                  size="small"
                                >
                                  <InputLabel>
                                    Preference
                                  </InputLabel>

                                  <Select
                                    value={item.kind}
                                    label="Preference"
                                    disabled={deadlinePassed}
                                    onChange={(event) =>
                                      updatePreference(
                                        index,
                                        'kind',
                                        event.target.value,
                                      )
                                    }
                                  >
                                    {Object.values(
                                      PREFERENCE_KINDS,
                                    ).map((kind) => (
                                      <MenuItem
                                        key={kind}
                                        value={kind}
                                      >
                                        {getKindLabel(kind)}
                                      </MenuItem>
                                    ))}
                                  </Select>
                                </FormControl>

                                <TextField
                                  label="Priority"
                                  type="number"
                                  size="small"
                                  value={item.priority}
                                  disabled={deadlinePassed}
                                  slotProps={{
                                    htmlInput: { min: 1, max: 100 },
                                  }}
                                  onChange={(event) =>
                                    updatePreference(
                                      index,
                                      'priority',
                                      event.target.value,
                                    )
                                  }
                                  sx={{
                                    width: {
                                      xs: '100%',
                                      md: 130,
                                    },
                                  }}
                                />

                                <Button
                                  variant="outlined"
                                  color="error"
                                  disabled={deadlinePassed}
                                  onClick={() =>
                                    removePreference(index)
                                  }
                                >
                                    Remove
                                </Button>
                              </Stack>

                              {isDayKind(item.kind) &&
                                valueOptions.length > 0 && (
                                  <FormControl
                                    fullWidth
                                    size="small"
                                  >
                                    <InputLabel>
                                      Day
                                    </InputLabel>

                                    <Select
                                      value={item.value}
                                      label="Day"
                                      disabled={deadlinePassed}
                                      onChange={(event) =>
                                        updatePreference(
                                          index,
                                          'value',
                                          event.target.value,
                                        )
                                      }
                                    >
                                      {valueOptions.map(
                                        (option) => (
                                          <MenuItem
                                            key={option.value}
                                            value={option.value}
                                          >
                                            {option.label}
                                          </MenuItem>
                                        ),
                                      )}
                                    </Select>
                                  </FormControl>
                                )}

                              {isTimeKind(item.kind) && (
                                <TextField
                                  label="Time range"
                                  placeholder="08:15-11:30"
                                  value={item.value}
                                  disabled={deadlinePassed}
                                  helperText="Use HH:mm-HH:mm"
                                  fullWidth
                                  size="small"
                                  onChange={(event) =>
                                    updatePreference(
                                      index,
                                      'value',
                                      event.target.value,
                                    )
                                  }
                                />
                              )}

                              {isGroupKind(item.kind) && (
                                <TextField
                                  label="Preferred group"
                                  placeholder="1"
                                  value={item.value}
                                  disabled={deadlinePassed}
                                  fullWidth
                                  size="small"
                                  slotProps={{
                                    htmlInput: { inputMode: 'numeric' },
                                  }}
                                  onChange={(event) =>
                                    updatePreference(
                                      index,
                                      'value',
                                      event.target.value,
                                    )
                                  }
                                />
                              )}

                              {item.value && (
                                <Chip
                                  label={`${getKindLabel(
                                    item.kind,
                                  )}: ${item.value}`}
                                  size="small"
                                  sx={{ width: 'fit-content' }}
                                />
                              )}
                            </Stack>
                          </CardContent>
                        </Card>
                      );
                    })}
                </Stack>
              )}

              {!deadlinePassed && (
                <Button
                  variant="outlined"
                  startIcon={<AddIcon />}
                  onClick={addPreference}
                  disabled={
                    saving || items.length >= MAX_PREFERENCES
                  }
                  sx={{ width: 'fit-content' }}
                >
                  Add Preference
                </Button>
              )}

              <TextField
                label="Optional note"
                multiline
                minRows={3}
                maxRows={6}
                fullWidth
                value={note}
                disabled={deadlinePassed}
                onChange={(event) =>
                  setNote(event.target.value)
                }
                helperText={`${note.length}/1000`}
                slotProps={{
                  htmlInput: {
                    maxLength: 1000,
                  },
                }}
              />

              {!deadlinePassed && (
                <Button
                  variant="contained"
                  onClick={handleSave}
                  disabled={saving}
                  sx={{ width: 'fit-content' }}
                >
                  {saving ? 'Saving...' : 'Save Preferences'}
                </Button>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Alert severity="warning">
          Scheduling preferences are requests, not guarantees.
          Mandatory courses, prerequisites, course offerings,
          capacity, schedule clashes, credit-hour limits, and
          approved extra-hour rules always take priority.
        </Alert>
      </Stack>
    </Box>
  );
}