import { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  Pagination,
  Stack,
  Typography,
} from '@mui/material';
import { Link } from 'react-router-dom';
import { Facts, Panel, PanelTitle } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import MetricInfo from './MetricInfo';
import { formatElapsed, formatNumber as number } from './insightsPresentation';
import {
  coverageImpactDisplay,
  coverageUtilizationScale,
  coverageUtilizationTone,
} from './coverageImpactPresentation';
import { whiteSurface } from './workforceUi';

const statuses = {
  AWAITING_COORDINATOR: ['Awaiting Coordinator approval', 'PENDING'],
  AWAITING_PERMISSION: ['Awaiting permission', 'PENDING'],
  PARTIALLY_AUTHORIZED: ['Partially authorized', 'PENDING'],
  AUTHORIZED: ['Authorized', 'APPROVED'],
  DELEGATED: ['Delegated', 'OPEN'],
  RESOLVED: ['Resolved', 'COMPLETED'],
  DECLINED: ['Declined', 'REJECTED'],
  CANCELLED: ['Cancelled', 'CANCELLED'],
  EXPIRED: ['Expired', 'EXPIRED'],
};
const pointTotal = (metric) =>
  number(metric.points, ' pts') +
  (metric.missingPoints ? ' / ' + metric.missingPoints + ' missing weights' : '');
const CARDS_PER_PAGE = 4;

function Utilization({ label, value, scale, previous }) {
  const text = Number.isFinite(value) ? number(value, '%') : 'Not recorded';
  return (
    <Box>
      <Typography variant="caption">
        {label} {text}
      </Typography>
      {Number.isFinite(value) && (
        <LinearProgress
          variant="determinate"
          aria-label={label + ' utilization ' + text}
          aria-valuetext={text}
          value={(100 * value) / scale}
          color={coverageUtilizationTone(value, previous)}
          sx={{
            height: 5,
            borderRadius: 1,
            position: 'relative',
            '&::after': {
              content: '""',
              position: 'absolute',
              insetBlock: 0,
              left: 10000 / scale + '%',
              width: '2px',
              bgcolor: 'text.primary',
            },
          }}
        />
      )}
    </Box>
  );
}

function CoverageCard({ request, scale, onDetails }) {
  const [label, tone] = statuses[request.status] ?? ['Status unavailable', 'PENDING'];
  const { hasSnapshot, completedOfExecuted, overloadEliminated } = coverageImpactDisplay(request);
  const impact = request.impact;
  return (
    <Stack
      component="article"
      spacing={0.65}
      sx={{
        minWidth: 0,
        p: 1.5,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
        ...whiteSurface,
      }}
    >
      <Stack
        direction="row"
        useFlexGap
        spacing={0.75}
        sx={{ flexWrap: 'wrap', alignItems: 'center' }}
      >
        <Typography variant="h6" sx={{ overflowWrap: 'anywhere' }}>
          {request.advisor}
        </Typography>
        <StatusChip size="small" status={tone} label={label} />
      </Stack>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {request.category === 'SCHEDULE_PREPARATION' ? 'Schedule preparation' : 'Graduation draft'}{' '}
        / {formatShortDateTime(request.requestedAt)} (Cairo)
      </Typography>
      {hasSnapshot ? (
        <>
          <Stack
            direction="row"
            useFlexGap
            spacing={1}
            sx={{ flexWrap: 'wrap', alignItems: 'center' }}
          >
            <Typography variant="h6">
              <Box
                component="span"
                sx={{ color: impact.utilizationBefore > 100 ? 'error.main' : 'text.primary' }}
              >
                {impact.before}
              </Box>
              {' \u2192 '}
              <Box
                component="span"
                sx={{
                  color:
                    coverageUtilizationTone(impact.utilizationAfter, impact.utilizationBefore) +
                    '.main',
                }}
              >
                {impact.after}
              </Box>{' '}
              pts
            </Typography>
            {Number.isFinite(impact.percent) && (
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {number(impact.percent, '%')} workload reduction
                <MetricInfo label="Workload reduction" />
              </Typography>
            )}
          </Stack>
          <Stack spacing={0.25} sx={{ maxWidth: 320 }}>
            <Utilization label="Before" value={impact.utilizationBefore} scale={scale} />
            <Utilization
              label="After"
              value={impact.utilizationAfter}
              scale={scale}
              previous={impact.utilizationBefore}
            />
            {(Number.isFinite(impact.utilizationBefore) ||
              Number.isFinite(impact.utilizationAfter)) && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                <Box component="span" aria-hidden sx={{ mr: 0.5, fontWeight: 700 }}>
                  |
                </Box>
                100% capacity
              </Typography>
            )}
          </Stack>
        </>
      ) : (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Before-and-after workload was not recorded.
        </Typography>
      )}
      <Typography variant="body2">
        Completed academic work{' '}
        {completedOfExecuted
          ? completedOfExecuted.join('/') + ' pts'
          : pointTotal(request.completed)}
      </Typography>
      {overloadEliminated && (
        <Typography variant="body2" sx={{ color: 'success.main', fontWeight: 600 }}>
          Overload eliminated at redistribution.
        </Typography>
      )}
      {impact?.remaining > 0 && (
        <Typography variant="body2" sx={{ color: 'warning.main' }}>
          Overload remained at redistribution.
        </Typography>
      )}
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start', mt: 'auto' }}
        aria-label={'View coverage details for ' + request.advisor}
        onClick={onDetails}
      >
        View Details
      </Button>
    </Stack>
  );
}

