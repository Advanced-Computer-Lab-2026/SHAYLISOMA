import ClearRounded from '@mui/icons-material/ClearRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { duration } from '../../motion';

/**
 * Search box first, then filters, then "Clear filters" and the result count (AGENTS.md §7.2).
 *
 *   const [filters, setFilters] = useState({ search: '', major: '', status: '' });
 *   <FilterBar
 *     values={filters}
 *     onChange={setFilters}
 *     searchPlaceholder="Search by name, ID or email"
 *     filters={[
 *       { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
 *       { name: 'status', label: 'Status', options: optionsFor(WORKFLOW_STATUSES) },
 *     ]}
 *     resultCount={meta?.total}
 *     resultLabel="students"
 *   />
 * `values.search` is updated 300ms after the user stops typing.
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
}) {
  const [resetKey, setResetKey] = useState(0);
  const isActive = Boolean(values.search) || filters.some((f) => Boolean(values[f.name]));

  const clearAll = () => {
    const cleared = { ...values, search: '' };
    for (const filter of filters) cleared[filter.name] = '';
    setResetKey((key) => key + 1);
    onChange(cleared);
  };

  return (
    <Card sx={{ p: 1.5, mb: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
        {showSearch && (
          <SearchInput
            key={resetKey}
            initialValue={values.search ?? ''}
            placeholder={searchPlaceholder}
            onDebouncedChange={(search) => onChange({ ...values, search })}
          />
        )}

        {filters.map((filter) => (
          <TextField
            key={filter.name}
            select
            size="small"
            label={filter.label}
            value={values[filter.name] ?? ''}
            onChange={(event) => onChange({ ...values, [filter.name]: event.target.value })}
            sx={{ minWidth: filter.minWidth ?? 160 }}
          >
            <MenuItem value="">
              <em>All</em>
            </MenuItem>
            {filter.options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
        ))}

        <AnimatePresence>
          {isActive && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: duration.fast }}
            >
              <Button size="small" startIcon={<ClearRounded />} onClick={clearAll}>
                Clear filters
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        <Box sx={{ flexGrow: 1 }} />

        {typeof resultCount === 'number' && (
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
          >
            {resultCount.toLocaleString('en-US')} {resultLabel}
          </Typography>
        )}
        {actions}
      </Box>
    </Card>
  );
}

function SearchInput({ initialValue, placeholder, onDebouncedChange }) {
  const [value, setValue] = useState(initialValue);
  const lastSent = useRef(initialValue);
  const callback = useRef(onDebouncedChange);

  useEffect(() => {
    callback.current = onDebouncedChange;
  });

  useEffect(() => {
    if (value === lastSent.current) return undefined;
    const timer = setTimeout(() => {
      lastSent.current = value;
      callback.current(value.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [value]);

  return (
    <TextField
      size="small"
      value={value}
      placeholder={placeholder}
      onChange={(event) => setValue(event.target.value)}
      sx={{ flex: '1 1 260px', maxWidth: 420 }}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchRounded fontSize="small" sx={{ color: 'text.disabled' }} />
            </InputAdornment>
          ),
        },
        htmlInput: { 'aria-label': placeholder },
      }}
    />
  );
}
