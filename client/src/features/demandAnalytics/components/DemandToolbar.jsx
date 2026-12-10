import TuneRounded from '@mui/icons-material/TuneRounded';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Popover from '@mui/material/Popover';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import FilterBar from '../../../components/common/FilterBar';
import { MAJORS, SLOT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { glass } from '../../../theme/tokens';

const termLabel = ({ season, academicYear }) => `${labelFor(season)} ${academicYear}`;
const enumOptions = (entries) =>
  Object.values(entries).map((value) => ({ value, label: labelFor(value) }));

export default function DemandToolbar({
  filters,
  terms,
  showTerm = true,
  onFilter,
  showSearch,
  search,
  onSearch,
  resultCount,
}) {
  const [anchor, setAnchor] = useState(null);
  const [draft, setDraft] = useState({});
  const panelId = useId();
  const activeCount = Object.keys(filters).filter((key) => showTerm || key !== 'term').length;
  const defaultTerm = terms.find(({ isCurrent }) => isCurrent) ?? terms[0];
  const fields = [
    ...(showTerm
      ? [
          {
            name: 'term',
            label: 'Academic term',
            emptyLabel: defaultTerm ? `Default · ${termLabel(defaultTerm)}` : 'Default term',
            options: terms.map((term) => ({ value: term._id, label: termLabel(term) })),
          },
        ]
      : []),
    { name: 'major', label: 'Major', options: enumOptions(MAJORS) },
    {
      name: 'semester',
      label: 'Semester',
      options: Array.from({ length: 10 }, (_, i) => ({
        value: String(i + 1),
        label: `Semester ${i + 1}`,
      })),
    },
    { name: 'component', label: 'Component', options: enumOptions(SLOT_TYPES) },
  ];

  function apply(next) {
    onFilter(
      Object.fromEntries(
        Object.entries({ ...next, ...(!showTerm && { term: filters.term }) }).filter(
          ([, value]) => value,
        ),
      ),
    );
    setAnchor(null);
  }

  return (
    <Box sx={{ mb: 1.75 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        {showSearch && (
          <FilterBar
            values={{ search }}
            onChange={({ search: value }) => onSearch(value)}
            searchPlaceholder="Search by course code or course name..."
            searchMaxLength={100}
            searchDelay={0}
            clearValues={{ search }}
            sx={{ flex: '1 1 440px', maxWidth: 440, mb: 0 }}
          />
        )}
        <IconButton
          aria-label={activeCount ? `Open filters (${activeCount} active)` : 'Open filters'}
          aria-haspopup="dialog"
          aria-expanded={Boolean(anchor)}
          aria-controls={anchor ? panelId : undefined}
          onClick={(event) => {
            setDraft(filters);
            setAnchor(event.currentTarget);
          }}
          sx={{ ...glass.pill, borderRadius: 999, width: 44, height: 44, flexShrink: 0 }}
        >
          <Badge badgeContent={activeCount} color="secondary">
            <TuneRounded fontSize="small" />
          </Badge>
        </IconButton>
      </Box>
      {showSearch && typeof resultCount === 'number' && (
        <Typography role="status" variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {resultCount.toLocaleString('en-US')} matching course{' '}
          {resultCount === 1 ? 'offering' : 'offerings'}
        </Typography>
      )}
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        slotProps={{
          paper: {
            id: panelId,
            role: 'dialog',
            'aria-labelledby': `${panelId}-title`,
            sx: {
              mt: 0.5,
              width: 'calc(280px * var(--ui-zoom, 1))',
              maxWidth: 'calc(100vw - 24px)',
            },
          },
        }}
      >
        <Box
          component="form"
          onSubmit={(event) => {
            event.preventDefault();
            apply(draft);
          }}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1,
            p: 1.5,
            zoom: 'var(--ui-zoom, 1)',
          }}
        >
          <Typography id={`${panelId}-title`} variant="h6" sx={{ gridColumn: '1 / -1' }}>
            Filter offerings
          </Typography>
          {fields.map(({ name, label, emptyLabel, options }) => (
            <TextField
              key={name}
              select
              size="small"
              sx={{ gridColumn: name === 'term' || name === 'component' ? '1 / -1' : undefined }}
              label={label}
              value={draft[name] ?? ''}
              disabled={!options.length}
              onChange={(event) => setDraft({ ...draft, [name]: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            >
              <MenuItem value="">{emptyLabel ?? 'All'}</MenuItem>
              {options.map(({ value, label: optionLabel }) => (
                <MenuItem key={value} value={value}>
                  {optionLabel}
                </MenuItem>
              ))}
            </TextField>
          ))}
          <Box
            sx={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'space-between', gap: 1 }}
          >
            <Button size="small" color="inherit" onClick={() => apply({})}>
              Clear filters
            </Button>
            <Button size="small" type="submit" variant="contained">
              Apply filters
            </Button>
          </Box>
        </Box>
      </Popover>
    </Box>
  );
}
