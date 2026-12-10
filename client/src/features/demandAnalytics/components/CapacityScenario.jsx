import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { labelFor } from '../../../constants/labels';
import { glass, radius } from '../../../theme/tokens';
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
const seatCount = (count) => `${formatMetric(count)} ${count === 1 ? 'seat' : 'seats'}`;

function groupAvailability(group) {
  if (!group) return undefined;
  const reserved = group.assignedCount ?? 0;
  const openSeats = group.capacity - reserved;
  return openSeats >= 0
    ? `${reserved} of ${group.capacity} reserved · ${seatCount(openSeats)} open`
    : `${reserved} of ${group.capacity} reserved · ${seatCount(-openSeats)} over capacity`;
}

function Impact({ result, action, isForecast }) {
  const { current, projected } = result;
  const spare = projected.unmet === null ? null : projected.available - projected.unmet;
  return (
    <Box aria-live="polite" sx={{ mt: 2 }}>
      <Box sx={{ ...glass.tile, borderRadius: `${radius.control}px`, p: 1.5 }}>
        <Typography component="h4" variant="h6">
          {isForecast ? 'Forecast shortage' : 'Recorded shortage'}
        </Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, my: 1 }}>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Current
            </Typography>
            <Typography variant="h6">
              {current.shortage === null ? 'Unavailable' : seatCount(current.shortage)}
            </Typography>
          </Box>
          <Box>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              After change
            </Typography>
            <Typography variant="h6">
              {projected.shortage === null ? 'Unavailable' : seatCount(projected.shortage)}
            </Typography>
            {projected.shortage === 0 && spare !== null && spare >= 0 && (
              <Typography variant="body2">
                {seatCount(spare)} to spare after {isForecast ? 'forecast' : 'recorded'} demand
              </Typography>
            )}
          </Box>
        </Box>
        <Typography variant="body2">{action}</Typography>
      </Box>
      <Box component="details" sx={{ mt: 1.5 }}>
        <Typography component="summary" variant="body2" sx={{ cursor: 'pointer' }}>
          Capacity breakdown
        </Typography>
        <Table size="small" aria-label="Capacity simulation breakdown">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Measure</TableCell>
              <TableCell scope="col" align="right">
                Current
              </TableCell>
              <TableCell scope="col" align="right">
                After change
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {measures
              .filter(([key]) => key !== 'shortage')
              .map(([key, label]) => (
                <TableRow key={key}>
                  <TableCell component="th" scope="row">
                    {isForecast && key === 'unmet' ? 'Accepted-plan demand still to seat' : label}
                  </TableCell>
                  <TableCell align="right">{formatMetric(current[key], key)}</TableCell>
                  <TableCell align="right">{formatMetric(projected[key], key)}</TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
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
  const canExpand = priority === 'High' || suggestion?.additionalSeats > 0;
  const canReduce = priority === 'Medium' || priority === 'Low';
  const operations = [
    ['increase', `Expand an existing ${noun}`, canExpand && groups.length > 0],
    ['add', `Open a new ${noun} group`, canExpand],
    ['consolidate', `Merge two ${noun} groups`, canReduce && groups.length > 1],
    ['reduce', `Reduce seats in a ${noun}`, canReduce && groups.length > 0],
  ].filter(([, , enabled]) => enabled);
  const [open, setOpen] = useState(Boolean(suggestion));
  const [selectedOperation, setOperation] = useState(
    suggestion?.kind === 'consolidate' ? 'consolidate' : 'increase',
  );
  const operation = operations.some(([value]) => value === selectedOperation)
    ? selectedOperation
    : operations[0]?.[0];
  const [group, setGroup] = useState(suggestion?.source ?? groups[0]?._id ?? '');
  const [target, setTarget] = useState(suggestion?.target ?? '');
  const [seats, setSeats] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const sourceGroup = groups.find(({ _id }) => _id === group);
  const targetGroup = groups.find(({ _id }) => _id === target);
  const isMerge = operation === 'consolidate';
  const isIncrease = operation === 'increase';
  const isAdd = operation === 'add';
  const capacity = isIncrease ? (sourceGroup?.capacity ?? 0) + Number(seats) : Number(seats);
  const shortage = suggestion?.additionalSeats;
  const groupName = (entry) => `${componentLabel} ${entry.groupNumber}`;
  const sourceName = sourceGroup && groupName(sourceGroup);
  const targetName = targetGroup && groupName(targetGroup);
  const isSuggestedMerge =
    isMerge &&
    suggestion?.kind === 'consolidate' &&
    group === suggestion.source &&
    target === suggestion.target;
  const canPreview =
    operation &&
    (isAdd || sourceGroup) &&
    (isMerge
      ? targetGroup
      : seats !== '' &&
        Number.isSafeInteger(capacity) &&
        (isAdd || isIncrease ? Number(seats) > 0 : capacity >= 0));

  function change(setter, value) {
    setter(value);
    setResult(null);
    setError(null);
  }

  async function run(event) {
    event.preventDefault();
    if (!canPreview || loading) return;
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { data } = await demandAnalyticsApi.preview(
        offering,
        component,
        { ...cohort, demand: isForecast ? 'forecast' : undefined },
        { operation, ...(!isAdd && { group }), ...(isMerge ? { target } : { capacity }) },
      );
      const action = isAdd
        ? `Adds one ${noun} group with ${seatCount(capacity)}. Confirm a room and instructor.`
        : isMerge
          ? `Moves reservations from ${sourceName} to ${targetName} and frees one ${noun} group. Confirm room and staffing before scheduling the merge.`
          : `${sourceName} changes from ${seatCount(sourceGroup.capacity)} to ${seatCount(capacity)}.${isIncrease ? ' Confirm room capacity.' : ''}`;
      setResult({ ...data, action });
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
          <Typography component="h3" variant="h6">
            {shortage > 0
              ? 'Review seat shortage'
              : suggestion?.kind === 'consolidate'
                ? 'Review unused capacity'
                : 'Preview a capacity change'}
          </Typography>
          {shortage > 0 && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              {formatMetric(shortage)} more {shortage === 1 ? 'seat' : 'seats'} needed
            </Typography>
          )}
          {suggestion?.kind === 'consolidate' && (
            <Box sx={{ mt: 0.5, display: 'grid', gap: 0.5 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                <strong>Merge groups</strong> to free up one teaching group, or{' '}
                <strong>reduce seats</strong> to lower a group’s capacity while keeping it open.
              </Typography>
              {isSuggestedMerge && (
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  In this merge, {targetName} would take over the reservations from {sourceName},
                  and {sourceName} could close. After accommodating students with recorded unmet
                  demand, the remaining groups would have{' '}
                  <strong>{seatCount(suggestion.seatsAfterDemand)} spare</strong>.
                </Typography>
              )}
            </Box>
          )}
          {operations.length > 0 ? (
            <Box
              component="form"
              onSubmit={run}
              sx={{
                mt: 1.5,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-start',
                gap: 1.5,
              }}
            >
              {operations.length > 1 && (
                <Box
                  role="group"
                  aria-label="Capacity actions"
                  sx={{ width: '100%', display: 'flex', flexWrap: 'wrap', gap: 1 }}
                >
                  {operations.map(([value, label]) => (
                    <Button
                      key={value}
                      size="small"
                      variant={operation === value ? 'contained' : 'outlined'}
                      aria-pressed={operation === value}
                      disabled={loading}
                      onClick={() => {
                        change(setOperation, value);
                        setSeats('');
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </Box>
              )}
              {!isAdd && (
                <TextField
                  select
                  size="small"
                  label={isMerge ? 'Move students from' : 'Group to change'}
                  helperText={isMerge ? groupAvailability(sourceGroup) : undefined}
                  value={group}
                  disabled={loading}
                  sx={{ minWidth: 142 }}
                  onChange={(event) => {
                    change(setGroup, event.target.value);
                    setTarget('');
                  }}
                >
                  {groups.map((entry) => (
                    <MenuItem key={entry._id} value={entry._id}>
                      {groupName(entry)} ·{' '}
                      {isMerge ? groupAvailability(entry) : seatCount(entry.capacity)}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              {isMerge ? (
                <TextField
                  select
                  size="small"
                  label="Move students into"
                  helperText={groupAvailability(targetGroup)}
                  value={target}
                  disabled={loading}
                  slotProps={{ inputLabel: { shrink: true } }}
                  sx={{ minWidth: 142 }}
                  onChange={(event) => change(setTarget, event.target.value)}
                >
                  {groups
                    .filter((entry) => entry._id !== group)
                    .map((entry) => (
                      <MenuItem key={entry._id} value={entry._id}>
                        {groupName(entry)} ·{' '}
                        {isMerge ? groupAvailability(entry) : seatCount(entry.capacity)}
                      </MenuItem>
                    ))}
                </TextField>
              ) : (
                <TextField
                  type="number"
                  size="small"
                  required
                  disabled={loading}
                  value={seats}
                  label={
                    isIncrease ? 'Seats to add' : isAdd ? 'New group capacity' : 'New seat limit'
                  }
                  helperText={
                    isIncrease && seats !== '' && Number.isSafeInteger(capacity)
                      ? `${seatCount(capacity)} in the group after expansion`
                      : undefined
                  }
                  onChange={(event) => change(setSeats, event.target.value)}
                  sx={{ width: 180 }}
                  slotProps={{ htmlInput: { min: isAdd || isIncrease ? 1 : 0, step: 1 } }}
                />
              )}
              <Box sx={{ flexBasis: '100%' }}>
                <Button type="submit" variant="contained" disabled={loading || !canPreview}>
                  {loading ? 'Calculating…' : 'Preview impact'}
                </Button>
              </Box>
            </Box>
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
              No capacity actions are available for this component.
            </Typography>
          )}
          {error && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          {result && <Impact result={result} action={result.action} isForecast={isForecast} />}
        </>
      )}
    </Box>
  );
}
