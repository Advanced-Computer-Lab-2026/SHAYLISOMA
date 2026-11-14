// REQ-57
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';

import { useToast } from '../../../hooks/useToast.js';
import { getMySchedulingPreferences, saveMySchedulingPreferences } from '../api.js';
import { DAYS, PREFERENCE_KINDS } from '../../../constants/enums.js';
import { labelFor, optionsFor } from '../../../constants/labels.js';
import ErrorState from '../../../components/common/ErrorState.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import SummaryStrip from '../../schedules/components/SummaryStrip.jsx';
import { Stagger, StaggerItem } from '../../../motion/index.js';
import { monoFamily } from '../../../theme/tokens.js';
import { formatDateTime } from '../../../utils/format.js';

const MAX_PREFERENCES = 50;
const PAGE_SIZE = 10;

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Scheduling Preferences' }];
const subtitle =
  'Tell us how you would prefer your advising schedule to look. These preferences are considered when possible, but they are not guarantees.';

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

  return formatDateTime(deadline); // Cairo time, like the rest of the app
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
const byPriority = (list = []) => [...list].sort((a, b) => Number(a.priority) - Number(b.priority));

function isDayKind(kind) {
  return [
    PREFERENCE_KINDS.PREFERRED_DAY,
    PREFERENCE_KINDS.AVOIDED_DAY,
    PREFERENCE_KINDS.DAY_OFF,
  ].includes(kind);
}

function isTimeKind(kind) {
  return [PREFERENCE_KINDS.PREFERRED_TIME, PREFERENCE_KINDS.AVOIDED_TIME].includes(kind);
}

function isGroupKind(kind) {
  return kind === PREFERENCE_KINDS.PREFERRED_GROUP;
}

const TIME_RANGE_PATTERN = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

function isValidPriority(priority) {
  return Number.isInteger(priority) && priority >= 1 && priority <= 100;
}

function missingValueMessage(kind) {
  if (isDayKind(kind)) return 'Choose a day.';
  if (isTimeKind(kind)) return 'Enter a time range.';
  return 'Enter a group number.';
}

// Same rules as the server (schedulingPreference.validators.js). Returns the errors per row,
// e.g. { 2: { priority: '…', value: '…' } }; empty when everything is fine.
function validateItems(items) {
  const errors = {};
  const addError = (index, field, message) => {
    errors[index] = { ...errors[index], [field]: message };
  };

  items.forEach((item, index) => {
    const duplicated = items.some(
      (other, otherIndex) => otherIndex !== index && other.priority === item.priority,
    );
    if (!isValidPriority(item.priority)) {
      addError(index, 'priority', 'Use a whole number, 1–100.');
    } else if (duplicated) {
      addError(index, 'priority', 'Already used by another preference.');
    }

    if (!item.value) {
      addError(index, 'value', missingValueMessage(item.kind));
    } else if (isTimeKind(item.kind)) {
      const [start, end] = item.value.split('-');
      if (!TIME_RANGE_PATTERN.test(item.value)) {
        addError(index, 'value', 'Use the HH:mm-HH:mm format, e.g. 08:15-11:30.');
      } else if (start >= end) {
        addError(index, 'value', 'The end time must be later than the start time.');
      }
    } else if (isGroupKind(item.kind) && !/^[1-9]\d*$/.test(item.value)) {
      addError(index, 'value', 'Group number must be a whole number of 1 or more.');
    }
  });

  return errors;
}

// The server's field errors ("items.2.priority") in the same per-row shape
function rowErrorsFrom(fieldErrors = {}) {
  const errors = {};
  for (const [field, message] of Object.entries(fieldErrors)) {
    const match = /^items\.(\d+)\.(priority|value|kind)$/.exec(field);
    if (!match) continue;
    const [, index, name] = match;
    const key = name === 'kind' ? 'value' : name;
    errors[index] = { ...errors[index], [key]: message };
  }
  return errors;
}

