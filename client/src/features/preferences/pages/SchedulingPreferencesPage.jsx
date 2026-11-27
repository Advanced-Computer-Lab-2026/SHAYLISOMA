// REQ-57
import { useEffect, useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormHelperText from '@mui/material/FormHelperText';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Select from '@mui/material/Select';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';

import { useToast } from '../../../hooks/useToast.js';
import { getMySchedulingPreferences, saveMySchedulingPreferences } from '../api.js';
import { DAYS, PREFERENCE_KINDS } from '../../../constants/enums.js';
import { DAY_SLOTS } from '../../../constants/app.js';
import { labelFor, optionsFor } from '../../../constants/labels.js';
import ErrorState from '../../../components/common/ErrorState.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { Chip, Facts, Panel } from '../../../components/layout/surfaces.jsx';
import { rowRule } from '../../../components/layout/surfaceTokens.js';
import { Stagger, StaggerItem } from '../../../motion/index.js';
import { displayFamily, monoFamily, palette, tones } from '../../../theme/tokens.js';
import { formatDateTime, formatShortDateTime } from '../../../utils/format.js';
import { minutesFromTime } from '../../schedules/scheduleCalendar.js';
import WeekBand from '../../registration/components/WeekBand.jsx';
import { preferenceValueLabel } from '../preferenceLabels.js';

const MAX_PREFERENCES = 50;
const PAGE_SIZE = 10;

const breadcrumbs = [{ label: 'Home', to: '/' }, { label: 'Scheduling Preferences' }];
const subtitle =
  'Tell us how you would prefer your advising schedule to look. These preferences are considered when possible, but they are not guarantees.';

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

// Prefer (green), avoid (red) or a day off (gold): how a preference reads at a glance
function leaning(kind) {
  if (kind === PREFERENCE_KINDS.DAY_OFF) return { label: 'Day off', tone: 'orange' };
  if (kind === PREFERENCE_KINDS.AVOIDED_DAY || kind === PREFERENCE_KINDS.AVOIDED_TIME)
    return { label: 'Avoid', tone: 'red' };
  return { label: 'Prefer', tone: 'green' };
}

// "Add a preference" asks what it is about, then prefer or avoid it (docs/approved-designs/Preferences)
const TOPICS = [
  {
    value: 'day',
    label: 'A day',
    question: 'Which day?',
    noun: 'this day',
    prefer: PREFERENCE_KINDS.PREFERRED_DAY,
    avoid: PREFERENCE_KINDS.AVOIDED_DAY,
  },
  {
    value: 'time',
    label: 'A time of day',
    question: 'Which times? (HH:mm-HH:mm)',
    noun: 'these times',
    prefer: PREFERENCE_KINDS.PREFERRED_TIME,
    avoid: PREFERENCE_KINDS.AVOIDED_TIME,
  },
  {
    value: 'group',
    label: 'A group',
    question: 'Which group?',
    noun: 'this group',
    prefer: PREFERENCE_KINDS.PREFERRED_GROUP,
  },
  {
    value: 'dayoff',
    label: 'A day off',
    question: 'Which day off?',
    only: PREFERENCE_KINDS.DAY_OFF,
  },
];

const TIME_RANGE_PATTERN = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

function isValidPriority(priority) {
  return Number.isInteger(priority) && priority >= 1 && priority <= 100;
}

function missingValueMessage(kind) {
  if (isDayKind(kind)) return 'Choose a day.';
  if (isTimeKind(kind)) return 'Enter a time range.';
  return 'Enter a group number.';
}

// The value rules on their own (also used by the "Add a preference" box)
function valueError(item) {
  if (!item.value) return missingValueMessage(item.kind);
  if (isTimeKind(item.kind)) {
    const [start, end] = item.value.split('-');
    if (!TIME_RANGE_PATTERN.test(item.value))
      return 'Use the HH:mm-HH:mm format, e.g. 08:15-11:30.';
    if (start >= end) return 'The end time must be later than the start time.';
  } else if (isGroupKind(item.kind) && !/^[1-9]\d*$/.test(item.value)) {
    return 'Group number must be a whole number of 1 or more.';
  }
  return null;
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

    const message = valueError(item);
    if (message) addError(index, 'value', message);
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

// Does a "HH:mm-HH:mm" range overlap one of the five teaching periods?
function rangeCovers(value, period) {
  if (!TIME_RANGE_PATTERN.test(value ?? '')) return false;
  const [start, end] = value.split('-').map(minutesFromTime);
  const slot = DAY_SLOTS[period];
  return start < minutesFromTime(slot.endTime) && end > minutesFromTime(slot.startTime);
}

function matches(item, day, period) {
  if (isDayKind(item.kind)) return item.value === day;
  if (isTimeKind(item.kind)) return rangeCovers(item.value, period);
  return false;
}

/**
 * The tint of one cell of the week, as the advisor would read the list: the most important
 * preference that touches it wins (green prefer, red avoid / day off); the preference being
 * added is outlined.
 */
function weekTone(items, draft) {
  return (day, period) => {
    const top = items.find((item) => matches(item, day, period)); // items are in priority order
    const avoid = top && leaning(top.kind).tone !== 'green';
    const edge = draft && matches(draft, day, period) ? palette.ink[900] : undefined;
    if (!top && !edge) return null;
    return {
      bg: top ? (avoid ? tones.red.bg : tones.green.bg) : undefined,
      edge,
    };
  };
}

const sectionTitle = { fontSize: 16, fontWeight: 600 };

// The day / time / group field for one preference kind (the list's edit row and the add box)
function ValueField({ kind, value, onChange, error, disabled, id }) {
  if (isDayKind(kind)) {
    return (
      <FormControl fullWidth size="small" error={Boolean(error)}>
        <InputLabel id={`${id}-day`}>Day</InputLabel>
        <Select
          labelId={`${id}-day`}
          value={value}
          label="Day"
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {getValueOptions(kind).map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
        {error && <FormHelperText>{error}</FormHelperText>}
      </FormControl>
    );
  }
  if (isTimeKind(kind)) {
    return (
      <TextField
        label="Time range (HH:mm-HH:mm)"
        placeholder="08:15-11:30"
        value={value}
        disabled={disabled}
        error={Boolean(error)}
        helperText={error}
        fullWidth
        size="small"
        slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false } }}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  return (
    <TextField
      label="Preferred group"
      placeholder="1"
      value={value}
      disabled={disabled}
      error={Boolean(error)}
      helperText={error}
      fullWidth
      size="small"
      slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'off' } }}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export default function SchedulingPreferencesPage() {
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [note, setNote] = useState('');
  const [term, setTerm] = useState(null);
  const [savedAt, setSavedAt] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // { [row index]: { priority?, value? } }, shown under the faulty fields
  const [rowErrors, setRowErrors] = useState({});
  // The rows open for editing (rows with an error always open)
  const [editing, setEditing] = useState(() => new Set());
  // "Add a preference": what it is about, and its value
  const [draft, setDraft] = useState({ topic: 'day', value: '' });
  const [draftError, setDraftError] = useState('');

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
        setSavedAt(data?.preference?.updatedAt ?? null);
      } catch (err) {
        const message = err?.message || 'Failed to load scheduling preferences.';

        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadPreferences();
  }, [loadKey]);

  function addPreference(kind) {
    if (items.length >= MAX_PREFERENCES) {
      toast.error(`You can add at most ${MAX_PREFERENCES} preferences.`);
      return;
    }
    const item = { kind, value: draft.value };
    const message = valueError(item);
    if (message) {
      setDraftError(message);
      return;
    }

    const nextPriority =
      items.length === 0 ? 1 : Math.max(...items.map((entry) => entry.priority)) + 1;

    setItems((current) => [...current, { ...item, priority: nextPriority }]);
    setDraft((current) => ({ topic: current.topic, value: '' }));
    setDraftError('');
    // show the page the new preference lands on
    setPage(Math.ceil((items.length + 1) / PAGE_SIZE));
  }

  function removePreference(index) {
    setItems((current) => current.filter((_, itemIndex) => itemIndex !== index));
    // rows below move up, so their errors (and open editors) would point at the wrong row
    setRowErrors({});
    setEditing(new Set());
  }

  function toggleEditing(index) {
    setEditing((current) => {
      const next = new Set(current);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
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
      setSavedAt(data?.updatedAt ?? null);

      setRowErrors({});
      setEditing(new Set());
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
        <Panel>
          <ErrorState
            title="We couldn't load your scheduling preferences"
            message={error}
            onRetry={() => setLoadKey((key) => key + 1)}
          />
        </Panel>
      </PageLayout>
    );
  }

  const daysLeft = term?.advisingDeadline
    ? Math.ceil((new Date(term.advisingDeadline) - new Date()) / 86_400_000)
    : null;
  // The preference being added, read as its "prefer" form for the label and the outline
  const topic = TOPICS.find((entry) => entry.value === draft.topic);
  const draftItem = { kind: topic.prefer ?? topic.only, value: draft.value };
  const draftReady = !valueError(draftItem);
  const draftLabel = draftReady ? preferenceValueLabel(draftItem) : '';

  return (
    <PageLayout
      title="Scheduling Preferences"
      subtitle={subtitle}
      breadcrumbs={breadcrumbs}
      actions={
        <>
          {savedAt && (
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              Saved {formatShortDateTime(savedAt)}
            </Typography>
          )}
          {!deadlinePassed && (
            <Button variant="contained" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save preferences'}
            </Button>
          )}
        </>
      }
    >
      {/* One screen (docs/approved-designs/Preferences): the ranked list, adding one and the week
          it paints on the left; the deadline (black) and the note on the right */}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Panel sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'baseline',
              gap: 1,
              mb: 0.75,
            }}
          >
            <Typography component="h2" sx={sectionTitle}>
              Your preferences, most important first
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', whiteSpace: 'nowrap' }}>
              {items.length} of {MAX_PREFERENCES} · priority 1 first
            </Typography>
          </Box>

          {items.length === 0 ? (
            <EmptyState
              title="No preferences yet"
              description="You have not submitted any scheduling preferences. You can still receive an advising schedule."
              sx={{ py: 1.5 }}
            />
          ) : (
            <Box sx={{ flex: '0 1 auto', minHeight: 72, overflowY: 'auto', mx: -0.5, px: 0.5 }}>
              <Stagger key={currentPage} component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {items.slice(firstShown, firstShown + PAGE_SIZE).map((item, offset) => {
                  const index = firstShown + offset;
                  const open = editing.has(index) || Boolean(rowErrors[index]);
                  const lean = leaning(item.kind);

                  return (
                    <StaggerItem
                      component="li"
                      key={index}
                      index={offset}
                      aria-label={`Preference ${index + 1}`}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '32px minmax(0, 1fr) auto',
                        columnGap: 1.5,
                        rowGap: 1,
                        alignItems: 'center',
                        py: 1,
                        borderTop: offset ? rowRule : 'none',
                      }}
                    >
                      {/* The priority as a bead: the most important one in red */}
                      <Box
                        aria-hidden
                        sx={{
                          width: 30,
                          height: 30,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          fontFamily: monoFamily,
                          fontSize: 13,
                          fontWeight: 600,
                          color: 'common.white',
                          bgcolor: index === 0 ? 'accent.600' : 'grey.900',
                        }}
                      >
                        {Number.isInteger(item.priority) ? item.priority : '–'}
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, fontSize: 15 }}>
                          {getKindLabel(item.kind)}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: 'text.secondary' }} noWrap>
                          {preferenceValueLabel(item)}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Chip tone={lean.tone} sx={{ py: 0.5, px: 1.25 }}>
                          {lean.label}
                        </Chip>
                        {!deadlinePassed && (
                          <>
                            <Button
                              variant="outlined"
                              size="small"
                              aria-expanded={open}
                              onClick={() => toggleEditing(index)}
                              disabled={Boolean(rowErrors[index])}
                            >
                              {open ? 'Done' : 'Edit'}
                            </Button>
                            <Button
                              variant="outlined"
                              color="error"
                              size="small"
                              onClick={() => removePreference(index)}
                              aria-label={`Remove preference ${index + 1}`}
                            >
                              Remove
                            </Button>
                          </>
                        )}
                      </Box>

                      {open && (
                        <Box
                          sx={{
                            gridColumn: '2 / -1',
                            display: 'grid',
                            gap: 1.25,
                            gridTemplateColumns: {
                              xs: '1fr',
                              md: 'minmax(0, 1fr) minmax(0, 1.2fr) 112px',
                            },
                            alignItems: 'start',
                          }}
                        >
                          <FormControl fullWidth size="small">
                            <InputLabel id={`preference-kind-${index}`}>Preference</InputLabel>
                            <Select
                              labelId={`preference-kind-${index}`}
                              value={item.kind}
                              label="Preference"
                              disabled={deadlinePassed}
                              onChange={(event) =>
                                updatePreference(index, 'kind', event.target.value)
                              }
                            >
                              {Object.values(PREFERENCE_KINDS).map((kind) => (
                                <MenuItem key={kind} value={kind}>
                                  {getKindLabel(kind)}
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                          <ValueField
                            id={`preference-${index}`}
                            kind={item.kind}
                            value={item.value}
                            disabled={deadlinePassed}
                            error={rowErrors[index]?.value}
                            onChange={(value) => updatePreference(index, 'value', value)}
                          />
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
                            onChange={(event) =>
                              updatePreference(index, 'priority', event.target.value)
                            }
                          />
                        </Box>
                      )}
                    </StaggerItem>
                  );
                })}
              </Stagger>
            </Box>
          )}

          {pageCount > 1 && (
            <Pagination
              count={pageCount}
              page={currentPage}
              size="small"
              onChange={(_event, next) => setPage(next)}
              sx={{ mt: 0.5, flexShrink: 0, '& ul': { justifyContent: 'center' } }}
            />
          )}

          {/* Add a preference: what it is about, then its value */}
          {!deadlinePassed && (
            <Box sx={{ flexShrink: 0, pt: 1.5, mt: 0.5, borderTop: rowRule }}>
              <Typography component="h2" sx={sectionTitle}>
                Add a preference
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25, mb: 0.75 }}>
                What is it about?
              </Typography>
              <Box
                role="group"
                aria-label="What is it about?"
                sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}
              >
                {TOPICS.map((entry) => (
                  <Chip
                    key={entry.value}
                    active={draft.topic === entry.value}
                    onClick={() => {
                      setDraft({ topic: entry.value, value: '' });
                      setDraftError('');
                    }}
                  >
                    {entry.label}
                  </Chip>
                ))}
              </Box>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 1.25, mb: 0.75 }}>
                {topic.question}
              </Typography>
              {isDayKind(draftItem.kind) ? (
                <Box
                  role="group"
                  aria-label={topic.question}
                  sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}
                >
                  {getValueOptions(draftItem.kind).map((option) => (
                    <Chip
                      key={option.value}
                      active={draft.value === option.value}
                      onClick={() => {
                        setDraft((current) => ({ ...current, value: option.value }));
                        setDraftError('');
                      }}
                    >
                      {option.label}
                    </Chip>
                  ))}
                </Box>
              ) : (
                <Box sx={{ maxWidth: 320 }}>
                  <ValueField
                    id="preference-new"
                    kind={draftItem.kind}
                    value={draft.value}
                    error={draftError}
                    onChange={(value) => {
                      setDraft((current) => ({ ...current, value }));
                      setDraftError('');
                    }}
                  />
                </Box>
              )}
              {draftError && isDayKind(draftItem.kind) && (
                <Typography role="alert" sx={{ fontSize: 12.5, color: 'error.main', mt: 0.5 }}>
                  {draftError}
                </Typography>
              )}
            </Box>
          )}

          {/* The week as the advisor reads the list: takes the leftover height */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              mt: 1.75,
              mb: 0.75,
              flexShrink: 0,
            }}
          >
            <Typography component="h2" sx={sectionTitle}>
              How your week looks to your advisor
            </Typography>
            <Chip tone="green" sx={{ py: 0.25, px: 1 }}>
              Prefer
            </Chip>
            <Chip tone="red" sx={{ py: 0.25, px: 1 }}>
              Avoid
            </Chip>
            {draftReady && !isGroupKind(draftItem.kind) && !deadlinePassed && (
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                · {draftLabel} is what you are adding
              </Typography>
            )}
          </Box>
          <WeekBand
            label="Your preferred and avoided times"
            cellTone={weekTone(items, draftReady && !deadlinePassed ? draftItem : null)}
            sx={{ minHeight: 150 }}
          />
          {/* Prefer it or avoid it: the add buttons under the week, as on the board */}
          {!deadlinePassed && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5, flexShrink: 0 }}>
              {topic.only ? (
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={() => addPreference(topic.only)}
                  disabled={saving || items.length >= MAX_PREFERENCES}
                >
                  Add {draftReady ? `${draftLabel} off` : 'a day off'}
                </Button>
              ) : (
                <>
                  <Button
                    variant="contained"
                    onClick={() => addPreference(topic.prefer)}
                    disabled={saving || items.length >= MAX_PREFERENCES}
                  >
                    Prefer {draftLabel || topic.noun}
                  </Button>
                  {topic.avoid && (
                    <Button
                      variant="outlined"
                      onClick={() => addPreference(topic.avoid)}
                      disabled={saving || items.length >= MAX_PREFERENCES}
                    >
                      Avoid {draftLabel || topic.noun}
                    </Button>
                  )}
                </>
              )}
            </Box>
          )}
        </Panel>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
          {/* What matters first: the deadline and whether preferences can still change */}
          <Panel>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
              Preferences close
            </Typography>
            <Typography
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 26,
                letterSpacing: '-0.03em',
                lineHeight: 1.2,
              }}
            >
              {formatDeadline(term?.advisingDeadline)}
            </Typography>
            <Typography
              role={deadlinePassed ? 'alert' : undefined}
              sx={{ fontSize: 13, color: 'text.secondary', mb: 1.25 }}
            >
              {deadlinePassed
                ? 'You can no longer update your scheduling preferences.'
                : daysLeft !== null
                  ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left · you can still change them`
                  : 'You can still change them'}
            </Typography>
            <Facts
              columns={2}
              sx={{ borderTop: rowRule, pt: 1.25 }}
              items={[
                term && {
                  label: 'Status',
                  value: (
                    <StatusChip
                      size="small"
                      status={deadlinePassed ? 'EXPIRED' : 'OPEN'}
                      label={deadlinePassed ? 'Closed' : 'Open'}
                    />
                  ),
                },
                { label: 'Preferences', value: `${items.length} / ${MAX_PREFERENCES}` },
                term?.season && {
                  label: 'Term',
                  value: `${labelFor(term.season)} ${term.academicYear}`,
                  span: 2,
                },
              ]}
            />
          </Panel>

          <Panel sx={{ flex: 1, minHeight: 220, display: 'flex', flexDirection: 'column' }}>
            <Typography component="h2" sx={sectionTitle}>
              Note to your advisor
            </Typography>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25, mb: 1.25 }}>
              Optional. Say anything the list can&apos;t.
            </Typography>
            <TextField
              aria-label="Optional note"
              multiline
              minRows={3}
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
              sx={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                '& .MuiInputBase-root': { flex: 1, alignItems: 'flex-start' },
                '& .MuiInputBase-input': {
                  height: '100% !important',
                  overflowY: 'auto !important',
                },
              }}
            />
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 1 }}>
              Priority 1 is your highest-priority preference. Preferences are requests, not
              guarantees: mandatory courses, prerequisites, course offerings, capacity, schedule
              clashes, credit-hour limits, and approved extra-hour rules always take priority.
            </Typography>
          </Panel>
        </Box>
      </Box>
    </PageLayout>
  );
}
