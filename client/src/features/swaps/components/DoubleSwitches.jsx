import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { doubleSwitchApi } from '../doubleSwitchApi';
import { groupTitle } from '../swapGroups';
import RequestSwapComparison from './RequestSwapComparison';

const STATUS_LABEL = {
  PENDING: 'Pending confirmation',
  COMPLETED: 'Completed',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

const STATUS_DETAIL = {
  DECLINED: 'A participant declined. Your original request can still be used.',
  EXPIRED: 'The confirmation deadline passed.',
  TERM_CHANGED: 'The academic term changed.',
  REQUEST_OR_SCHEDULE_CHANGED: 'A participant’s request or schedule is no longer eligible.',
  DIRECT_MATCH: 'A suitable direct switch became available.',
};

const scheduleLabel = (group) => groupTitle(group, { withTutorial: true });

function Comparison({ proposalId, status }) {
  const { data, error, loading, reload } = useFetch(
    () => doubleSwitchApi.compare(proposalId),
    [proposalId],
  );
  if (loading) return <LoadingState variant="details" rows={2} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  return (
    <RequestSwapComparison
      current={data.current}
      desired={{ ...data.final, _id: proposalId }}
      desiredTitle={scheduleLabel(data.final)}
      proposalStatus={status}
    />
  );
}

function ExchangeTable({ participants, status }) {
  return (
    <Box
      component="table"
      aria-label="Anonymous Double Switch assignments"
      sx={{
        width: '100%',
        borderCollapse: 'collapse',
        tableLayout: 'fixed',
        typography: 'body2',
        '& th, & td': {
          textAlign: 'left',
          verticalAlign: 'top',
          py: 0.75,
          pr: 0.75,
          overflowWrap: 'anywhere',
        },
        '& thead th': { color: 'text.secondary', fontWeight: 500 },
        '& tbody tr': { borderTop: rowRule },
      }}
    >
      <thead>
        <tr>
          <th scope="col">Participant</th>
          <th scope="col">{status === 'PENDING' ? 'Current group' : 'Original group'}</th>
          <th scope="col">{status === 'COMPLETED' ? 'Assigned group' : 'Proposed group'}</th>
        </tr>
      </thead>
      <tbody>
        {participants.map(({ label, current, final, accepted }) => (
          <tr key={label}>
            <th scope="row">
              {label}
              <Typography component="div" variant="caption" sx={{ color: 'text.secondary' }}>
                {accepted
                  ? 'Accepted'
                  : status === 'PENDING'
                    ? 'Awaiting confirmation'
                    : 'Did not accept'}
              </Typography>
            </th>
            <td>{scheduleLabel(current)}</td>
            <td>{scheduleLabel(final)}</td>
          </tr>
        ))}
      </tbody>
    </Box>
  );
}

function Proposal({ proposal, busy, compareOpen, onCompare, onRespond }) {
  const { _id, status, reason, participants, acceptedCount, acceptedByViewer, expiresAt } =
    proposal;
  const total = participants.length;
  const pending = status === 'PENDING';
  const processing = pending && acceptedCount === total;
  const statusDetail = STATUS_DETAIL[status] ?? STATUS_DETAIL[reason];
  return (
    <Box
      component="article"
      aria-labelledby={`double-title-${_id}`}
      sx={{ py: 1.5, borderBottom: rowRule }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography id={`double-title-${_id}`} component="h3" variant="h6">
          Double Switch
        </Typography>
        <StatusChip
          status={status}
          label={processing ? 'Processing' : STATUS_LABEL[status]}
          size="small"
        />
      </Box>

      <Typography variant="body1" sx={{ fontWeight: 600, mb: 1 }}>
        {status === 'COMPLETED' ? 'Your exchange' : 'Your proposed move'}
        {' · '}
        {scheduleLabel(participants[0].current)} → {scheduleLabel(participants[0].final)}
      </Typography>
      <ExchangeTable participants={participants} status={status} />

      <Box sx={{ my: 1, maxWidth: 360 }}>
        <Typography
          id={`double-status-${_id}`}
          tabIndex={-1}
          role="status"
          variant="body2"
          aria-label={`${STATUS_LABEL[status]} · ${acceptedCount} of ${total} accepted`}
        >
          {acceptedCount} of {total} accepted
        </Typography>
        <LinearProgress
          aria-label="Double Switch confirmations"
          variant="determinate"
          value={(acceptedCount / total) * 100}
          color={status === 'COMPLETED' ? 'success' : 'secondary'}
          sx={{ borderRadius: 1, my: 0.75 }}
        />
      </Box>

      {pending && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {processing
            ? 'Confirming the schedule exchange.'
            : acceptedByViewer
              ? 'You accepted. Waiting for the other confirmations.'
              : 'Your courses stay the same. All three students must accept before any timetable changes.'}{' '}
          {expiresAt && !processing && `Deadline ${formatDateTime(expiresAt)}.`}
        </Typography>
      )}
      {!pending && statusDetail && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {statusDetail}
        </Typography>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
        <Button size="small" aria-expanded={compareOpen} onClick={onCompare}>
          {compareOpen ? 'Hide comparison' : 'Compare schedules'}
        </Button>
        {status === 'COMPLETED' && (
          <Button size="small" component={Link} to="/my-schedule">
            View my schedule
          </Button>
        )}
        {pending && !processing && (
          <>
            {(!acceptedByViewer || busy === 'accept') && (
              <Button
                size="small"
                variant="contained"
                loading={busy === 'accept'}
                disabled={Boolean(busy)}
                onClick={() => onRespond('accept')}
              >
                Accept
              </Button>
            )}
            <Button size="small" disabled={Boolean(busy)} onClick={() => onRespond('decline')}>
              Decline
            </Button>
          </>
        )}
      </Box>
      {compareOpen && <Comparison proposalId={_id} status={status} />}
    </Box>
  );
}

// DS-02–DS-06: keep the existing direct-switch content mounted when its tab is hidden.
export default function DoubleSwitches({ directCount, onScheduleChanged, children }) {
  const [params, setParams] = useSearchParams();
  const tab = params.get('switch') === 'double' ? 'double' : 'direct';
  const { data, loading, error, reload } = useFetch(doubleSwitchApi.list);
  const wasPending = useRef(new Set());
  const toast = useToast();
  const [comparisonId, setComparisonId] = useState(null);
  const [decision, setDecision] = useState(null);
  const [busy, setBusy] = useState(null);
  const [latest, setLatest] = useState(null);

  useEffect(() => {
    if (tab !== 'double') return;
    const update = () => {
      if (document.visibilityState === 'visible') reload();
    };
    const timer = window.setInterval(update, 15_000);
    window.addEventListener('focus', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
    };
  }, [tab, reload]);

  useEffect(() => {
    if (!data) return;
    const completed = data.some(
      ({ status, _id }) => status === 'COMPLETED' && wasPending.current.has(_id),
    );
    wasPending.current = new Set(
      data.filter(({ status }) => status === 'PENDING').map(({ _id }) => _id),
    );
    if (completed) onScheduleChanged();
  }, [data, onScheduleChanged]);

  const proposals = (data ?? []).map((proposal) =>
    proposal._id === latest?._id &&
    proposal.status === 'PENDING' &&
    (latest.status !== 'PENDING' || latest.acceptedCount > proposal.acceptedCount)
      ? latest
      : proposal,
  );
  const pending = proposals.filter(({ status }) => status === 'PENDING');
  const history = proposals.filter(({ status }) => status !== 'PENDING');
  const selected = pending.find(({ _id }) => _id === decision?.id);
  const canRespond = Boolean(
    selected && (decision.action === 'decline' || !selected.acceptedByViewer),
  );

  // A vote or background refresh can remove the control that opened the dialog.
  useEffect(() => {
    if (!decision || canRespond) return;
    const frame = window.requestAnimationFrame(() => {
      const target =
        document.getElementById(`double-status-${decision.id}`) ??
        document.getElementById('double-switch-tab');
      target?.focus();
      setDecision(null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [decision, canRespond]);

  function selectTab(_event, value) {
    const next = new URLSearchParams(params);
    if (value === 'double') next.set('switch', 'double');
    else next.delete('switch');
    setParams(next, { replace: true });
    if (value === 'double') reload();
  }

  async function respond(id, action) {
    setBusy({ id, action });
    try {
      const { data: result } = await doubleSwitchApi.respond(id, action);
      setLatest(result);
      if (result.status === 'COMPLETED') {
        toast.success('Double Switch completed. Your new group is on My schedule.');
        onScheduleChanged();
      } else if (result.status === 'DECLINED') {
        toast.success('Double Switch declined.');
      } else if (result.status === 'PENDING') {
        toast.success('Accepted. Waiting for the other confirmations.');
      } else {
        toast.warning('This Double Switch is no longer available.');
      }
    } catch (requestError) {
      toast.error(requestError);
    } finally {
      reload();
      setBusy(null);
    }
  }

  function renderProposal(proposal) {
    return (
      <Proposal
        key={proposal._id}
        proposal={proposal}
        busy={busy?.id === proposal._id ? busy.action : null}
        compareOpen={comparisonId === proposal._id}
        onCompare={() => setComparisonId((id) => (id === proposal._id ? null : proposal._id))}
        onRespond={(action) => setDecision({ id: proposal._id, action })}
      />
    );
  }

  return (
    <>
      <Tabs
        value={tab}
        onChange={selectTab}
        aria-label="Available schedule switches"
        variant="fullWidth"
        sx={{ mb: 1, borderBottom: rowRule, '& .MuiTab-root': { minWidth: 0, px: 0.5 } }}
      >
        <Tab
          id="direct-switch-tab"
          aria-controls="direct-switch-panel"
          value="direct"
          label={`Direct switches (${directCount})`}
        />
        <Tab
          id="double-switch-tab"
          aria-controls="double-switch-panel"
          value="double"
          label={`Double switches (${pending.length})`}
        />
      </Tabs>
      <Box
        id="direct-switch-panel"
        role="tabpanel"
        aria-labelledby="direct-switch-tab"
        hidden={tab !== 'direct'}
      >
        {children}
      </Box>
      <Box
        id="double-switch-panel"
        role="tabpanel"
        aria-labelledby="double-switch-tab"
        hidden={tab !== 'double'}
      >
        {loading && !data && !error && <LoadingState variant="details" rows={2} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && !pending.length && (
          <Typography variant="body2" sx={{ color: 'text.secondary', py: 0.75 }}>
            No pending Double Switch. Every minute we check open requests for three students who can
            each move to a group they requested.
          </Typography>
        )}
        {pending.map(renderProposal)}
        {history.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Typography component="h3" variant="h6">
              Double Switch history
            </Typography>
            {history.map(renderProposal)}
          </Box>
        )}
      </Box>
      <ConfirmDialog
        open={canRespond && decision?.action === 'accept'}
        title="Accept this Double Switch?"
        message={
          selected &&
          `You will move from ${scheduleLabel(selected.participants[0].current)} to ${scheduleLabel(selected.participants[0].final)}. Once all three students accept, their timetables change immediately. This exchange cannot be undone.`
        }
        confirmLabel="Confirm acceptance"
        loading={busy?.action === 'accept'}
        onClose={() => setDecision(null)}
        onConfirm={() => canRespond && respond(selected._id, 'accept')}
      />
      <ConfirmDialog
        open={canRespond && decision?.action === 'decline'}
        title="Decline this Double Switch?"
        message="The proposal will close for all three students. Your original swap request stays open."
        confirmLabel="Decline"
        destructive
        loading={busy?.action === 'decline'}
        onClose={() => setDecision(null)}
        onConfirm={() => canRespond && respond(selected._id, 'decline')}
      />
    </>
  );
}
