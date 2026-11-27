import ClearRounded from '@mui/icons-material/ClearRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import TuneRounded from '@mui/icons-material/TuneRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import InputBase from '@mui/material/InputBase';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useEffect, useId, useRef, useState } from 'react';
import { glass } from '../../theme/tokens';

function fieldNames(field) {
  return field.type === 'dateRange' ? [field.from, field.to] : [field.name];
}

const emptyValue = (field) => field.emptyValue ?? (field.multiple ? [] : '');
const valuesEqual = (a, b) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((value) => b.includes(value))
    : a === b;
const dateLabel = (value) => value || 'Any';
const fieldValue = (field, values, name = field.name) => values[name] ?? emptyValue(field);

// Pages own applied values, query semantics and pagination. The panel owns its draft only.
export default function FilterBar({
  values = {},
  onChange,
  filters = [],
  chipFilters = [],
  searchPlaceholder = 'Search…',
  searchLabel,
  searchMaxLength,
  searchDelay = 300,
  showSearch = true,
  resultCount,
  resultLabel = 'results',
  clearValues,
  fieldErrors = {},
  sx,
}) {
  const [draft, setDraft] = useState(null);
  const [clearSignal, setClearSignal] = useState(0);
  const trigger = useRef(null);
  const panelId = useId();
  const mobile = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const reset = Object.fromEntries(
    filters.flatMap((field) => fieldNames(field).map((name) => [name, emptyValue(field)])),
  );
  const cleared = { ...reset, ...(showSearch && { search: '' }), ...clearValues };
  const canClear = Object.entries(cleared).some(
    ([name, value]) => !valuesEqual(values[name] ?? value, value),
  );
  const chips = [...filters, ...chipFilters].flatMap((field) => {
    if (field.type === 'dateRange') {
      const from = fieldValue(field, values, field.from);
      const to = fieldValue(field, values, field.to);
      return from || to
        ? [
            {
              key: field.from,
              label: `${field.label}: ${dateLabel(from)} – ${dateLabel(to)}`,
              clear: { [field.from]: '', [field.to]: '' },
            },
          ]
        : [];
    }
    const value = fieldValue(field, values);
    const options = typeof field.options === 'function' ? field.options(values) : field.options;
    const labelFor = (item) => {
      const option = options?.find(({ value }) => value === item);
      return (
        option?.short ??
        option?.label ??
        field.formatValue?.(item) ??
        (field.type === 'date' ? item : field.label)
      );
    };
    return (field.multiple ? value : valuesEqual(value, emptyValue(field)) ? [] : [value]).map(
      (item) => ({
        key: `${field.name}:${item}`,
        label: `${field.label}: ${labelFor(item)}`,
        clear: {
          [field.name]: field.multiple
            ? value.filter((other) => other !== item)
            : emptyValue(field),
        },
      }),
    );
  });
  const draftErrors = Object.fromEntries(
    draft
      ? filters
          .filter(
            ({ type, from, to }) =>
              type === 'dateRange' && draft[from] && draft[to] && draft[to] < draft[from],
          )
          .map(({ to }) => [to, 'End date cannot be before the start date.'])
      : [],
  );
  const close = () => setDraft(null);
  const open = () =>
    setDraft(
      Object.fromEntries(
        filters.flatMap((field) =>
          fieldNames(field).map((name) => [name, fieldValue(field, values, name)]),
        ),
      ),
    );
  const apply = () => {
    if (!draft || Object.keys(draftErrors).length) return;
    if (
      Object.entries(draft).some(
        ([name, value]) => !valuesEqual(values[name] ?? reset[name], value),
      )
    ) {
      onChange({ ...values, ...draft });
    }
    close();
  };

  return (
    <Box role="region" aria-label="List controls" sx={{ mb: 1.75, minWidth: 0, ...sx }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {showSearch && (
          <SearchPillInput
            delay={searchDelay}
            label={searchLabel}
            maxLength={searchMaxLength}
            externalValue={values.search ?? ''}
            clearSignal={clearSignal}
            placeholder={searchPlaceholder}
            onDebouncedChange={(search) => onChange({ ...values, search })}
          />
        )}
        {filters.length > 0 && (
          <IconButton
            ref={trigger}
            aria-label={chips.length ? `Open filters (${chips.length} active)` : 'Open filters'}
            aria-haspopup="dialog"
            aria-expanded={draft !== null}
            aria-controls={draft ? panelId : undefined}
            onClick={open}
            sx={{ ...glass.pill, borderRadius: 999, minWidth: 44, height: 44, gap: 0.5 }}
          >
            <TuneRounded fontSize="small" />
            {chips.length > 0 && (
              <Typography component="span" variant="body2" aria-hidden="true">
                {chips.length}
              </Typography>
            )}
          </IconButton>
        )}
        {chips.length > 0 && (
          <Box
            role="group"
            aria-label="Active filters"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 0.75,
              minWidth: 0,
              maxWidth: '100%',
              flexBasis: { xs: '100%', sm: 'auto' },
            }}
          >
            {chips.map((chip) => (
              <Chip
                key={chip.key}
                size="small"
                label={chip.label}
                title={chip.label}
                aria-label={`Remove ${chip.label} filter`}
                onDelete={() => {
                  if (Object.hasOwn(chip.clear, 'search')) setClearSignal((signal) => signal + 1);
                  onChange({ ...values, ...chip.clear });
                  trigger.current?.focus();
                }}
                sx={{ maxWidth: '100%' }}
              />
            ))}
          </Box>
        )}
        {canClear && (
          <Button
            size="small"
            color="inherit"
            onClick={() => {
              if (Object.hasOwn(cleared, 'search')) setClearSignal((signal) => signal + 1);
              onChange({ ...values, ...cleared });
            }}
          >
            Clear all
          </Button>
        )}
      </Box>
      {typeof resultCount === 'number' && (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {resultCount.toLocaleString('en-US')} {pluralize(resultLabel, resultCount)}
        </Typography>
      )}
      <Dialog
        open={draft !== null}
        onClose={close}
        fullWidth
        maxWidth="sm"
        fullScreen={mobile}
        id={panelId}
        aria-labelledby={`${panelId}-title`}
        slotProps={{ transition: { onExited: () => trigger.current?.focus() } }}
      >
        <DialogTitle
          id={`${panelId}-title`}
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
        >
          Filter results
          <IconButton aria-label="Close filters" onClick={close}>
            <ClearRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent
          dividers
          sx={{
            display: 'grid',
            gap: 1.5,
            pt: 2,
            alignContent: 'start',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          }}
        >
          {draft &&
            filters.map((field) =>
              field.type === 'dateRange' ? (
                <Box
                  key={`${field.from}-${field.to}`}
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridColumn: '1 / -1',
                    gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
                  }}
                >
                  {[
                    [field.from, field.fromLabel ?? 'From date'],
                    [field.to, field.toLabel ?? 'To date'],
                  ].map(([name, label]) => (
                    <FilterField
                      key={name}
                      field={{ ...field, name, label, type: 'date' }}
                      values={draft}
                      error={draftErrors[name] ?? fieldErrors[name]}
                      onChange={setDraft}
                    />
                  ))}
                </Box>
              ) : (
                <FilterField
                  key={field.name}
                  field={field}
                  values={draft}
                  error={fieldErrors[field.name]}
                  onChange={setDraft}
                />
              ),
            )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(reset)} color="inherit">
            Reset
          </Button>
          <Button
            onClick={apply}
            variant="contained"
            disabled={Object.keys(draftErrors).length > 0}
          >
            Apply filters
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function FilterField({ field, values, error, onChange }) {
  const options =
    (typeof field.options === 'function' ? field.options(values) : field.options) ?? [];
  const date = field.type === 'date';
  const value = fieldValue(field, values);
  const selectedValues = field.multiple ? value : value === emptyValue(field) ? [] : [value];
  return (
    <TextField
      select={!date}
      type={date ? 'date' : undefined}
      size="small"
      fullWidth
      label={field.label}
      value={value}
      disabled={field.disabled}
      onChange={(event) => {
        const value = event.target.value;
        onChange((previous) => ({
          ...previous,
          [field.name]: value,
          ...field.onEdit?.(value, previous),
        }));
      }}
      error={Boolean(error)}
      helperText={error}
      slotProps={{
        inputLabel: { shrink: true },
        htmlInput: date ? { 'aria-label': field.label } : undefined,
        select: {
          displayEmpty: true,
          multiple: Boolean(field.multiple),
          renderValue: field.multiple
            ? (selected) =>
                selected
                  .map((value) => options.find((option) => option.value === value)?.label ?? value)
                  .join(', ')
            : undefined,
        },
      }}
    >
      {!date &&
        !field.multiple &&
        !options?.some((option) => option.value === emptyValue(field)) && (
          <MenuItem value={emptyValue(field)}>
            {field.emptyLabel ?? `Any ${field.label.toLowerCase()}`}
          </MenuItem>
        )}
      {!date &&
        selectedValues
          .filter((item) => !options.some((option) => option.value === item))
          .map((item) => (
            <MenuItem key={item} value={item} disabled>
              {field.formatValue?.(item) ?? 'Current selection'}
            </MenuItem>
          ))}
      {!date &&
        options.map((option) => (
          <MenuItem
            key={option.value}
            value={option.value}
            sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
          >
            {option.label}
          </MenuItem>
        ))}
    </TextField>
  );
}

