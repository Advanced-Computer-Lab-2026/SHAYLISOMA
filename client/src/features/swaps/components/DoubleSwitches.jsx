import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import LastPageRounded from '@mui/icons-material/LastPageRounded';
import PauseCircleOutlineRounded from '@mui/icons-material/PauseCircleOutlineRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import useMediaQuery from '@mui/material/useMediaQuery';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { MotionBox, duration, ease } from '../../../motion';
import { glass, radius, tones } from '../../../theme/tokens';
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

const scheduleLabel = groupTitle;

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

function Assignment({ label, group, color }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography component="p" variant="caption" sx={{ color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography component="p" variant="h5" sx={{ color, lineHeight: 1.2, mt: 0.25 }}>
        Group {group.groupNumber}
      </Typography>
      {Number.isInteger(group.tutorialNumber) && (
        <Typography component="p" variant="body2">
          Tutorial {group.tutorialNumber}
        </Typography>
      )}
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
  const completed = status === 'COMPLETED';
  const closed = !pending && !completed;
  const tone = completed ? tones.green : pending ? tones.blue : tones.orange;
  const OutcomeIcon = completed
    ? CheckCircleOutlineRounded
    : pending
      ? SwapHorizRounded
      : PauseCircleOutlineRounded;
  const RouteIcon = closed ? LastPageRounded : ArrowForwardRounded;
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <Box
      component="article"
      id={`double-proposal-${_id}`}
      tabIndex={-1}
      aria-labelledby={`double-title-${_id}`}
      sx={{
        ...glass.tile,
        borderRadius: `${radius.tile}px`,
        borderInlineStart: '3px solid',
        borderInlineStartColor: tone.solid,
        my: 1.25,
        p: { xs: 1.5, sm: 2 },
        scrollMarginBlockStart: 16,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <OutcomeIcon aria-hidden sx={{ color: tone.fg, fontSize: 24 }} />
        <Typography id={`double-title-${_id}`} component="h3" variant="h6">
          {completed
            ? 'Your timetable changed'
            : pending
              ? 'Review your proposed move'
              : 'You kept your timetable'}
        </Typography>
        <StatusChip
          status={status}
          label={processing ? 'Processing' : STATUS_LABEL[status]}
          size="small"
        />
        {!pending && proposal.closedAt && (
          <Typography
            component="p"
            variant="caption"
            sx={{ color: 'text.secondary', ml: { sm: 'auto' } }}
          >
            <time dateTime={proposal.closedAt}>{formatDateTime(proposal.closedAt)} Cairo time</time>
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          bgcolor: tone.bg,
          borderRadius: `${radius.control}px`,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(28px, .7fr) minmax(0, 1fr)',
          alignItems: 'center',
          columnGap: { xs: 0.5, sm: 2 },
          px: { xs: 1, sm: 2 },
          py: 1.5,
          my: 1.5,
        }}
      >
        <Assignment
          label={closed ? 'Retained' : pending ? 'Current' : 'Original'}
          group={participants[0].current}
          color={closed ? tone.fg : 'text.primary'}
        />
        <Box
          aria-hidden="true"
          sx={{ position: 'relative', display: 'grid', placeItems: 'center', color: tone.fg }}
        >
          <MotionBox
            initial={reducedMotion ? false : { scaleX: 0 }}
            whileInView={reducedMotion ? undefined : { scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: duration.draw, ease: ease.grow }}
            sx={{
              position: 'absolute',
              width: '100%',
              transformOrigin: 'left',
              borderTop: '2px solid',
              borderTopStyle: closed ? 'dashed' : 'solid',
              opacity: 0.55,
            }}
          />
          <MotionBox
            initial={reducedMotion ? false : { x: -14 }}
            whileInView={reducedMotion ? undefined : { x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: duration.pop, ease: ease.standard }}
            sx={{
              position: 'relative',
              display: 'grid',
              placeItems: 'center',
              borderRadius: '50%',
              width: { xs: 26, sm: 34 },
              height: { xs: 26, sm: 34 },
              bgcolor: 'background.paper',
              border: '1px solid',
              borderColor: tone.fg,
            }}
          >
            <RouteIcon fontSize="small" />
          </MotionBox>
        </Box>
        <Assignment
          label={completed ? 'Assigned' : 'Proposed'}
          group={participants[0].final}
          color={closed ? 'text.secondary' : tone.fg}
        />
      </Box>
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
        {pending && (
          <LinearProgress
            aria-label="Double Switch confirmations"
            variant="determinate"
            value={(acceptedCount / total) * 100}
            color="secondary"
            sx={{ borderRadius: 1, my: 0.75 }}
          />
        )}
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

      <Box
        component="details"
        key={pending ? 'pending' : 'history'}
        open={pending}
        sx={{
          my: 1,
          borderTop: rowRule,
          '&[open] .participant-caret': { transform: 'rotate(180deg)' },
        }}
      >
        <Box
          component="summary"
          sx={{
            display: 'flex',
            gap: 0.5,
            alignItems: 'center',
            width: 'fit-content',
            py: 1,
            cursor: 'pointer',
            color: 'text.secondary',
            typography: 'body2',
            fontWeight: 600,
            '&::-webkit-details-marker': { display: 'none' },
          }}
        >
          Participant assignments{' '}
          <ExpandMoreRounded aria-hidden className="participant-caret" fontSize="small" />
        </Box>
        <ExchangeTable participants={participants} status={status} />
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
        <Button size="small" aria-expanded={compareOpen} onClick={onCompare}>
          {compareOpen ? 'Hide comparison' : 'Compare schedules'}
        </Button>
        {status === 'COMPLETED' && (
          <Button
            size="small"
            variant="outlined"
            component={Link}
            to="/my-schedule"
            endIcon={<ArrowForwardRounded />}
          >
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
  const { key: navigationKey } = useLocation();
  const focusedNavigation = useRef(null);
  const linkedId = params.get('proposal');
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
  const linkedProposal = linkedId && proposals.find(({ _id }) => _id === linkedId);
  useEffect(() => {
    if (tab !== 'double' || !data || !linkedId || focusedNavigation.current === navigationKey)
      return;
    const target = document.getElementById(
      linkedProposal ? `double-proposal-${linkedId}` : 'double-missing-proposal',
    );
    if (!target) return;
    focusedNavigation.current = navigationKey;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  }, [tab, data, linkedId, linkedProposal, navigationKey]);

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
    next.delete('proposal');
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
        sx={{
          mb: 2,
          p: 0.5,
          minHeight: 40,
          borderRadius: `${radius.control}px`,
          bgcolor: 'action.hover',
          '& .MuiTabs-indicator': { display: 'none' },
          '& .MuiTab-root': {
            minWidth: 0,
            minHeight: 36,
            py: 0.75,
            px: 0.5,
            borderRadius: `${radius.nav}px`,
            color: 'text.secondary',
          },
          '& .MuiTab-root.Mui-selected': {
            bgcolor: 'background.paper',
            color: 'accent.700',
            fontWeight: 600,
          },
        }}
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
        {data && linkedId && !linkedProposal && (
          <Typography id="double-missing-proposal" role="status" tabIndex={-1} sx={{ mb: 1 }}>
            This proposal is unavailable. Your other Double Switch requests are listed here.
          </Typography>
        )}
        {data && !pending.length && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1 }}>
            <SwapHorizRounded aria-hidden sx={{ color: 'accent.700' }} />
            <Box>
              <Typography variant="h6" component="p">
                No pending proposals
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                We check open requests every minute for a three-student match.
              </Typography>
            </Box>
          </Box>
        )}
        {pending.map(renderProposal)}
        {history.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Typography component="h2" variant="h5" sx={{ pt: 2, borderTop: rowRule }}>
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
