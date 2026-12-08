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
import { demandAnalyticsApi } from '../api';
import { formatMetric } from '../demandMetrics';

const operations = [
  ['increase', 'Increase group capacity'],
  ['add', 'Add a group'],
  ['reduce', 'Reduce group capacity'],
  ['consolidate', 'Consolidate two groups'],
];
const measures = [
  ['capacity', 'Total seats'],
  ['assigned', 'Reserved seats'],
  ['available', 'Available seats'],
  ['unmet', 'Verified unmet demand'],
  ['occupancy', 'Seat occupancy'],
  ['pressure', 'Demand pressure'],
  ['shortage', 'Remaining shortage'],
];

export default function CapacityScenario({ offering, component, cohort, groups, suggestion }) {
  const [open, setOpen] = useState(Boolean(suggestion));
  const [operation, setOperation] = useState(
    suggestion?.kind === 'consolidate' ? 'consolidate' : 'add',
  );
  const [group, setGroup] = useState(suggestion?.source ?? groups[0]?._id ?? '');
  const [target, setTarget] = useState(suggestion?.target ?? '');
  const [capacity, setCapacity] = useState(suggestion?.additionalSeats ?? '');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const consolidated = operation === 'consolidate';

  function change(setter, value) {
    setter(value);
    setResult(null);
    setError(null);
  }

  async function run(event) {
    event.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { data } = await demandAnalyticsApi.preview(offering, component, cohort, {
        operation,
        ...(operation !== 'add' && { group }),
        ...(consolidated ? { target } : { capacity: Number(capacity) }),
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Box sx={{ mt: 1.5 }}>
      <Button size="small" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide capacity preview' : 'Simulate capacity change'}
      </Button>
      {open && (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary', my: 1 }}>
            Read-only comparison. Current reservations and verified demand stay fixed in the
            simulation. Confirm room and staffing limits before making changes.
          </Typography>
          <Box
            component="form"
            onSubmit={run}
            sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
          >
            <TextField
              select
              size="small"
              label="Scenario"
              value={operation}
              disabled={loading}
              onChange={(event) => change(setOperation, event.target.value)}
            >
              {operations.map(([value, label]) => (
                <MenuItem
                  key={value}
                  value={value}
                  disabled={
                    value === 'consolidate' ? groups.length < 2 : value !== 'add' && !groups.length
                  }
                >
                  {label}
                </MenuItem>
              ))}
            </TextField>
            {operation !== 'add' && (
              <TextField
                select
                size="small"
                label={consolidated ? 'Source group' : 'Group'}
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
                    Group {entry.groupNumber}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {consolidated ? (
              <TextField
                select
                size="small"
                label="Receiving group"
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
                      Group {entry.groupNumber}
                    </MenuItem>
                  ))}
              </TextField>
            ) : (
              <TextField
                label="New capacity"
                type="number"
                size="small"
                value={capacity}
                required
                disabled={loading}
                onChange={(event) => change(setCapacity, event.target.value)}
                sx={{ width: 130 }}
                slotProps={{ htmlInput: { min: operation === 'add' ? 1 : 0, step: 1 } }}
              />
            )}
            <Button
              type="submit"
              variant="contained"
              size="small"
              disabled={loading || (consolidated && !target)}
            >
              {loading ? 'Calculating…' : 'Compare'}
            </Button>
          </Box>
          {error && (
            <Alert severity="warning" sx={{ mt: 1 }}>
              {error}
            </Alert>
          )}
          {result && (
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
                    <TableCell align="right">{formatMetric(result.projected[key], key)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </Box>
  );
}