function CoverageDetails({ request, close }) {
  const impact = request.impact;
  const [status, tone] = statuses[request.status] ?? ['Status unavailable', 'PENDING'];
  const entries = [
    [
      'Originally requested workload',
      number(request.originalRequested ?? request.requested, ' pts'),
    ],
    ['Additional requested workload', number(request.additionalRequested ?? 0, ' pts')],
    ['Authorized workload', number(request.authorized, ' pts')],
    ['Executed workload', pointTotal(request.executed)],
    ['Completed workload', pointTotal(request.completed)],
    ['Time to author permission', formatElapsed(request.authorizationHours)],
    ['Time from permission to execution', formatElapsed(request.executionHours)],
    ...(impact
      ? [
          ['Workload before approval', number(impact.before, ' pts')],
          ['Workload after approval', number(impact.after, ' pts')],
          [
            'Workload reduction',
            number(impact.reduction, ' pts') +
              (impact.percent === null ? '' : ' / ' + number(impact.percent, '%')),
          ],
          ['Utilization before approval', number(impact.utilizationBefore, '%')],
          ['Utilization after approval', number(impact.utilizationAfter, '%')],
          ['Overload reduced at approval', number(impact.overloadReduction, ' pts')],
          ['Remaining overload at approval', number(impact.remaining, ' pts')],
        ]
      : []),
  ];
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="coverage-impact-title"
      slotProps={{ paper: { sx: whiteSurface } }}
    >
      <DialogTitle id="coverage-impact-title">{request.advisor} coverage details</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.25}>
          <Box>
            <StatusChip size="small" status={tone} label={status} />
          </Box>
          <Typography variant="body2">
            Requested {formatDateTime(request.requestedAt)} (Cairo)
          </Typography>
          <Facts columns={2} items={entries.map(([label, value]) => ({ label, value }))} />
          <Typography variant="body2">
            {impact
              ? 'Workload and utilization reflect the recorded approval snapshots. Academic completion and request resolution are tracked separately.'
              : 'No before-and-after approval snapshot was recorded.'}
          </Typography>
          {impact?.multipleApprovals && (
            <Typography variant="body2">
              Workload reduction adds the recorded change from each distinct approval. The before
              and after figures show the first and last snapshots.
            </Typography>
          )}
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button
              size="small"
              component={Link}
              to={'/advisor-workload?coverage=' + request.requestId}
            >
              Open coverage request
            </Button>
            {request.historyDelegationId && (
              <Button
                size="small"
                component={Link}
                to={
                  '/advisor-workload?delegation=' +
                  request.historyDelegationId +
                  '#delegation-history'
                }
              >
                View Delegation History
              </Button>
            )}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function CoverageEffectiveness({ data }) {
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState(null);
  const row = data.coverageSummary;
  const pageCount = Math.ceil(data.coverage.length / CARDS_PER_PAGE);
  const current = Math.min(page, pageCount || 1);
  const cards = data.coverage.slice((current - 1) * CARDS_PER_PAGE, current * CARDS_PER_PAGE);
  const scale = coverageUtilizationScale(data.coverage);
  return (
    <Panel sx={whiteSurface}>
      <PanelTitle action={<MetricInfo label="Coverage effectiveness" />}>
        Coverage effectiveness
      </PanelTitle>
      {!row.requests ? (
        <Typography variant="body2">No coverage requests opened in this period.</Typography>
      ) : (
        <>
          <Box
            component="ol"
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(5, minmax(0, 1fr))',
              },
              gap: 1,
              listStyle: 'none',
              p: 0,
              my: 1,
            }}
          >
            {[
              ['Received', row.requests],
              ['Authorized', row.authorized],
              ['Executed', row.executed],
              ['With completed work', row.completed],
              ['Resolved', row.resolved],
            ].map(([label, count], index) => (
              <Box component="li" key={label}>
                <Typography variant="h6" sx={{ color: index > 2 ? 'success.main' : 'info.main' }}>
                  {count}
                </Typography>
                <Typography variant="caption">{label}</Typography>
              </Box>
            ))}
          </Box>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.25 }}>
            {row.awaitingExecution} awaiting execution / {row.unresolved} without recorded
            resolution
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
              gap: 1.25,
            }}
          >
            {cards.map((request) => (
              <CoverageCard
                key={request.requestId}
                request={request}
                scale={scale}
                onDetails={() => setSelection(request)}
              />
            ))}
          </Box>
          {pageCount > 1 && (
            <Pagination
              size="small"
              aria-label="Coverage requests pages"
              count={pageCount}
              page={current}
              onChange={(_event, value) => setPage(value)}
              sx={{ mt: 1.25 }}
            />
          )}
        </>
      )}
      {selection && <CoverageDetails request={selection} close={() => setSelection(null)} />}
    </Panel>
  );
}
