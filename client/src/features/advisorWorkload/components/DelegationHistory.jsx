import dayjs from 'dayjs';
import { TIMEZONE } from '../../../constants/app';
import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatShortDateTime } from '../../../utils/format';
import { advisorWorkloadApi } from '../api';
import { formatElapsed } from './insightsPresentation';
import { whiteSurface } from './workforceUi';

const types = {
  SCHEDULE_PREPARATION: 'Schedule preparation',
  SLOT_CHANGE: 'Slot change',
  GRADUATION_DRAFT: 'Private graduation draft',
};
const statuses = {
  COMPLETED: ['Completed', 'COMPLETED'],
  REVOKED: ['Revoked', 'CANCELLED'],
  EXPIRED: ['Expired', 'EXPIRED'],
};
const name = (user) => user?.fullName ?? 'Unavailable';
const date = (value) => (value ? formatShortDateTime(value) : 'Unavailable');
const unknown = 'Unavailable';
const last = (row) => row.history?.at(-1)?.at;
const term = (event) =>
  ({
    ACTIVE: event.outcome?.startsWith('EDIT_DRAFT:')
      ? 'Draft edited'
      : event.outcome?.startsWith('SUBMIT_DRAFT:')
        ? 'Draft submitted'
        : 'Approved',
    COMPLETED: 'Completed',
    REVOKED: 'Revoked',
    EXPIRED: 'Expired',
  })[event.status];

