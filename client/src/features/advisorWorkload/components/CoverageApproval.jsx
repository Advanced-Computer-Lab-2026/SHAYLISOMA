import { createPortal } from 'react-dom';
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { formatDateTime } from '../../../utils/format';
import { advisorWorkloadApi as api } from '../api';

export function WorkloadImpact({ advisor, moved }) {
  if (!advisor) return null;
  const { name, workload, capacity } = advisor;
  const after = workload - moved;
  const scale = capacity ? Math.max(120, Math.ceil((workload * 100) / capacity / 10) * 10) : 120;
  return (
    <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {name} / {capacity} points effective capacity
      </Typography>
      <Stack spacing={1} sx={{ my: 1 }}>
        {[
          [workload, 'Current'],
          [after, 'Projected'],
        ].map(([points, label]) => {
          const percent = capacity ? Math.round((points * 100) / capacity) : null;
          return (
            <Box key={label}>
              <Typography variant="body2">
                {label} / {points} points / {percent === null ? 'N/A' : percent + '%'}
              </Typography>
              {percent !== null && (
                <LinearProgress
                  aria-label={label + ' utilization'}
                  variant="determinate"
                  value={Math.max(0, Math.min(100, (percent * 100) / scale))}
                  sx={{
                    position: 'relative',
                    '&::after': {
                      content: '""',
                      position: 'absolute',
                      left: 10000 / scale + '%',
                      insetBlock: 0,
                      width: 1,
                      bgcolor: 'text.primary',
                    },
                  }}
                  color={
                    points > capacity
                      ? 'error'
                      : percent >= 90
                        ? 'warning'
                        : label === 'Projected'
                          ? 'success'
                          : 'info'
                  }
                />
              )}
            </Box>
          );
        })}
      </Stack>
      <Typography variant="body2">
        {moved} points selected / {Math.max(0, after - capacity)} points remaining above capacity
        {capacity > 0 && ' / marker: 100% capacity'}
      </Typography>
    </Box>
  );
}

export default function CoverageApproval({ record, onApproved, onBusy, actionTarget }) {
  const [excluded, setExcluded] = useState([]);
  const [duration, setDuration] = useState('24');
  const [custom, setCustom] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(null);
  const [clock, setClock] = useState(() => Date.now());
  const scheduleCoverage = record.category === 'SCHEDULE_PREPARATION';
  const ready = record.ready;
  const selected = ready.filter((row) => !excluded.includes(row.caseId));
  const pending = new Map();
  for (const row of selected)
    pending.set(row.recipientId, (pending.get(row.recipientId) ?? 0) + row.points);
  const moved = selected.reduce((sum, row) => sum + row.points, 0);
  const capacityConflict = selected.some(
    (row) => row.recipientWorkload + pending.get(row.recipientId) > row.recipientCapacity,
  );
  const hours = Number(duration === 'custom' ? custom : duration);
  const valid = Number.isInteger(hours) && hours >= 1 && hours <= 168;

  function edit(set, value) {
    set(value);
    setKey(null);
    setClock(Date.now());
  }

  async function approve(event) {
    event.preventDefault();
    if (!valid || capacityConflict || busy || selected.length === 0) return;
    const idempotencyKey = key ?? crypto.randomUUID();
    setKey(idempotencyKey);
    onBusy(true);
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.approve({
        reliefRequestId: record._id,
        snapshotId: record.snapshotId,
        caseIds: selected.map((row) => row.caseId),
        hours,
        idempotencyKey,
        reason: scheduleCoverage
          ? 'Approved schedule preparation workload coverage'
          : 'Authorized graduation workload coverage',
      });
      onApproved(data.delegations.length);
    } catch (failure) {
      setError(failure.message);
    } finally {
      onBusy(false);
      setBusy(false);
    }
  }

  return (
    <Stack component="form" id="approve-relief" onSubmit={approve} spacing={1.5} noValidate>
      <WorkloadImpact advisor={record.advisorSummary} moved={moved} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        <Button
          size="small"
          disabled={busy || selected.length === ready.length}
          onClick={() => edit(setExcluded, [])}
        >
          Select all
        </Button>
        <Button
          size="small"
          disabled={busy || !selected.length}
          onClick={() =>
            edit(
              setExcluded,
              ready.map((row) => row.caseId),
            )
          }
        >
          Deselect all
        </Button>
      </Box>
      {ready.map((row) => {
        const checked = !excluded.includes(row.caseId);
        const projected = row.recipientWorkload + (pending.get(row.recipientId) ?? 0);
        return (
          <Box
            key={row.caseId}
            sx={{
              p: 1.25,
              border: 1,
              borderColor: 'divider',
              borderRadius: 2,
              overflowWrap: 'anywhere',
            }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  checked={checked}
                  disabled={busy}
                  onChange={() =>
                    edit(
                      setExcluded,
                      checked
                        ? [...excluded, row.caseId]
                        : excluded.filter((id) => id !== row.caseId),
                    )
                  }
                />
              }
              label={row.label + ' / ' + row.points + ' points'}
            />
            <Typography variant="body2">
              {record.advisorSummary?.name} to <strong>{row.recipientName}</strong>
            </Typography>
            {(!scheduleCoverage || row.deadline) && (
              <Typography variant="body2">
                {scheduleCoverage ? 'Advising deadline' : 'Permission valid until'}{' '}
                {formatDateTime(scheduleCoverage ? row.deadline : row.expiresAt)} (Cairo)
              </Typography>
            )}
            <Typography
              variant="body2"
              sx={{ color: projected > row.recipientCapacity ? 'error.main' : 'text.secondary' }}
            >
              Recipient workload {row.recipientWorkload} to {projected} points / capacity{' '}
              {row.recipientCapacity}
            </Typography>
          </Box>
        );
      })}
      {capacityConflict && (
        <Alert severity="warning">
          Selected cases exceed a recipient's capacity. Deselect a case for that recipient.
        </Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      <TextField
        select
        size="small"
        label="Delegation duration"
        disabled={busy}
        value={duration}
        onChange={(event) => edit(setDuration, event.target.value)}
      >
        <MenuItem value="24">24 hours</MenuItem>
        <MenuItem value="72">3 days</MenuItem>
        <MenuItem value="168">1 week</MenuItem>
        <MenuItem value="custom">Custom duration</MenuItem>
      </TextField>
      {duration === 'custom' && (
        <TextField
          size="small"
          label="Custom hours"
          type="number"
          value={custom}
          disabled={busy}
          error={custom !== '' && !valid}
          helperText="Enter 1 to 168 whole hours."
          onChange={(event) => edit(setCustom, event.target.value)}
        />
      )}
      {valid && (
        <Typography variant="body2">
          {scheduleCoverage ? 'Latest estimated expiry' : 'Estimated expiry'}{' '}
          {formatDateTime(
            new Date(
              Math.min(
                clock + hours * 3_600_000,
                ...selected
                  .filter((row) => scheduleCoverage && row.deadline)
                  .map((row) => Date.parse(row.deadline)),
              ),
            ),
          )}{' '}
          (Cairo)
        </Typography>
      )}
      {actionTarget &&
        createPortal(
          <Button
            variant="contained"
            type="submit"
            form="approve-relief"
            loading={busy}
            disabled={!valid || capacityConflict || !selected.length}
          >
            Approve Selected Delegations
          </Button>,
          actionTarget,
        )}
    </Stack>
  );
}
