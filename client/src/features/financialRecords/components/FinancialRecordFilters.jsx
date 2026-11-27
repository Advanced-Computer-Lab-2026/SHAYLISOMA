import { useEffect, useRef, useState } from 'react';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../constants/labels';
import { glass, radius } from '../../../theme/tokens';
import { FINANCIAL_RECORD_STATUSES, FINANCIAL_SETTLEMENT_OPTIONS } from '../staffQuery';

const searchLabel =
  'Search by student ID, request ID, transaction reference or deferred-charge reference';
const fields = [
  { name: 'fromDate', label: 'From date (Cairo)', type: 'date' },
  { name: 'toDate', label: 'To date (Cairo)', type: 'date' },
  {
    name: 'settlementOption',
    label: 'Settlement option',
    options: FINANCIAL_SETTLEMENT_OPTIONS,
    empty: 'All options',
  },
  { name: 'status', label: 'Status', options: FINANCIAL_RECORD_STATUSES, empty: 'All statuses' },
];
const fieldSx = {
  '& .MuiOutlinedInput-root': {
    ...glass.tile,
    borderRadius: `${radius.control}px`,
  },
};

// REQ-99, REQ-100
export default function FinancialRecordFilters({ values, onChange, error }) {
  const [search, setSearch] = useState(values.search);
  const input = useRef(null);
  const timer = useRef(null);
  const latest = useRef({ values, onChange });

  useEffect(() => {
    latest.current = { values, onChange };
  }, [values, onChange]);

  useEffect(() => {
    function focusSearch(event) {
      if (
        event.key !== '/' ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="combobox"]')
      )
        return;
      event.preventDefault();
      input.current?.focus();
    }
    window.addEventListener('keydown', focusSearch);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('keydown', focusSearch);
    };
  }, []);

  function changeSearch(event) {
    const next = event.target.value;
    setSearch(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const current = latest.current;
      if (next.trim() !== current.values.search)
        current.onChange({ ...current.values, search: next.trim() });
    }, 300);
  }

  function clearFilters() {
    clearTimeout(timer.current);
    setSearch('');
    onChange({ search: '', settlementOption: '', status: '', fromDate: '', toDate: '' });
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 1.25,
        px: { xs: 2, sm: 2.5 },
        py: 2,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <TextField
        fullWidth
        size="small"
        value={search}
        inputRef={input}
        onChange={changeSearch}
        placeholder={searchLabel}
        sx={fieldSx}
        slotProps={{
          htmlInput: { 'aria-label': searchLabel },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchRounded fontSize="small" />
              </InputAdornment>
            ),
            endAdornment: (
              <InputAdornment position="end">
                <Box component="kbd" aria-hidden sx={{ fontFamily: 'inherit' }}>
                  /
                </Box>
              </InputAdornment>
            ),
          },
        }}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'flex-start' }}>
        {fields.map(({ name, label, type, options, empty }) => {
          const id = 'financial-filter-' + name;
          const fieldError = error?.fieldErrors?.[name];
          return (
            <Box key={name} sx={{ flex: { xs: '1 1 135px', md: '0 1 185px' }, minWidth: 0 }}>
              <Typography
                id={id + '-label'}
                component="label"
                htmlFor={id}
                variant="overline"
                sx={{
                  display: 'block',
                  color: 'text.secondary',
                  textTransform: 'uppercase',
                  mb: 0.25,
                }}
              >
                {label}
              </Typography>
              <TextField
                id={id}
                fullWidth
                size="small"
                type={type}
                select={!!options}
                value={values[name]}
                onChange={(event) => onChange({ ...values, [name]: event.target.value })}
                error={Boolean(fieldError)}
                helperText={fieldError}
                sx={fieldSx}
                slotProps={
                  options ? { select: { displayEmpty: true, labelId: id + '-label' } } : undefined
                }
              >
                {options && [
                  <MenuItem key="" value="">
                    {empty}
                  </MenuItem>,
                  ...options.map((value) => (
                    <MenuItem key={value} value={value}>
                      {labelFor(value)}
                    </MenuItem>
                  )),
                ]}
              </TextField>
            </Box>
          );
        })}
        <Button
          size="small"
          onClick={clearFilters}
          disabled={!search && !Object.values(values).some(Boolean)}
          sx={{ ml: 'auto', alignSelf: 'end', color: 'accent.700' }}
        >
          Clear filters
        </Button>
      </Box>
    </Box>
  );
}