// "1 students" → "1 student". Labels are plural nouns ("students", "offerings", "results"…).
function pluralize(label, count) {
  if (count !== 1) return label;
  if (/ies$/.test(label)) return label.replace(/ies$/, 'y');
  return label.replace(/s$/, '');
}

function SearchPillInput({
  externalValue,
  clearSignal,
  placeholder,
  label,
  maxLength,
  onDebouncedChange,
  delay,
}) {
  const [value, setValue] = useState(externalValue);
  // The last search this box reported (or was given), so it doesn't report it twice
  const [lastSent, setLastSent] = useState(externalValue);
  const [seen, setSeen] = useState({ externalValue, clearSignal });
  const callback = useRef(onDebouncedChange);
  const inputRef = useRef(null);

  // Follow changes made outside the box ("Clear", a reset by the page). A value we just sent
  // coming back is ignored, so text typed since then is never overwritten.
  if (clearSignal !== seen.clearSignal || externalValue !== seen.externalValue) {
    const next = clearSignal !== seen.clearSignal ? '' : externalValue;
    setSeen({ externalValue, clearSignal });
    if (clearSignal !== seen.clearSignal || externalValue !== lastSent) {
      setValue(next);
      setLastSent(next);
    }
  }

  useEffect(() => {
    callback.current = onDebouncedChange;
  });

  useEffect(() => {
    if (!delay || value.trim() === lastSent) return undefined;
    const timer = setTimeout(() => {
      setLastSent(value.trim());
      callback.current(value.trim());
    }, delay);
    return () => clearTimeout(timer);
  }, [value, lastSent, delay]);

  // "/" jumps to the search box (unless you're already typing somewhere)
  useEffect(() => {
    const onKeyDown = (event) => {
      const tag = event.target.tagName?.toLowerCase();
      if (event.key !== '/' || ['input', 'textarea', 'select'].includes(tag)) return;
      if (event.target.isContentEditable) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <Box
      sx={{
        ...glass.pill,
        flex: { xs: '1 1 0', sm: '1 1 240px' },
        minWidth: 0,
        maxWidth: 440,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        height: 38,
        px: 1.75,
        borderRadius: 999,
        transition: 'box-shadow 200ms',
        '&:focus-within': { boxShadow: `${glass.pill.boxShadow}, 0 0 0 4px rgba(10,132,255,.15)` },
      }}
    >
      <SearchRounded sx={{ fontSize: 16, color: 'text.disabled' }} />
      <InputBase
        inputRef={inputRef}
        value={value}
        placeholder={placeholder}
        onChange={(event) => {
          const next = event.target.value;
          setValue(next);
          if (!delay) {
            setLastSent(next);
            onDebouncedChange(next);
          }
        }}
        sx={{ flex: 1, minWidth: 0, fontSize: '0.875rem' }}
        slotProps={{ input: { 'aria-label': label ?? placeholder, maxLength } }}
      />
      <Box
        component="kbd"
        aria-hidden
        sx={{
          display: { xs: 'none', sm: 'block' },
          fontFamily: 'inherit',
          fontSize: 11,
          px: 0.75,
          lineHeight: '18px',
          border: '1px solid rgba(0,0,0,.1)',
          borderRadius: '6px',
          color: 'text.disabled',
        }}
      >
        /
      </Box>
    </Box>
  );
}