// After the errors render, bring the first faulty field into view (it may be off-screen)
function scrollToFirstError() {
  requestAnimationFrame(() => {
    document
      .querySelector('.MuiInputBase-root.Mui-error')
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

export default function SchedulingPreferencesPage() {
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');
  const [term, setTerm] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // { [row index]: { priority?, value? } }, shown under the faulty fields
  const [rowErrors, setRowErrors] = useState({});

  const deadlinePassed = useMemo(
    () => isDeadlinePassed(term?.advisingDeadline),
    [term?.advisingDeadline],
  );

  const [loadKey, setLoadKey] = useState(0);

  // The list pages 10 preferences at a time; the page stays valid when rows are removed
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const firstShown = (currentPage - 1) * PAGE_SIZE;

  // Validation errors can sit on another page: open the page of the first one
  function showFirstErrorPage(errors) {
    const indexes = Object.keys(errors).map(Number);
    if (indexes.length) setPage(Math.floor(Math.min(...indexes) / PAGE_SIZE) + 1);
  }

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
        const message = err?.message || 'Failed to load scheduling preferences.';

        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadPreferences();
  }, [loadKey]);

  function addPreference() {
    if (items.length >= MAX_PREFERENCES) {
      toast.error(`You can add at most ${MAX_PREFERENCES} preferences.`);
      return;
    }

    const nextPriority =
      items.length === 0 ? 1 : Math.max(...items.map((item) => item.priority)) + 1;

    setItems((current) => [...current, createItem(nextPriority)]);
    // show the page the new preference lands on
    setPage(Math.ceil((items.length + 1) / PAGE_SIZE));
  }

  function removePreference(index) {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
    // rows below move up, so their errors would point at the wrong row
    setRowErrors({});
  }

  function updatePreference(index, field, value) {
    // editing a field clears its error (a new kind clears the value's error)
    setRowErrors((current) => {
      if (!current[index]) return current;
      const rowError = { ...current[index] };
      delete rowError[field === 'kind' ? 'value' : field];
      return { ...current, [index]: rowError };
    });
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
          // an emptied priority box stays empty instead of turning into 0
          [field]: field === 'priority' && value !== '' ? Number(value) : value,
        };
      }),
    );
  }

  async function handleSave() {
    const errors = validateItems(items);
    setRowErrors(errors);

    if (Object.keys(errors).length > 0) {
      toast.error('Please fix the highlighted preferences.');
      showFirstErrorPage(errors);
      scrollToFirstError();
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

      setRowErrors({});
      toast.success('Scheduling preferences saved successfully.');
    } catch (err) {
      if (err?.fieldErrors) {
        const errors = rowErrorsFrom(err.fieldErrors);
        setRowErrors(errors);
        showFirstErrorPage(errors);
        scrollToFirstError();
      }

      const message = err?.message || 'Failed to save scheduling preferences.';

      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <PageLayout title="Scheduling Preferences" subtitle={subtitle} breadcrumbs={breadcrumbs}>
        <LoadingState variant="details" rows={4} />
      </PageLayout>
    );
  }

  // Never show an empty, savable form when loading failed: saving it would erase the
  // student's saved preferences (REQ-57)
  if (error) {
    return (
      <PageLayout title="Scheduling Preferences" subtitle={subtitle} breadcrumbs={breadcrumbs}>
        <Card>
          <ErrorState
            title="We couldn't load your scheduling preferences"
            message={error}
            onRetry={() => setLoadKey((key) => key + 1)}
          />
        </Card>
      </PageLayout>
    );
  }

  return (
    <PageLayout title="Scheduling Preferences" subtitle={subtitle} breadcrumbs={breadcrumbs}>
      <Stack spacing={2}>
        {/* What matters first: the deadline and whether preferences can still change */}
        {term && (
          <SummaryStrip
            lead={{
              label: 'Advising deadline',
              value: formatDeadline(term.advisingDeadline),
              status: deadlinePassed ? 'EXPIRED' : 'OPEN',
              statusLabel: deadlinePassed ? 'Closed' : 'Open',
            }}
            stats={[{ label: 'Preferences', value: `${items.length} / ${MAX_PREFERENCES}` }]}
          />
        )}
        {term && deadlinePassed && (
          <Alert severity="warning">You can no longer update your scheduling preferences.</Alert>
        )}

        <Card sx={{ p: { xs: 2, md: 2.5 } }}>
          <Stack
            direction="row"
            useFlexGap
            sx={{
              flexWrap: 'wrap',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 1.5,
              mb: 2,
            }}
          >
            <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
              <Typography variant="h5" component="h2">
                Your Preferences
              </Typography>
              <Typography sx={{ mt: 0.5, color: 'text.secondary', fontSize: '0.875rem' }}>
                Priority 1 is your highest-priority preference. Preferences are requests, not
                guarantees: mandatory courses, prerequisites, course offerings, capacity, schedule
                clashes, credit-hour limits, and approved extra-hour rules always take priority.
              </Typography>
            </Box>
            {!deadlinePassed && (
              <Button
                variant="outlined"
                startIcon={<AddIcon />}
                onClick={addPreference}
                disabled={saving || items.length >= MAX_PREFERENCES}
              >
                Add preference
              </Button>
            )}
          </Stack>

          {items.length === 0 ? (
            <EmptyState
              title="No preferences yet"
              description="You have not submitted any scheduling preferences. You can still receive an advising schedule."
              sx={{ py: 3 }}
            />
          ) : (
            <Stagger key={currentPage} component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {items.slice(firstShown, firstShown + PAGE_SIZE).map((item, offset) => {
                const index = firstShown + offset;
                const valueOptions = getValueOptions(item.kind);

                return (
                  <StaggerItem
                    component="li"
                    key={index}
                    index={offset}
                    aria-label={`Preference ${index + 1}`}
                    sx={{
                      // One row per preference: priority, kind, value, priority number, remove
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '32px minmax(0, 1fr) auto',
                        md: '32px minmax(0, 1fr) minmax(0, 1.2fr) 112px auto',
                      },
                      gridTemplateAreas: {
                        xs: '"bead kind kind" "value value value" "priority priority remove"',
                        md: '"bead kind value priority remove"',
                      },
                      columnGap: 1.5,
                      rowGap: 1,
                      alignItems: 'start',
                      py: 0.75,
                      borderTop: '1px solid',
                      borderColor: 'divider',
                    }}
                  >
                    {/* The priority as a flat ink bead */}
                    <Box
                      aria-hidden
                      sx={{
                        gridArea: 'bead',
                        mt: 0.5,
                        width: 32,
                        height: 32,
                        borderRadius: '10px',
                        display: 'grid',
                        placeItems: 'center',
                        fontFamily: monoFamily,
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        color: 'common.white',
                        bgcolor: 'grey.900',
                      }}
                    >
                      {Number.isInteger(item.priority) ? item.priority : '–'}
                    </Box>

                    <FormControl fullWidth size="small" sx={{ gridArea: 'kind' }}>
                      <InputLabel id={`preference-kind-${index}`}>Preference</InputLabel>
                      <Select
                        labelId={`preference-kind-${index}`}
                        value={item.kind}
                        label="Preference"
                        disabled={deadlinePassed}
                        onChange={(event) => updatePreference(index, 'kind', event.target.value)}
                      >
                        {Object.values(PREFERENCE_KINDS).map((kind) => (
                          <MenuItem key={kind} value={kind}>
                            {getKindLabel(kind)}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>

                    <Box sx={{ gridArea: 'value', minWidth: 0 }}>
                      {isDayKind(item.kind) && valueOptions.length > 0 && (
                        <FormControl
                          fullWidth
                          size="small"
                          error={Boolean(rowErrors[index]?.value)}
                        >
                          <InputLabel id={`preference-day-${index}`}>Day</InputLabel>
                          <Select
                            labelId={`preference-day-${index}`}
                            value={item.value}
                            label="Day"
                            disabled={deadlinePassed}
                            onChange={(event) =>
                              updatePreference(index, 'value', event.target.value)
                            }
                          >
                            {valueOptions.map((option) => (
                              <MenuItem key={option.value} value={option.value}>
                                {option.label}
                              </MenuItem>
                            ))}
                          </Select>
                          {rowErrors[index]?.value && (
                            <FormHelperText>{rowErrors[index].value}</FormHelperText>
                          )}
                        </FormControl>
                      )}

                      {isTimeKind(item.kind) && (
                        <TextField
                          label="Time range (HH:mm-HH:mm)"
                          placeholder="08:15-11:30"
                          value={item.value}
                          disabled={deadlinePassed}
                          error={Boolean(rowErrors[index]?.value)}
                          helperText={rowErrors[index]?.value}
                          fullWidth
                          size="small"
                          slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false } }}
                          onChange={(event) => updatePreference(index, 'value', event.target.value)}
                        />
                      )}

                      {isGroupKind(item.kind) && (
                        <TextField
                          label="Preferred group"
                          placeholder="1"
                          value={item.value}
                          disabled={deadlinePassed}
                          error={Boolean(rowErrors[index]?.value)}
                          helperText={rowErrors[index]?.value}
                          fullWidth
                          size="small"
                          slotProps={{
                            htmlInput: { inputMode: 'numeric', autoComplete: 'off' },
                          }}
                          onChange={(event) => updatePreference(index, 'value', event.target.value)}
                        />
                      )}
                    </Box>

                    <TextField
                      label="Priority"
                      type="number"
                      size="small"
                      value={item.priority}
                      disabled={deadlinePassed}
                      error={Boolean(rowErrors[index]?.priority)}
                      helperText={rowErrors[index]?.priority}
                      slotProps={{
                        htmlInput: { min: 1, max: 100, step: 1 },
                      }}
                      onChange={(event) => updatePreference(index, 'priority', event.target.value)}
                      sx={{ gridArea: 'priority' }}
                    />

                    <Button
                      variant="outlined"
                      color="error"
                      size="small"
                      disabled={deadlinePassed}
                      onClick={() => removePreference(index)}
                      aria-label={`Remove preference ${index + 1}`}
                      sx={{ gridArea: 'remove', mt: 0.375 }}
                    >
                      Remove
                    </Button>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}

          {pageCount > 1 && (
            <Pagination
              count={pageCount}
              page={currentPage}
              onChange={(_event, next) => setPage(next)}
              sx={{ mt: 1, '& ul': { justifyContent: 'center' } }}
            />
          )}

          <TextField
            label="Optional note"
            multiline
            minRows={1}
            maxRows={4}
            fullWidth
            value={note}
            disabled={deadlinePassed}
            onChange={(event) => setNote(event.target.value)}
            helperText={`${note.length}/1000`}
            slotProps={{
              htmlInput: {
                maxLength: 1000,
              },
            }}
            sx={{ mt: 1.5 }}
          />

          {!deadlinePassed && (
            <Stack direction="row" sx={{ justifyContent: 'flex-end', mt: 0.5 }}>
              <Button variant="contained" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : 'Save preferences'}
              </Button>
            </Stack>
          )}
        </Card>
      </Stack>
    </PageLayout>
  );
}
