import ClearRounded from '@mui/icons-material/ClearRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputBase from '@mui/material/InputBase';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { duration } from '../../motion';
import { pillFieldSx } from '../../theme/fieldProps';
import { glass } from '../../theme/tokens';

/**
 * Search first, then filters, then "Clear", with the result count underneath (AGENTS.md §7.2).
 *
 *   <FilterBar
 *     values={filters}
 *     onChange={setFilters}
 *     searchPlaceholder="Search by name, ID or email"
 *     filters={[
 *       { name: 'type', label: 'Student type', options: optionsFor(STUDENT_TYPES), segmented: true },
 *       { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
 *     ]}
 *     resultCount={meta?.total}
 *     resultLabel="students"
 *   />
 * `values.search` is updated 300ms after the user stops typing; "/" focuses the search box.
 * `segmented: true` shows a filter as an All / A / B segmented control instead of a select.
 * `actionFilterNames` lists values edited by your own `actions` fields, so "Clear" resets them too.
 */
export default function FilterBar({
  values = {},
  onChange,
  filters = [],
  searchPlaceholder = 'Search…',
  showSearch = true,
  resultCount,
  resultLabel = 'results',
  actions,
  actionFilterNames = [],
}) {
  // Bumped by "Clear" so the search box empties at once, even while the page's `values` (e.g.
  // kept in the URL) still hold the old search for a render.
  const [clearSignal, setClearSignal] = useState(0);
  const names = [...filters.map((f) => f.name), ...actionFilterNames];
  const isActive = Boolean(values.search) || names.some((name) => Boolean(values[name]));

  const clearAll = () => {
    const cleared = { ...values, search: '' };
    for (const name of names) cleared[name] = '';
    setClearSignal((signal) => signal + 1);
    onChange(cleared);
  };

  return (
    <Box sx={{ mb: 1.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        {showSearch && (
          <SearchPillInput
            externalValue={values.search ?? ''}
            clearSignal={clearSignal}
            placeholder={searchPlaceholder}
            onDebouncedChange={(search) => onChange({ ...values, search })}
          />
        )}

        {filters.map((filter) =>
          filter.segmented ? (
            <ToggleButtonGroup
              key={filter.name}
              exclusive
              size="small"
              value={values[filter.name] ?? ''}
              onChange={(_event, next) =>
                next !== null && onChange({ ...values, [filter.name]: next })
              }
              aria-label={filter.label}
            >
              <ToggleButton value="">All</ToggleButton>
              {filter.options.map((option) => (
                <ToggleButton key={option.value} value={option.value}>
                  {option.short ?? option.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          ) : (
            <TextField
              key={filter.name}
              select
              size="small"
              value={values[filter.name] ?? ''}
              onChange={(event) => onChange({ ...values, [filter.name]: event.target.value })}
              sx={{ ...pillFieldSx, minWidth: filter.minWidth ?? 150, maxWidth: 260 }}
              slotProps={{
                select: {
                  displayEmpty: true,
                  inputProps: { 'aria-label': filter.label },
                  renderValue: (value) => {
                    const chosen = filter.options.find((option) => option.value === value);
                    return chosen ? (
                      chosen.label
                    ) : (
                      <Box component="span" sx={{ color: 'text.secondary' }}>
                        {filter.label}
                      </Box>
                    );
                  },
                },
              }}
            >
              <MenuItem value="">
                <em>Any {filter.label.toLowerCase()}</em>
              </MenuItem>
              {filter.options.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          ),
        )}

        {actions}

        <AnimatePresence>
          {isActive && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: duration.fast }}
            >
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                startIcon={<ClearRounded />}
                onClick={clearAll}
                sx={{ height: 36, px: 1.75, whiteSpace: 'nowrap' }}
              >
                Clear filters
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </Box>

      {typeof resultCount === 'number' && (
        <Typography
          sx={{
            mt: 1.25,
            px: 0.5,
            fontSize: 12,
            color: 'text.disabled',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {resultCount.toLocaleString('en-US')} {pluralize(resultLabel, resultCount)}
        </Typography>
      )}
    </Box>
  );
}

// "1 students" → "1 student". Labels are plural nouns ("students", "offerings", "results"…).
function pluralize(label, count) {
  if (count !== 1) return label;
  if (/ies$/.test(label)) return label.replace(/ies$/, 'y');
  return label.replace(/s$/, '');
}

function SearchPillInput({ externalValue, clearSignal, placeholder, onDebouncedChange }) {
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
    if (value.trim() === lastSent) return undefined;
    const timer = setTimeout(() => {
      setLastSent(value.trim());
      callback.current(value.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [value, lastSent]);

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
        flex: '1 1 260px',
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
        onChange={(event) => setValue(event.target.value)}
        sx={{ flex: 1, minWidth: 0, fontSize: '0.875rem' }}
        slotProps={{ input: { 'aria-label': placeholder } }}
      />
      <Box
        component="kbd"
        aria-hidden
        sx={{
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
