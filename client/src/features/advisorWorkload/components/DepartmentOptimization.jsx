import { useImperativeHandle, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded';
import StatusChip from '../../../components/common/StatusChip';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { formatDateTime } from '../../../utils/format';
import { advisorWorkloadApi } from '../api';
import { projectSelection } from './optimizationSelection';
import {
  graduationPermissionNote,
  reviewFooter,
  secondaryButton,
  whiteInput,
  whiteSurface,
} from './workforceUi';

// Mirrors the current approval validator. Two weeks would exceed its limit.
const maxHours = 168;
const maxCases = 100;
const directDelegationReason = 'Temporary case coverage';
const overrideReasons = [
  'Teaching commitments',
  'More suitable expertise',
  'Student familiarity',
  'Additional workload considerations',
  'Advisor availability',
  'Other',
];
const durations = [
  ['24', '24 hours'],
  ['72', '3 days'],
  ['168', '1 week'],
  ['custom', 'Custom duration'],
];
const kindLabels = {
  SLOT_CHANGE: 'Slot change',
  SCHEDULE_PREPARATION: 'Schedule preparation',
  GRADUATION_DRAFT: 'Private graduation draft',
};
const priorities = {
  URGENT: ['Urgent', 'REJECTED'],
  HIGH: ['High priority', 'PENDING'],
  NORMAL: ['Normal', 'OPEN'],
};
const expirationAt = (from, hours) => formatDateTime(new Date(from + hours * 3_600_000));

function Metrics({ entries }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: {
          xs: 'repeat(2, minmax(0, 1fr))',
          sm: 'repeat(' + Math.min(entries.length, 4) + ', minmax(0, 1fr))',
        },
      }}
    >
      {entries.map(([label, value]) => (
        <Box key={label}>
          <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
            {label}
          </Typography>
          <Typography component="dd" variant="h6" sx={{ m: 0 }}>
            {value}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function Priority({ priority }) {
  const [label, status] = priorities[priority];
  return <StatusChip size="small" label={label} status={status} />;
}

function Proposal({ entry, checked, onToggle, disabled, recipient, override, setOverride }) {
  const fit =
    checked && recipient
      ? `Recipient projected at ${recipient.after} of ${recipient.effectiveCapacity} points for this selection.`
      : 'Recipient has spare capacity in the proposed plan.';
  return (
    <Box
      component="li"
      sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2, overflowWrap: 'anywhere' }}
    >
      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
        <Checkbox
          checked={checked}
          onChange={onToggle}
          disabled={disabled}
          slotProps={{ input: { 'aria-label': `Select ${entry.label}` } }}
        />
        <Box sx={{ flex: '1 1 180px', minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {entry.label}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {kindLabels[entry.kind]} / {entry.points} pts
          </Typography>
        </Box>
        <Priority priority={entry.priority} />
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
          gap: 1,
          alignItems: 'center',
          my: 1,
        }}
      >
        <Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Current advisor
          </Typography>
          <Typography variant="body2">{entry.currentAdvisor?.name ?? 'Unassigned'}</Typography>
        </Box>
        <ArrowForwardRounded fontSize="small" sx={{ color: 'info.main' }} />
        <Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Recommended advisor
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {recipient?.fullName ?? entry.proposedAdvisor.name}
          </Typography>
        </Box>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {[
          fit,
          ...(!override?.recipientId
            ? entry.reasons.filter((reason) => !reason.startsWith('Projected workload'))
            : []),
          entry.priorityReason,
        ].join(' ')}
      </Typography>
      {checked && entry.eligibleRecipients?.length > 1 && (
        <Stack spacing={1} sx={{ mt: 1 }}>
          <TextField
            select
            fullWidth
            size="small"
            label="Receiving advisor"
            value={override?.recipientId || entry.proposedAdvisor._id}
            disabled={disabled}
            onChange={(event) =>
              setOverride({
                recipientId:
                  event.target.value === entry.proposedAdvisor._id ? '' : event.target.value,
                reason: override?.reason ?? '',
              })
            }
          >
            {entry.eligibleRecipients.map((row) => (
              <MenuItem key={row._id} value={row._id}>
                {row.name}
                {row._id === entry.proposedAdvisor._id ? ' (recommended)' : ''}
              </MenuItem>
            ))}
          </TextField>
          {override?.recipientId && (
            <TextField
              size="small"
              label="Override reason"
              value={override.reason}
              disabled={disabled}
              fullWidth
              slotProps={{ htmlInput: { maxLength: 140 } }}
              helperText="Required when choosing another recipient."
              onChange={(event) => setOverride({ ...override, reason: event.target.value })}
            />
          )}
        </Stack>
      )}
    </Box>
  );
}

function DirectCaseReview({ entry, projection, override, setOverride, disabled }) {
  const recipientId = override?.recipientId || entry.proposedAdvisor._id;
  const advisors = new Map(projection.advisors.map((row) => [row._id, row]));
  const affected = [advisors.get(entry.currentAdvisor?._id), advisors.get(recipientId)].filter(
    Boolean,
  );
  return (
    <Stack spacing={1.5}>
      <Box
        sx={{
          display: 'grid',
          gap: 1,
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          overflowWrap: 'anywhere',
        }}
      >
        <Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Current advisor
          </Typography>
          <Typography variant="body2">{entry.currentAdvisor?.name ?? 'Unassigned'}</Typography>
        </Box>
        <Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            System recommendation
          </Typography>
          <Typography variant="body2">{entry.proposedAdvisor.name}</Typography>
        </Box>
      </Box>
      <TextField
        select
        fullWidth
        size="small"
        sx={whiteInput}
        label="Receiving advisor"
        value={recipientId}
        disabled={disabled}
        onChange={(event) =>
          setOverride({
            recipientId: event.target.value === entry.proposedAdvisor._id ? '' : event.target.value,
            reason: '',
            details: '',
          })
        }
      >
        {entry.eligibleRecipients.map((row) => (
          <MenuItem key={row._id} value={row._id}>
            {row.name}
            {row._id === entry.proposedAdvisor._id ? ' (recommended)' : ''}
          </MenuItem>
        ))}
      </TextField>
      {override?.recipientId && (
        <>
          <TextField
            select
            fullWidth
            required
            size="small"
            sx={whiteInput}
            label="Override reason"
            value={override.reason}
            disabled={disabled}
            onChange={(event) =>
              setOverride({ ...override, reason: event.target.value, details: '' })
            }
          >
            {overrideReasons.map((reason) => (
              <MenuItem key={reason} value={reason}>
                {reason}
              </MenuItem>
            ))}
          </TextField>
          {override.reason === 'Other' && (
            <TextField
              fullWidth
              required
              size="small"
              sx={whiteInput}
              label="Describe the override"
              value={override.details}
              disabled={disabled}
              helperText="Enter 3 to 133 characters."
              slotProps={{ htmlInput: { maxLength: 133 } }}
              onChange={(event) => setOverride({ ...override, details: event.target.value })}
            />
          )}
        </>
      )}
      <Box sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
          Workload in points
        </Typography>
        <Stack component="ul" spacing={0.5} sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {affected.map((row) => (
            <Typography
              component="li"
              variant="body2"
              key={row._id}
              sx={{ overflowWrap: 'anywhere' }}
            >
              <strong>{row.fullName}</strong>
              {' / '}
              {row.before} current, {row.after} projected
            </Typography>
          ))}
        </Stack>
      </Box>
    </Stack>
  );
}

function CapacityBar({ label, percentage, points, overloaded, improved }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2">
        {label} <strong>{percentage === null ? 'N/A' : `${percentage}%`}</strong> / {points} pts
      </Typography>
      {percentage !== null && (
        <Box
          aria-hidden
          sx={{ mt: 0.5, height: 6, borderRadius: 99, bgcolor: 'divider', overflow: 'hidden' }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${Math.min(100, percentage)}%`,
              bgcolor: overloaded ? 'error.main' : improved ? 'success.main' : 'info.main',
            }}
          />
        </Box>
      )}
    </Box>
  );
}

function Utilization({ projection }) {
  const rows = projection.advisors.filter(
    (row) => row.before !== row.after || row.overloadBefore > 0,
  );
  return (
    <Box>
      <PanelTitle>Utilization for selected moves</PanelTitle>
      {!rows.length && <Typography variant="body2">No projected workload changes.</Typography>}
      <Stack component="ul" spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {rows.map((row) => (
          <Box component="li" key={row._id} sx={{ pb: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
              {row.fullName}
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
              }}
            >
              <CapacityBar
                label="Current"
                percentage={row.utilizationBefore}
                points={row.before}
                overloaded={row.overloadBefore > 0}
              />
              <CapacityBar
                label="Projected"
                percentage={row.utilizationAfter}
                points={row.after}
                overloaded={row.overloadAfter > 0}
                improved={row.overloadAfter < row.overloadBefore}
              />
            </Box>
            {row.overloadAfter > 0 && (
              <Typography variant="caption" sx={{ color: 'error.main' }}>
                {row.overloadAfter} pts above effective capacity after selected moves
              </Typography>
            )}
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

function ReviewGroup({ title, count, children }) {
  if (!count) return null;
  return (
    <Box component="details" sx={{ borderTop: 1, borderColor: 'divider', py: 1 }}>
      <Typography component="summary" variant="body2" sx={{ cursor: 'pointer', fontWeight: 600 }}>
        {title} ({count})
      </Typography>
      <Box sx={{ pt: 0.75, color: 'text.secondary' }}>{children}</Box>
    </Box>
  );
}

const groupCount = (rows) => rows.reduce((total, row) => total + row.count, 0);
function ManualReview({ plan }) {
  const privateDrafts = plan.restricted.filter((row) => row.kind === 'GRADUATION_DRAFT');
  const expiredSchedules = plan.blocked.filter((row) => row.kind === 'SCHEDULE_PREPARATION');
  const other = [
    ...plan.restricted.filter((row) => row.kind !== 'GRADUATION_DRAFT'),
    ...plan.blocked.filter((row) => row.kind !== 'SCHEDULE_PREPARATION'),
  ];
  const explanations = (rows) =>
    rows.map((row) => (
      <Typography variant="body2" key={row.kind + row.reason}>
        {row.reason}
      </Typography>
    ));
  return (
    <Box>
      <PanelTitle>Manual review</PanelTitle>
      {!plan.summary.manualIntervention && (
        <Typography variant="body2">No cases require manual review.</Typography>
      )}
      <ReviewGroup title="Restricted private graduation drafts" count={groupCount(privateDrafts)}>
        {explanations(privateDrafts)}
      </ReviewGroup>
      <ReviewGroup title="Expired schedule preparation" count={groupCount(expiredSchedules)}>
        {explanations(expiredSchedules)}
      </ReviewGroup>
      <ReviewGroup title="Other restricted or blocked work" count={groupCount(other)}>
        {explanations(other)}
      </ReviewGroup>
      <ReviewGroup title="No eligible recipient" count={plan.unresolved.length}>
        {plan.unresolved.map((entry) => (
          <Typography variant="body2" key={entry.caseId}>
            {entry.label} / {entry.reason}
          </Typography>
        ))}
      </ReviewGroup>
    </Box>
  );
}

const restrictionDetails = {
  SCHEDULE_ACCESS:
    'Schedule preparation could not be verified for temporary editing. Refresh the current advising workflow and term.',
  AUTHOR_PERMISSION:
    'Private drafts need current permission from the original author before a Coordinator can approve coverage.',
  EXIT_EXAM: 'Drafts linked to an exit exam are outside temporary graduation coverage.',
  ACTIVE_COVERAGE: 'These cases already have temporary coverage. Review their active delegations.',
};

function TransferEligibility({ diagnostics, onCoverage, onActiveCoverage }) {
  if (!diagnostics?.sources.length) return null;
  return (
    <ReviewGroup title="Transfer eligibility by advisor" count={diagnostics.sources.length}>
      <Stack spacing={1.25}>
        {diagnostics.sources.map((source) => (
          <Box key={source.advisorId ?? 'unassigned'}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {source.name}
            </Typography>
            <Typography variant="body2">
              {source.transferable} transferable cases / {source.withRecipient} with an eligible
              recipient at the start of the preview
            </Typography>
            {Object.entries(source.restrictions).map(([key, count]) => (
              <Typography key={key} variant="body2">
                {count} / {restrictionDetails[key]}
              </Typography>
            ))}
            {source.blocked > 0 && (
              <Typography variant="body2">
                {source.blocked} blocked by academic workflow. See Manual review.
              </Typography>
            )}
            {source.recipientBarriers.map((reason) => (
              <Typography key={reason} variant="body2">
                {reason}
              </Typography>
            ))}
            {source.restrictions.AUTHOR_PERMISSION && source.advisorId && (
              <Button size="small" onClick={() => onCoverage(source.advisorId)}>
                Review draft coverage
              </Button>
            )}
            {source.restrictions.ACTIVE_COVERAGE && (
              <Button size="small" onClick={onActiveCoverage}>
                Review active delegations
              </Button>
            )}
          </Box>
        ))}
        {diagnostics.sources.some((source) => source.restrictions.SCHEDULE_ACCESS) && (
          <Button size="small" component={Link} to="/pending-work" sx={{ alignSelf: 'flex-start' }}>
            Review pending advising work
          </Button>
        )}
      </Stack>
    </ReviewGroup>
  );
}

function PlanResults({
  plan,
  projection,
  selected,
  toggle,
  isSaving,
  overrides,
  setOverride,
  onCoverage,
  onActiveCoverage,
}) {
  const { summary } = plan;
  const advisorsById = new Map(projection.advisors.map((row) => [row._id, row]));
  return (
    <Stack spacing={2}>
      <Metrics
        entries={[
          ['Current workload', `${summary.currentWorkload} pts`],
          ['Overloaded advisors', summary.overloadedAdvisors],
          ['Department spare capacity', `${summary.availableCapacity} pts`],
          ...(plan.diagnostics
            ? [['Case-eligible receiving capacity', `${plan.diagnostics.caseEligibleCapacity} pts`]]
            : []),
        ]}
      />
      {plan.diagnostics && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Case-eligible capacity counts each receiving advisor once, and only if they can take at
          least one whole case in this preview. Actual transfers also depend on case size and shared
          remaining capacity.
        </Typography>
      )}
      {summary.insufficientCapacityPoints > 0 && (
        <Alert severity="warning">
          Current work exceeds total eligible capacity by {summary.insufficientCapacityPoints} pts.
        </Alert>
      )}
      <ReviewGroup title="Urgent and high-priority cases" count={plan.priorityCases.length}>
        {plan.priorityCases.map((entry) => (
          <Typography key={entry._id} variant="body2">
            {priorities[entry.priority][0]} / {entry.label}. {entry.priorityReason}
          </Typography>
        ))}
      </ReviewGroup>
      <Box>
        <PanelTitle>Proposed redistribution</PanelTitle>
        {!plan.recommendations.length && (
          <Alert severity="info">
            {plan.diagnostics?.sources.some((row) => row.transferable > 0)
              ? 'No transfer fits the current recipient rules or remaining capacity. Review the restrictions below.'
              : 'No case in this preview can be transferred under the current workflow and permissions. Review the next steps below.'}
          </Alert>
        )}
        <Stack component="ul" spacing={1} sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {plan.recommendations.map((entry) => (
            <Proposal
              key={entry.caseId}
              entry={entry}
              recipient={advisorsById.get(
                overrides[entry.caseId]?.recipientId || entry.proposedAdvisor._id,
              )}
              override={overrides[entry.caseId]}
              setOverride={(input) => setOverride(entry.caseId, input)}
              checked={selected.includes(entry.caseId)}
              onToggle={() => toggle(entry.caseId)}
              disabled={isSaving}
            />
          ))}
        </Stack>
      </Box>
      <TransferEligibility
        diagnostics={plan.diagnostics}
        onCoverage={onCoverage}
        onActiveCoverage={onActiveCoverage}
      />
      <Utilization projection={projection} />
      <ManualReview plan={plan} />
    </Stack>
  );
}

// EF-42, EF-43, EF-44
export default function DepartmentOptimization({
  onApplied,
  onManage,
  onViewDelegations,
  onReviewCoverage,
  ref,
}) {
  const [result, setResult] = useState(null);
  const [flow, setFlow] = useState(null);
  const [cases, setCases] = useState([]);
  const [caseId, setCaseId] = useState('');
  const [overrides, setOverrides] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState([]);
  const [reason, setReason] = useState('');
  const [duration, setDuration] = useState('24');
  const [customHours, setCustomHours] = useState('');
  const [estimateFrom, setEstimateFrom] = useState(0);
  const [confirmation, setConfirmation] = useState(null);
  const [isSaving, setSaving] = useState(false);
  const [applied, setApplied] = useState(null);
  const [approvalKey, setApprovalKey] = useState(null);
  const [stale, setStale] = useState(false);
  const hours = Number(duration === 'custom' ? customHours : duration);
  const validHours = Number.isInteger(hours) && hours >= 1 && hours <= maxHours;
  const projection = result ? projectSelection(result, selected, overrides) : null;
  const isDirect = flow === 'direct';
  const approvalReason = isDirect ? directDelegationReason : reason.trim();
  const directEntry = isDirect ? result?.recommendations[0] : null;
  const recipientOverrides = selected
    .filter((id) => overrides[id]?.recipientId)
    .map((id) => {
      const { recipientId, reason, details } = overrides[id];
      const auditReason =
        isDirect && reason === 'Other'
          ? details.trim().length >= 3
            ? 'Other: ' + details.trim()
            : ''
          : reason.trim();
      return { caseId: id, recipientId, reason: auditReason };
    });
  const receivingIds = new Set(
    result?.recommendations
      .filter((row) => selected.includes(row.caseId))
      .map((row) => overrides[row.caseId]?.recipientId || row.proposedAdvisor._id),
  );
  const capacityConflict = projection?.advisors.some(
    (row) => receivingIds.has(row._id) && row.overloadAfter > 0,
  );
  const invalidOverride = recipientOverrides.some(
    (row) => row.reason.length < 3 || approvalReason.length + row.reason.length + 13 > 300,
  );
  const canApprove =
    !isSaving &&
    !capacityConflict &&
    !invalidOverride &&
    !stale &&
    selected.length > 0 &&
    selected.length <= maxCases &&
    validHours &&
    approvalReason.length >= 3 &&
    approvalReason.length <= 300;

  function edit(set, value) {
    set(value);
    setApprovalKey(crypto.randomUUID());
    setEstimateFrom(Date.now());
  }

  async function chooseDirect() {
    setFlow('direct');
    setError(null);
    setResult(null);
    setCaseId('');
    setCases([]);
    setLoading(true);
    try {
      const response = await advisorWorkloadApi.directCases();
      setCases(response.data);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  async function optimize(id = null) {
    setFlow(id ? 'direct' : 'bulk');
    setOverrides({});
    setLoading(true);
    setError(null);
    setResult(null);
    setApplied(null);
    setStale(false);
    try {
      const { data } = await (id
        ? advisorWorkloadApi.directPreview(id)
        : advisorWorkloadApi.optimize());
      setResult(data);
      setSelected(data.recommendations.map((entry) => entry.caseId));
      setApprovalKey(crypto.randomUUID());
      setEstimateFrom(Date.now());
    } catch (failure) {
      setError(failure.message);
    } finally {
      setLoading(false);
    }
  }

  useImperativeHandle(ref, () => ({
    optimize,
    reviewPlan(plan) {
      setFlow('bulk');
      setResult(plan);
      setSelected(plan.recommendations.map((entry) => entry.caseId));
      setOverrides({});
      setStale(false);
      setError(null);
      setReason('Temporary workload relief');
      setApprovalKey(crypto.randomUUID());
      setEstimateFrom(Date.now());
    },
    async reviewCase(id) {
      await chooseDirect();
      setCaseId(id);
      await optimize(id);
    },
  }));

  function review(event) {
    event.preventDefault();
    if (!canApprove) return;
    const now = Date.now();
    setEstimateFrom(now);
    setConfirmation({
      input: {
        snapshotId: result.snapshotId,
        caseIds: selected,
        reason: approvalReason,
        hours,
        idempotencyKey: approvalKey,
        ...(result.sourceAdvisorId && { sourceAdvisorId: result.sourceAdvisorId }),
        ...(result.directCaseId && { directCaseId: result.directCaseId }),
        ...(recipientOverrides.length > 0 && { recipientOverrides }),
      },
      expiration: expirationAt(now, hours),
      recipient:
        directEntry && projection.advisors.find((row) => receivingIds.has(row._id))?.fullName,
    });
  }

  async function approve() {
    if (!confirmation || isSaving) return;
    setSaving(true);
    setError(null);
    try {
      const { data } = await advisorWorkloadApi.approve(confirmation.input);
      setApplied(data);
      setFlow(null);
      setResult(null);
      onApplied?.();
    } catch (failure) {
      setError(failure.message);
      if (failure.status === 409) setStale(true);
    } finally {
      setConfirmation(null);
      setSaving(false);
    }
  }

  return (
    <Panel sx={whiteSurface} aria-label="Department workload management">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        useFlexGap
        spacing={1.5}
        sx={{ flexWrap: 'wrap' }}
      >
        <Button variant="contained" startIcon={<AutoAwesomeRounded />} onClick={() => optimize()}>
          Optimize Workload
        </Button>
        <Button variant="outlined" startIcon={<SwapHorizRounded />} onClick={chooseDirect}>
          Delegate a Case
        </Button>
        <Button variant="outlined" startIcon={<SettingsOutlined />} onClick={onManage}>
          Manage Advisors
        </Button>
      </Stack>
      <Typography variant="body2" sx={{ mt: 1.5, color: 'text.secondary' }}>
        Eligible slot changes can be delegated directly. {graduationPermissionNote}
      </Typography>
      {applied && (
        <Alert severity="success" sx={{ mt: 1 }}>
          {applied.delegations.length} temporary{' '}
          {applied.delegations.length === 1 ? 'delegation' : 'delegations'} recorded.
          <Button onClick={onViewDelegations} color="inherit" size="small">
            View delegations
          </Button>
        </Alert>
      )}

      <Dialog
        open={Boolean(flow)}
        onClose={isSaving || loading ? undefined : () => setFlow(null)}
        maxWidth={isDirect ? 'sm' : 'md'}
        fullWidth
        slotProps={{ paper: { sx: whiteSurface } }}
      >
        <DialogTitle>{flow === 'direct' ? 'Delegate a case' : 'Review workload plan'}</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            {loading && <Typography role="status">Preparing your review...</Typography>}
            {error && <Alert severity="error">{error}</Alert>}
            {flow === 'direct' && !loading && (
              <TextField
                select
                fullWidth
                label="Academic case"
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                sx={whiteInput}
                disabled={isSaving}
                value={caseId}
                onChange={(event) => {
                  setCaseId(event.target.value);
                  optimize(event.target.value);
                }}
              >
                <MenuItem value="" disabled>
                  Choose a case
                </MenuItem>
                {cases.map((entry) => (
                  <MenuItem key={entry._id} value={entry._id}>
                    {entry.label}
                    {entry.kind === 'GRADUATION_DRAFT'
                      ? ' / ' + entry._id.slice(0, 8) + ' / Author permission granted'
                      : ' / Slot change'}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {flow === 'direct' && !loading && !cases.length && (
              <Typography variant="body2">
                No eligible slot changes or authorized drafts are ready.
              </Typography>
            )}
            {isDirect && result && !directEntry && (
              <Alert severity="info">
                {result.unresolved[0]?.reason ?? 'No eligible advisor can receive this case.'}
              </Alert>
            )}
            {directEntry && (
              <DirectCaseReview
                entry={directEntry}
                projection={projection}
                override={overrides[directEntry.caseId]}
                disabled={isSaving}
                setOverride={(value) => edit(setOverrides, { [directEntry.caseId]: value })}
              />
            )}
            {isDirect && capacityConflict && (
              <Alert severity="warning">
                The receiving advisor would exceed effective capacity.
              </Alert>
            )}
            {!isDirect && result && (
              <Alert severity={capacityConflict ? 'warning' : 'info'}>
                {result.recommendations.length} proposed / {projection.count} selected. Overload{' '}
                {projection.remaining + projection.reduction} to {projection.remaining} pts.
                {capacityConflict && ' A selected recipient would exceed effective capacity.'}
              </Alert>
            )}
            {!isDirect && result && (
              <PlanResults
                plan={result}
                projection={projection}
                onCoverage={(advisorId) => {
                  setFlow(null);
                  onReviewCoverage(advisorId);
                }}
                onActiveCoverage={() => {
                  setFlow(null);
                  onViewDelegations();
                }}
                selected={selected}
                isSaving={isSaving}
                overrides={overrides}
                setOverride={(id, value) => edit(setOverrides, { ...overrides, [id]: value })}
                toggle={(id) =>
                  edit(
                    setSelected,
                    selected.includes(id)
                      ? selected.filter((item) => item !== id)
                      : [...selected, id],
                  )
                }
              />
            )}
            {result?.recommendations.length > 0 && (
              <Box
                component="form"
                id="delegation-approval"
                onSubmit={review}
                noValidate
                sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}
              >
                {!isDirect && <PanelTitle>Approve selected delegations</PanelTitle>}
                <Stack spacing={1.5}>
                  {!isDirect && (
                    <>
                      <Metrics
                        entries={[
                          ['Selected cases', projection.count],
                          ['Selected workload', `${projection.points} pts`],
                          ['Projected overload reduction', `${projection.reduction} pts`],
                        ]}
                      />
                      <TextField
                        label="Delegation reason"
                        value={reason}
                        disabled={isSaving}
                        fullWidth
                        multiline
                        minRows={2}
                        helperText="Enter 3 to 300 characters."
                        sx={whiteInput}
                        slotProps={{ htmlInput: { maxLength: 300 } }}
                        onChange={(event) => edit(setReason, event.target.value)}
                      />
                    </>
                  )}
                  <Box
                    sx={{
                      display: 'grid',
                      gap: 1.5,
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        sm: 'repeat(2, minmax(0, 1fr))',
                      },
                    }}
                  >
                    <TextField
                      select
                      label="Delegation duration"
                      value={duration}
                      fullWidth
                      sx={whiteInput}
                      disabled={isSaving}
                      onChange={(event) => edit(setDuration, event.target.value)}
                      slotProps={{
                        select: { MenuProps: { slotProps: { paper: { sx: whiteSurface } } } },
                      }}
                    >
                      {durations.map(([value, label]) => (
                        <MenuItem key={value} value={value}>
                          {label}
                        </MenuItem>
                      ))}
                    </TextField>
                    {duration === 'custom' && (
                      <TextField
                        label="Custom hours"
                        type="number"
                        value={customHours}
                        fullWidth
                        sx={whiteInput}
                        disabled={isSaving}
                        error={customHours !== '' && !validHours}
                        helperText={`Enter a whole number from 1 to ${maxHours}.`}
                        slotProps={{ htmlInput: { min: 1, max: maxHours, step: 1 } }}
                        onChange={(event) => edit(setCustomHours, event.target.value)}
                      />
                    )}
                  </Box>
                  {validHours && (
                    <Typography variant="body2">
                      Estimated expiry: <strong>{expirationAt(estimateFrom, hours)} (Cairo)</strong>
                    </Typography>
                  )}
                  {!isDirect && (
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      Time starts when approval commits. At expiry, access ends and unresolved work
                      returns to the original advisor.
                    </Typography>
                  )}
                  {selected.length > maxCases && (
                    <Alert severity="info">Select at most {maxCases} cases per approval.</Alert>
                  )}
                </Stack>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={reviewFooter}>
          <Button onClick={() => setFlow(null)} disabled={isSaving || loading}>
            Close
          </Button>
          {result?.recommendations.length > 0 && (
            <Button
              form="delegation-approval"
              type="submit"
              variant="contained"
              disabled={!canApprove}
            >
              {isDirect ? 'Approve Delegation' : 'Approve Delegations'}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      <Dialog
        open={Boolean(confirmation)}
        onClose={isSaving ? undefined : () => setConfirmation(null)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="confirm-delegations-title"
        slotProps={{ paper: { sx: whiteSurface } }}
      >
        <DialogTitle id="confirm-delegations-title">
          {confirmation?.recipient ? 'Approve delegation?' : 'Approve these delegations?'}
        </DialogTitle>
        {confirmation && (
          <DialogContent>
            <Typography variant="body2">
              {confirmation.recipient
                ? 'Grant temporary access to ' + confirmation.recipient + '.'
                : 'Grant temporary access for ' +
                  confirmation.input.caseIds.length +
                  ' selected cases.'}
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Estimated expiry: {confirmation.expiration} (Cairo).
            </Typography>
            {(!confirmation.recipient || confirmation.input.recipientOverrides?.length > 0) && (
              <Typography variant="body2" sx={{ mt: 1 }}>
                {confirmation.recipient
                  ? 'Override reason: ' + confirmation.input.recipientOverrides[0].reason
                  : 'Reason: ' + confirmation.input.reason}
              </Typography>
            )}
          </DialogContent>
        )}
        <DialogActions sx={reviewFooter}>
          <Button
            variant="outlined"
            sx={secondaryButton}
            disabled={isSaving}
            onClick={() => setConfirmation(null)}
          >
            Cancel
          </Button>
          <Button variant="contained" loading={isSaving} onClick={approve}>
            Confirm approval
          </Button>
        </DialogActions>
      </Dialog>
    </Panel>
  );
}