export default function DelegationHistory({ revision = 0, focusId, onCoverage }) {
  const [filters, setFilters] = useState({
    search: '',
    kind: '',
    status: '',
    from: '',
    to: '',
    overridden: '',
  });
  const [showAll, setShowAll] = useState(false);
  const delegationId = /^[a-f0-9]{24}$/i.test(focusId ?? '') && !showAll ? focusId : undefined;
  const [page, setPage] = useState(1);
  const [row, setRow] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      advisorWorkloadApi.history({
        ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
        ...(filters.from && { from: dayjs.tz(filters.from + 'T00:00:00', TIMEZONE).toISOString() }),
        ...(filters.to && { to: dayjs.tz(filters.to + 'T23:59:59.999', TIMEZONE).toISOString() }),
        page,
        delegationId,
      }),
    [filters, page, revision, delegationId],
  );
  function change(field, value) {
    setFilters({ ...filters, [field]: value });
    setPage(1);
  }
  const columns = [
    {
      field: 'kind',
      headerName: 'Case and advisors',
      wrap: true,
      width: '57%',
      render: (row) => (
        <Stack spacing={0.25}>
          <Typography variant="body2">
            {types[row.kind]}
            {row.student?.fullName ? ' / ' + row.student.fullName : ''}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {name(row.originalAdvisor)} {'\u2192'} {name(row.recipient)}
          </Typography>
        </Stack>
      ),
    },
    {
      field: 'status',
      headerName: 'Status',
      wrap: true,
      render: (row) => (
        <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
          <StatusChip
            size="small"
            label={statuses[row.status]?.[0]}
            status={statuses[row.status]?.[1]}
          />
          <Button size="small" onClick={() => setRow(row)}>
            View timeline
          </Button>
        </Stack>
      ),
    },
  ];
  return (
    <Stack
      spacing={1.5}
      sx={{
        '& table': { width: '100%', tableLayout: 'fixed' },
        '& th, & td': { px: { xs: 0.75, sm: 1.5 }, overflowWrap: 'anywhere' },
      }}
    >
      {delegationId && (
        <Button
          size="small"
          onClick={() => {
            setShowAll(true);
            setPage(1);
          }}
        >
          Show all history
        </Button>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
        }}
      >
        <TextField
          size="small"
          label="Advisor or case"
          value={filters.search}
          onChange={(event) => change('search', event.target.value)}
        />
        <TextField
          select
          size="small"
          label="Case type"
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          value={filters.kind}
          onChange={(event) => change('kind', event.target.value)}
        >
          <MenuItem value="">All types</MenuItem>
          {Object.entries(types).map(([key, label]) => (
            <MenuItem key={key} value={key}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label="Status"
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          value={filters.status}
          onChange={(event) => change('status', event.target.value)}
        >
          <MenuItem value="">All closed statuses</MenuItem>
          {Object.entries(statuses).map(([key, [label]]) => (
            <MenuItem key={key} value={key}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          type="date"
          size="small"
          label="Started from"
          slotProps={{ inputLabel: { shrink: true } }}
          value={filters.from}
          onChange={(event) => change('from', event.target.value)}
        />
        <TextField
          type="date"
          size="small"
          label="Started through"
          slotProps={{ inputLabel: { shrink: true } }}
          value={filters.to}
          onChange={(event) => change('to', event.target.value)}
        />
        <TextField
          select
          size="small"
          label="Manual overrides"
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          value={filters.overridden}
          onChange={(event) => change('overridden', event.target.value)}
        >
          <MenuItem value="">All records</MenuItem>
          <MenuItem value="true">Overrides only</MenuItem>
          <MenuItem value="false">Without recorded override</MenuItem>
        </TextField>
      </Box>
      <DataTable
        fill={false}
        columns={columns}
        rows={data}
        error={error}
        loading={loading}
        total={meta?.total}
        page={page}
        onPageChange={setPage}
        onRetry={reload}
        emptyTitle="No matching delegation history"
      />
      <Dialog
        open={Boolean(row)}
        fullWidth
        maxWidth="sm"
        onClose={() => setRow(null)}
        slotProps={{ paper: { sx: whiteSurface } }}
      >
        <DialogTitle>Delegation timeline</DialogTitle>
        {row && (
          <DialogContent dividers>
            <Stack spacing={1}>
              <Typography>
                {types[row.kind]}
                {row.student?.fullName ? ' / ' + row.student.fullName : ''}
              </Typography>
              <Typography variant="body2">Original advisor {name(row.originalAdvisor)}</Typography>
              <Typography variant="body2">Approved by {name(row.approvedBy)}</Typography>
              <Typography variant="body2">
                Ended {date(row.status === 'EXPIRED' ? row.expiresAt : last(row))} (Cairo)
              </Typography>
              <Typography variant="body2">
                Workload {row.workloadImpact?.points ?? unknown} pts / Manual override{' '}
                {row.overrideReason ? 'Yes' : row.recommendedAdvisor ? 'No' : unknown}
              </Typography>
              <Typography variant="body2">
                System recommendation: {name(row.recommendedAdvisor)}
              </Typography>
              <Typography variant="body2">Selected recipient: {name(row.recipient)}</Typography>
              {onCoverage && row.reliefRequest && (
                <Button
                  onClick={() => {
                    onCoverage(row.reliefRequest);
                    setRow(null);
                  }}
                >
                  View coverage request
                </Button>
              )}
              {row.overrideReason && (
                <Typography variant="body2">Override reason: {row.overrideReason}</Typography>
              )}
              {row.revocationReason && (
                <Typography variant="body2">Revocation reason: {row.revocationReason}</Typography>
              )}
              <Typography variant="body2">
                Coverage: {date(row.startsAt)} to {date(row.expiresAt)} (Cairo)
              </Typography>
              {row.startsAt && row.expiresAt && (
                <Typography variant="body2">
                  Planned duration{' '}
                  {formatElapsed(
                    (Date.parse(row.expiresAt) - Date.parse(row.startsAt)) / 3_600_000,
                  )}
                </Typography>
              )}
              {typeof row.workloadImpact?.points === 'number' && (
                <Typography variant="body2">
                  At approval: {row.workloadImpact.points} points transferred. Original advisor{' '}
                  {row.workloadImpact.sourceBefore ?? unknown} to{' '}
                  {row.workloadImpact.sourceAfter ?? unknown}. Receiving advisor{' '}
                  {row.workloadImpact.recipientBefore ?? unknown} to{' '}
                  {row.workloadImpact.recipientAfter ?? unknown}.
                </Typography>
              )}
              {row.history?.map((event, index) => (
                <Typography variant="body2" key={index}>
                  {term(event)} / {name(event.actor)} / {date(event.at)}
                  {event.outcome ? ' / ' + event.outcome.replaceAll('_', ' ').toLowerCase() : ''}
                </Typography>
              ))}
            </Stack>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setRow(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
