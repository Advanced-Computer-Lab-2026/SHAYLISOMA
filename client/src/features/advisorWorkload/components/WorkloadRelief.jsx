import { Link } from 'react-router-dom';
import { useState } from 'react';
import {
  Alert,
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
import CoverageApproval, { WorkloadImpact } from './CoverageApproval';
import { formatDateTime } from '../../../utils/format';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { advisorWorkloadApi as api } from '../api';
import { graduationPermissionNote, reviewFooter, whiteSurface } from './workforceUi';

const labels = {
  AWAITING_COORDINATOR: 'Awaiting Coordinator approval',
  AWAITING_PERMISSION: 'Awaiting permission',
  PARTIALLY_AUTHORIZED: 'Partially authorized',
  AUTHORIZED: 'Authorized',
  DELEGATED: 'Delegated',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
  RESOLVED: 'Resolved',
};
const tones = {
  AWAITING_COORDINATOR: 'PENDING',
  AWAITING_PERMISSION: 'PENDING',
  PARTIALLY_AUTHORIZED: 'PENDING',
  AUTHORIZED: 'APPROVED',
  DELEGATED: 'OPEN',
  RESOLVED: 'COMPLETED',
  DECLINED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
};
const awaitingApproval = (status) =>
  ['AUTHORIZED', 'PARTIALLY_AUTHORIZED', 'AWAITING_COORDINATOR'].includes(status);
const requestPriority = (status) =>
  awaitingApproval(status)
    ? 0
    : status === 'AWAITING_PERMISSION'
      ? 1
      : status === 'DELEGATED'
        ? 2
        : 3;
const requestAction = (status, personal) => {
  if (status === 'AWAITING_COORDINATOR' && personal) return 'View coverage';
  if (awaitingApproval(status)) return personal ? 'View permission' : 'Review and Approve Coverage';
  if (status === 'AWAITING_PERMISSION') return personal ? 'Review request' : 'View request';
  if (status === 'DELEGATED') return 'View Active Coverage';
  return status === 'RESOLVED' ? 'View Completed Request' : 'Review Request';
};
function nextStep(record, personal) {
  if (record.status === 'AWAITING_PERMISSION')
    return personal
      ? 'Choose drafts and name their receiving advisors.'
      : 'Waiting for the original advisor to grant permission.';
  if (awaitingApproval(record.status)) {
    if (personal) return 'The Coordinator reviews and approves the coverage.';
    if (!Array.isArray(record.ready) || record.ready.length)
      return 'Review the named recipients and approve eligible coverage.';
    return record.blocked?.length
      ? 'Review the restrictions on each draft before approving.'
      : 'Refresh to check whether any permissions are still available.';
  }
  if (record.status === 'DELEGATED') return 'Receiving advisors complete the academic work.';
  return 'No further action on this request.';
}
const requestChips = (status) => <StatusChip status={tones[status]} label={labels[status]} />;
const requestStages = {
  AWAITING_COORDINATOR: 'Awaiting Coordinator approval',
  AWAITING_PERMISSION: 'Coverage requested',
  PARTIALLY_AUTHORIZED: 'Partial permission granted',
  AUTHORIZED: 'Author permission granted',
  DELEGATED: 'Delegation executed',
  RESOLVED: 'Workload relief resolved',
  DECLINED: 'Request declined',
  CANCELLED: 'Request cancelled',
  EXPIRED: 'Request expired',
};
function CoverageProgress({ record }) {
  const milestones = record.history
    .filter(
      (event) => !event.outcome?.startsWith('DELEGATION_') && event.outcome !== 'CONSENT_WITHDRAWN',
    )
    .map((event) => ({
      ...event,
      label: event.additionalRequestedPoints
        ? 'Additional relief requested (' + event.additionalRequestedPoints + ' pts)'
        : event.outcome === 'ADDITIONAL_RELIEF_DECLINED'
          ? 'Additional relief declined'
          : event.outcome === 'ADDITIONAL_RELIEF_EXPIRED'
            ? 'Additional permission expired'
            : requestStages[event.status],
    }));
  for (const event of record.grantMilestones ?? []) {
    milestones.push({
      ...event,
      label: {
        ACTIVE: 'Delegation executed',
        COMPLETED: 'Academic work completed',
        REVOKED: 'Delegation revoked',
        EXPIRED: 'Delegation expired',
      }[event.status],
    });
  }
  if (
    record.status === 'RESOLVED' &&
    !milestones.some((event) => event.label === 'Workload relief resolved')
  ) {
    const resolution = record.history.find((event) => event.status === 'RESOLVED');
    if (resolution) milestones.push({ ...resolution, label: 'Workload relief resolved' });
  }
  milestones.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return (
    <Box component="details">
      <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
        Request progress
      </Typography>
      <Stack component="ol" spacing={0.5} sx={{ pl: 3, my: 1 }}>
        {milestones.map((event, index) => (
          <Typography component="li" key={index} variant="body2">
            {event.label}
            {event.explanation ? ' / ' + event.explanation : ''}
            {event.actorName ? ' / ' + event.actorName : ''} / {formatDateTime(event.at)} (Cairo)
          </Typography>
        ))}
      </Stack>
    </Box>
  );
}

export function ResolveOverload({ advisorId, close, review, created }) {
  const { data, error, loading, reload } = useFetch(
    () => api.reliefPreview(advisorId),
    [advisorId],
  );
  const [request, setRequest] = useState(false);
  const [category, setCategory] = useState('GRADUATION_DRAFT');
  const [explanation, setExplanation] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const points =
    data &&
    (category === 'SCHEDULE_PREPARATION'
      ? data.scheduleReliefPoints
      : Math.min(Math.max(0, data.excess - data.transferablePoints), data.permissionPoints));

  async function send() {
    setBusy(true);
    setFailure(null);
    try {
      const result = await api.createRelief({
        advisorId,
        category,
        requestedPoints: points,
        explanation: explanation.trim(),
      });
      created(result.data._id);
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : close}
      slotProps={{ paper: { sx: whiteSurface } }}
    >
      <DialogTitle>Resolve overload</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {loading && <Typography role="status">Checking workload...</Typography>}
          {(error || failure) && (
            <Alert severity="error" action={error && <Button onClick={reload}>Retry</Button>}>
              {error?.message ?? failure}
            </Alert>
          )}
          {data && (
            <>
              <Typography variant="h6">{data.advisor.fullName}</Typography>
              <Typography>
                {data.advisor.workload} workload points / {data.advisor.capacity} effective capacity
                / <strong>{data.excess} excess</strong>
              </Typography>
              <Typography variant="body2">
                {data.plan.recommendations.length} eligible transfers / {data.transferablePoints}{' '}
                points of potential relief
              </Typography>
              <Typography variant="body2">
                {data.permissionCount} private drafts require author permission /{' '}
                {data.permissionPoints} points. {graduationPermissionNote}
              </Typography>
              <Typography variant="body2">
                {data.restrictedCount} restricted or blocked / {data.receivingCapacity} points of
                receiving capacity
              </Typography>
              {!data.plan.recommendations.length && !points && (
                <Alert severity="info">
                  No eligible transfer or permission request is available. Review the advisor's
                  capacity and availability in Manage Advisors.
                </Alert>
              )}
              {data.plan.recommendations.length > 0 && (
                <Button variant="contained" onClick={() => review(data.plan)}>
                  Review transferable cases
                </Button>
              )}
              {data.scheduleReliefPoints > 0 && !request && (
                <Button
                  variant="outlined"
                  onClick={() => {
                    setCategory('SCHEDULE_PREPARATION');
                    setRequest(true);
                  }}
                >
                  Request Schedule Preparation Coverage
                </Button>
              )}
              {category === 'GRADUATION_DRAFT' && points > 0 && !request && (
                <Button variant="outlined" onClick={() => setRequest(true)}>
                  Request Coverage Permission
                </Button>
              )}
              {request && points > 0 && (
                <>
                  <Typography variant="body2">
                    {category === 'SCHEDULE_PREPARATION' ? (
                      'Request ' +
                      points +
                      ' points of schedule preparation for Coordinator approval.'
                    ) : (
                      <>
                        Request {points} points of graduation draft coverage (up to{' '}
                        {data.draftsNeeded} drafts). Relief depends on author permission and
                        available advisors.
                      </>
                    )}
                  </Typography>
                  <TextField
                    label="Explanation (optional)"
                    fullWidth
                    multiline
                    value={explanation}
                    onChange={(event) => setExplanation(event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 300 } }}
                  />
                </>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={reviewFooter}>
        <Button onClick={close} disabled={busy}>
          Close
        </Button>
        {request && points > 0 && (
          <Button variant="contained" loading={busy} onClick={send}>
            Send coverage request
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export function CoverageRequests({
  personal = false,
  requestId,
  onOpen,
  onClose,
  onChanged,
  requests,
}) {
  const { data, error, loading, reload } = requests;
  return (
    <Panel sx={whiteSurface}>
      <PanelTitle>Coverage requests</PanelTitle>
      {loading && <Typography role="status">Loading coverage requests...</Typography>}
      {error && (
        <Alert severity="error" action={<Button onClick={reload}>Retry</Button>}>
          {error.message}
        </Alert>
      )}
      {data?.length === 0 && <Typography variant="body2">No coverage requests.</Typography>}
      <Stack spacing={1}>
        {data
          ?.slice()
          .sort((a, b) => requestPriority(a.status) - requestPriority(b.status))
          .map((row) => (
            <Box
              key={row._id}
              sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', py: 0.5 }}
            >
              <Typography variant="body2">
                {row.advisor?.fullName ?? 'Advisor'} / {row.requestedPoints} requested /{' '}
                {row.authorizedPoints} authorized / {row.executedPoints} delegated
              </Typography>
              {requestChips(row.status)}
              <Typography variant="caption" sx={{ flexBasis: '100%', color: 'text.secondary' }}>
                {nextStep(row, personal)}
              </Typography>
              <Button size="small" onClick={() => onOpen(row._id)}>
                {requestAction(row.status, personal)}
              </Button>
            </Box>
          ))}
      </Stack>
      {requestId && (
        <CoverageRequest
          key={requestId}
          id={requestId}
          personal={personal}
          close={onClose}
          changed={onChanged ?? reload}
        />
      )}
    </Panel>
  );
}

function CoverageRequest({ id, personal, close, changed }) {
  const { data, error, loading, reload } = useFetch(() => api.reliefRequest(id), [id]);
  const [recipients, setRecipients] = useState({});
  const [suggestion, setSuggestion] = useState(false);
  const [approvalTarget, setApprovalTarget] = useState(null);
  const [approvedCount, setApprovedCount] = useState(0);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [additionalOpen, setAdditionalOpen] = useState(false);
  const [additionalPoints, setAdditionalPoints] = useState('');
  const [additionalReason, setAdditionalReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const drafts = (data?.draftOptions ?? [])
    .filter((draft) => recipients[draft._id])
    .map((draft) => ({
      draftId: draft._id,
      version: draft.version,
      recipientId: recipients[draft._id],
    }));

  const selectedPoints = (data?.draftOptions ?? [])
    .filter((draft) => recipients[draft._id])
    .reduce((sum, draft) => sum + draft.points, 0);
  function suggest() {
    setRecipients(Object.fromEntries(data.suggested.map((row) => [row.draftId, row.recipientId])));
    setSuggestion(true);
  }
  function approved(count) {
    setApprovedCount(count);
    reload();
    changed();
  }

  async function respond(action) {
    setBusy(true);
    setFailure(null);
    try {
      await api.respondRelief(id, {
        action,
        ...(action === 'AUTHORIZE' && { drafts }),
        ...(action === 'REQUEST_ADDITIONAL' && {
          requestedPoints: Number(additionalPoints),
          explanation: additionalReason.trim(),
        }),
      });
      setAdditionalOpen(false);
      setRecipients({});
      setSuggestion(false);
      setConfirmCancel(false);
      reload();
      changed();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth={personal ? 'sm' : 'md'}
      onClose={busy ? undefined : close}
      slotProps={{ paper: { sx: whiteSurface } }}
    >
      <DialogTitle>
        {data?.category === 'SCHEDULE_PREPARATION'
          ? 'Schedule preparation coverage request'
          : 'Graduation coverage request'}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          {loading && <Typography role="status">Loading coverage request...</Typography>}
          {(error || failure) && (
            <Alert severity="error" action={error && <Button onClick={reload}>Retry</Button>}>
              {error?.message ?? failure}
            </Alert>
          )}
          {approvedCount > 0 && (
            <Alert severity="success">{approvedCount} delegations approved.</Alert>
          )}
          {data && (
            <>
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Typography variant="h6">
                  {data.advisorSummary?.name ?? 'Original advisor'}
                </Typography>
                {requestChips(data.status)}
              </Stack>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {nextStep(data, personal)}
              </Typography>
              <Typography variant="body2">
                Requested {formatDateTime(data.requestedAt)} (Cairo)
              </Typography>
              <Typography variant="body2">
                Workload {data.advisorSummary?.workload ?? 'Unavailable'} points / effective
                capacity {data.advisorSummary?.capacity ?? 'Unavailable'}
              </Typography>
              <Typography variant="body2">
                {data.requestedPoints} points originally requested /{' '}
                {data.additionalRequestedPoints ?? 0} additional requested
              </Typography>
              <Typography variant="body2">
                {data.approvedPoints ?? data.executedPoints} approved / {data.executedPoints}{' '}
                delegated / {data.completedPoints ?? 0} completed points
              </Typography>
              <Typography variant="body2">
                Request reason: {data.explanation || 'No explanation provided'}
              </Typography>
              {personal && data.additionalReliefLimit > 0 && !additionalOpen && (
                <Button disabled={busy} onClick={() => setAdditionalOpen(true)}>
                  Request Additional Relief
                </Button>
              )}
              {additionalOpen && data.additionalReliefLimit > 0 && (
                <Stack spacing={1}>
                  <TextField
                    label="Additional relief points"
                    type="number"
                    size="small"
                    value={additionalPoints}
                    onChange={(event) => setAdditionalPoints(event.target.value)}
                    helperText={
                      'Up to ' +
                      data.additionalReliefLimit +
                      ' points based on current overload and eligible cases.'
                    }
                    slotProps={{ htmlInput: { min: 1, max: data.additionalReliefLimit, step: 1 } }}
                  />
                  <TextField
                    label="Reason (optional)"
                    size="small"
                    value={additionalReason}
                    onChange={(event) => setAdditionalReason(event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 300 } }}
                  />
                  <Stack direction="row" spacing={1}>
                    <Button disabled={busy} onClick={() => setAdditionalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="contained"
                      loading={busy}
                      disabled={
                        !Number.isInteger(Number(additionalPoints)) ||
                        Number(additionalPoints) < 1 ||
                        Number(additionalPoints) > data.additionalReliefLimit
                      }
                      onClick={() => respond('REQUEST_ADDITIONAL')}
                    >
                      Request additional points
                    </Button>
                  </Stack>
                </Stack>
              )}
              {data.draftOptions && (
                <>
                  <Typography variant="body2">
                    {selectedPoints} points selected /{' '}
                    {Math.max(
                      0,
                      (data.currentRoundPoints ?? data.requestedPoints) - selectedPoints,
                    )}{' '}
                    requested points remaining.
                  </Typography>
                  <WorkloadImpact advisor={data.advisorSummary} moved={selectedPoints} />
                  <Button onClick={suggest} disabled={busy || !data.draftOptions.length}>
                    Suggest Coverage Plan
                  </Button>
                  {suggestion && (
                    <Alert
                      severity={
                        data.suggestedPoints < (data.currentRoundPoints ?? data.requestedPoints)
                          ? 'warning'
                          : 'info'
                      }
                    >
                      {data.suggestedPoints < (data.currentRoundPoints ?? data.requestedPoints)
                        ? 'Available drafts and advisor capacity cover only ' +
                          data.suggestedPoints +
                          ' points.'
                        : 'Suggested recipients are selected. Review them before authorizing.'}
                    </Alert>
                  )}
                  {!data.draftOptions.length && (
                    <Typography variant="body2">No eligible drafts are available.</Typography>
                  )}
                  {data.draftOptions.map((draft) => (
                    <Box key={draft._id}>
                      <Typography variant="body2" sx={{ mb: 0.5, overflowWrap: 'anywhere' }}>
                        {draft.name} / {draft.points} points
                      </Typography>
                      <TextField
                        select
                        size="small"
                        fullWidth
                        label="Receiving advisor"
                        slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                        value={recipients[draft._id] ?? ''}
                        disabled={!draft.recipients.length || busy}
                        onChange={(event) =>
                          setRecipients({ ...recipients, [draft._id]: event.target.value })
                        }
                      >
                        <MenuItem value="">Keep this draft with me</MenuItem>
                        {draft.recipients.map((recipient, index) => (
                          <MenuItem key={recipient._id} value={recipient._id}>
                            {recipient.fullName} / {recipient.remaining} pts available /{' '}
                            {recipient.availability === 'LIMITED'
                              ? 'Limited availability'
                              : 'Fully available'}
                            {recipient.specialization ? ' / Graduation planning specialist' : ''}
                            {index === 0 ? ' / Recommended' : ''}
                          </MenuItem>
                        ))}
                      </TextField>
                      {!draft.recipients.length && (
                        <Typography variant="caption">
                          No receiving advisor has capacity.
                        </Typography>
                      )}
                    </Box>
                  ))}
                </>
              )}
              {!personal && !loading && data.ready?.length > 0 && (
                <CoverageApproval
                  key={data.snapshotId}
                  record={data}
                  onApproved={approved}
                  onBusy={setBusy}
                  actionTarget={approvalTarget}
                />
              )}
              {!personal &&
                data.blocked?.map((choice) => (
                  <Alert key={choice.caseId} severity="warning">
                    {choice.label}
                    {choice.recipientName ? ' / ' + choice.recipientName : ''}: {choice.reason}
                  </Alert>
                ))}
              {data.activeCoverage?.length > 0 && (
                <Button
                  component={Link}
                  onClick={close}
                  to={
                    (personal ? '/delegated-work' : '/advisor-workload') +
                    '?delegation=' +
                    data.activeCoverage[0].id
                  }
                >
                  View Active Coverage
                </Button>
              )}
              <CoverageProgress record={data} />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={reviewFooter}>
        <Button onClick={close} disabled={busy}>
          Close
        </Button>
        {personal && data?.status === 'AWAITING_PERMISSION' && (
          <>
            <Button disabled={busy} onClick={() => respond('DECLINE')}>
              Decline
            </Button>
            <Button
              variant="contained"
              loading={busy}
              disabled={!drafts.length}
              onClick={() => respond('AUTHORIZE')}
            >
              Authorize selected drafts
            </Button>
          </>
        )}
        {!personal && (
          <Button disabled={busy || loading} onClick={reload}>
            Refresh request
          </Button>
        )}
        {!personal && <Box component="span" ref={setApprovalTarget} sx={{ display: 'contents' }} />}
        {!personal && data?.canCancel && (
          <Button
            color="error"
            variant="outlined"
            disabled={busy}
            onClick={() => setConfirmCancel(true)}
          >
            Cancel request
          </Button>
        )}
      </DialogActions>
      <Dialog
        open={confirmCancel}
        maxWidth="xs"
        fullWidth
        onClose={busy ? undefined : () => setConfirmCancel(false)}
      >
        <DialogTitle>Cancel coverage request?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This closes the request and withdraws its unused permissions.
          </Typography>
          {failure && <Alert severity="error">{failure}</Alert>}
        </DialogContent>
        <DialogActions sx={reviewFooter}>
          <Button disabled={busy} onClick={() => setConfirmCancel(false)}>
            Keep request
          </Button>
          <Button
            variant="contained"
            color="error"
            loading={busy}
            onClick={() => respond('CANCEL')}
          >
            Cancel request
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
