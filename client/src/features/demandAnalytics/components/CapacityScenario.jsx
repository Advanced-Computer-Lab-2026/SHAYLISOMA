import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../constants/labels';
import { glass, radius, tones } from '../../../theme/tokens';
import { demandAnalyticsApi } from '../api';
import { formatMetric, metricBand } from '../demandMetrics';

const measures = [
  ['capacity', 'Total seats'],
  ['assigned', 'Reserved seats'],
  ['available', 'Available seats'],
  ['unmet', 'Verified unmet demand'],
  ['occupancy', 'Seat occupancy'],
  ['pressure', 'Demand pressure'],
  ['shortage', 'Remaining shortage'],
];
const scenarioNames = {
  add: 'Add a group',
  increase: 'Increase seats',
  reduce: 'Reduce seats',
  consolidate: 'Merge groups',
};

function ComparisonCards({ result, isForecast }) {
  const { current, projected } = result;
  const resolvesShortage = current.shortage > 0 && projected.shortage === 0;
  const order = ['shortage', 'pressure', 'capacity', 'occupancy', 'assigned', 'available', 'unmet'];
  return (
    <Box aria-live="polite" sx={{ mt: 1.5 }}>
      {resolvesShortage && (
        <Alert severity="success" sx={{ mb: 1 }}>
          This change covers the {isForecast ? 'forecast' : 'recorded'} shortage. With current
          reservations, projected occupancy is {formatMetric(projected.occupancy, 'occupancy')}.
        </Alert>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
        {order.map((key) => {
          const label =
            key === 'unmet' && isForecast
              ? 'Accepted-plan demand still to seat'
              : measures.find(([metric]) => metric === key)[1];
          const tone =
            key === 'pressure' || key === 'occupancy' || key === 'shortage'
              ? tones[metricBand(projected, key).tone]
              : undefined;
          return (
            <Box
              key={key}
              sx={{
                ...glass.tile,
                ...(tone && { background: tone.bg, color: tone.fg }),
                borderRadius: `${radius.control}px`,
                p: 1.25,
              }}
            >
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {label}
              </Typography>
              <Typography
                variant="h6"
                aria-label={`Current ${formatMetric(current[key], key)}, simulated ${formatMetric(projected[key], key)}`}
              >
                <Box
                  component="span"
                  sx={{ color: 'text.secondary', textDecoration: 'line-through' }}
                >
                  {formatMetric(current[key], key)}
                </Box>
                {' → '}
                {formatMetric(projected[key], key)}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

export default function CapacityScenario({
  offering,
  component,
  cohort,
  groups,
  pressure,
  suggestion,
}) {
  const isForecast = suggestion?.kind === 'forecast';
  const componentLabel = labelFor(component);
  const noun = componentLabel.toLowerCase();
  const { priority } = metricBand({ pressure }, 'pressure');
  const canExpand = priority === 'High';
  const canReduce = priority === 'Medium' || priority === 'Low';
  const operations = [
    ['increase', `Increase existing ${noun} capacity`, canExpand && groups.length > 0],
    ['add', `Add a new ${noun}`, canExpand],
    ['reduce', `Reduce existing ${noun} capacity`, canReduce && groups.length > 0],
    ['consolidate', `Consolidate two ${noun}s`, canReduce && groups.length > 1],
  ];
  const [open, setOpen] = useState(Boolean(suggestion));
  const [selectedOperation, setOperation] = useState(
    suggestion?.kind === 'consolidate' ? 'consolidate' : 'add',
  );
  const operation =
    operations.find(([value, , enabled]) => value === selectedOperation && enabled)?.[0] ??
    operations.find(([, , enabled]) => enabled)?.[0] ??
    '';
  const [group, setGroup] = useState(suggestion?.source ?? groups[0]?._id ?? '');
  const [target, setTarget] = useState(suggestion?.target ?? '');
  const [capacity, setCapacity] = useState(suggestion?.additionalSeats ?? '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const consolidated = operation === 'consolidate';
  const compareButton = (
    <Button
      type="submit"
      variant="contained"
      size="small"
      disabled={loading || !operation || (consolidated && !target)}
      sx={{ position: 'relative', top: 8, ...(suggestion && { minHeight: 40, flexShrink: 0 }) }}
    >
      {loading ? 'Calculating…' : 'Compare'}
    </Button>
  );

  function change(setter, value) {
    setter(value);
    setResult(null);
    setError(null);
  }

  async function run(event) {
    event.preventDefault();
    if (!operation) return;
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { data } = await demandAnalyticsApi.preview(
        offering,
        component,
        {
          ...cohort,
          demand: isForecast ? 'forecast' : undefined,
        },
        {
          operation,
          ...(operation !== 'add' && { group }),
          ...(consolidated ? { target } : { capacity: Number(capacity) }),
        },
      );
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box sx={{ mt: suggestion ? 0 : 1.5 }}>
      {!suggestion && (
        <Button size="small" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Hide capacity preview' : 'Simulate capacity change'}
        </Button>
      )}
      {open && (
        <>
          {suggestion ? (
            <Typography component="h3" variant="overline" sx={{ mb: 0.75 }}>
              Try a change{' '}
              <Box component="span" sx={{ color: 'text.secondary', textTransform: 'none' }}>
                · Preview only
              </Box>
            </Typography>
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary', my: 1 }}>
              Read-only comparison. Current reservations and verified demand stay fixed in the
              simulation. Confirm room and staffing limits before making changes.
            </Typography>
          )}
          <Box
            component="form"
            onSubmit={run}
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
          >
            {suggestion ? (
              <Box
                role="group"
                aria-label="Capacity scenario"
                sx={{
                  width: '100%',
                  display: 'grid',
                  gap: 0.75,
                  mb: 0.75,
                  gridTemplateColumns: {
                    xs: 'repeat(2, minmax(0, 1fr))',
                    sm: 'repeat(4, minmax(0, 1fr))',
                  },
                }}
              >
                {operations.map(([value, label, enabled]) => (
                  <Button
                    key={value}
                    variant={operation === value ? 'contained' : 'outlined'}
                    aria-pressed={operation === value}
                    aria-label={label}
                    disabled={loading || !enabled}
                    onClick={() => change(setOperation, value)}
                    sx={{ borderRadius: `${radius.control}px`, minHeight: 44, px: 0.75 }}
                  >
                    {scenarioNames[value]}
                  </Button>
                ))}
              </Box>
            ) : (
              <TextField
                select
                size="small"
                label="Scenario"
                value={operation}
                disabled={loading}
                onChange={(event) => change(setOperation, event.target.value)}
              >
                {operations.map(([value, label, enabled]) => (
                  <MenuItem key={value} value={value} disabled={!enabled}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {operation && operation !== 'add' && (
              <TextField
                select
                size="small"
                label={consolidated ? `Source ${noun}` : componentLabel}
                value={group}
                disabled={loading}
                onChange={(event) => {
                  change(setGroup, event.target.value);
                  setTarget('');
                }}
                sx={{ minWidth: 110 }}
              >
                {groups.map((entry) => (
                  <MenuItem key={entry._id} value={entry._id}>
                    {componentLabel} {entry.groupNumber}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {consolidated ? (
              <TextField
                select
                size="small"
                label={`Receiving ${noun}`}
                value={target}
                disabled={loading}
                onChange={(event) => change(setTarget, event.target.value)}
                sx={{ minWidth: 145 }}
                slotProps={{ inputLabel: { shrink: true } }}
              >
                {groups
                  .filter((entry) => entry._id !== group)
                  .map((entry) => (
                    <MenuItem key={entry._id} value={entry._id}>
                      {componentLabel} {entry.groupNumber}
                    </MenuItem>
                  ))}
              </TextField>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, maxWidth: '100%' }}>
                {suggestion && (
                  <IconButton
                    size="small"
                    aria-label="Decrease proposed seats"
                    disabled={
                      loading || !operation || Number(capacity) <= (operation === 'add' ? 1 : 0)
                    }
                    onClick={() => change(setCapacity, Number(capacity) - 1)}
                  >
                    <RemoveRounded fontSize="small" />
                  </IconButton>
                )}
                <TextField
                  label={
                    suggestion && operation === 'add' ? `Seats in new ${noun}` : 'New capacity'
                  }
                  type="number"
                  size="small"
                  value={capacity}
                  required
                  disabled={loading || !operation}
                  onChange={(event) => change(setCapacity, event.target.value)}
                  sx={{ width: 130, minWidth: 0 }}
                  slotProps={{ htmlInput: { min: operation === 'add' ? 1 : 0, step: 1 } }}
                />
                {suggestion && (
                  <IconButton
                    size="small"
                    aria-label="Increase proposed seats"
                    disabled={loading || !operation || Number(capacity) >= Number.MAX_SAFE_INTEGER}
                    onClick={() => change(setCapacity, Number(capacity) + 1)}
                  >
                    <AddRounded fontSize="small" />
                  </IconButton>
                )}
                {compareButton}
              </Box>
            )}
            {consolidated && compareButton}
          </Box>
          {priority === 'Unavailable' && (
            <Typography variant="caption" sx={{ display: 'block', mt: 1, color: 'text.secondary' }}>
              Simulation actions are unavailable because demand pressure cannot be calculated.
            </Typography>
          )}
          {suggestion?.additionalSeats > 0 && operation === 'add' && (
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 0.75, color: 'text.secondary' }}
            >
              Suggested new seats · {suggestion.additionalSeats}
            </Typography>
          )}
          {error && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          {result &&
            (suggestion ? (
              <ComparisonCards result={result} isForecast={isForecast} />
            ) : (
              <Table size="small" aria-label="Capacity simulation results" sx={{ mt: 1 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Measure</TableCell>
                    <TableCell align="right">Current</TableCell>
                    <TableCell align="right">Simulated</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {measures.map(([key, label]) => (
                    <TableRow key={key}>
                      <TableCell component="th" scope="row">
                        {label}
                      </TableCell>
                      <TableCell align="right">{formatMetric(result.current[key], key)}</TableCell>
                      <TableCell align="right">
                        {formatMetric(result.projected[key], key)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ))}
        </>
      )}
    </Box>
  );
}
