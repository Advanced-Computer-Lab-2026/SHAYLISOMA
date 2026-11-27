import CheckRounded from '@mui/icons-material/CheckRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { Panel } from '../../../components/layout/surfaces';
import { SWAP_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { tones } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { registrationApi } from '../../registration/api';
import { welcomeApi } from '../../welcome/api';
import { swapApi } from '../api';
import ActiveSwapComparison from '../components/ActiveSwapComparison';
import GroupComparison from '../components/GroupComparison';
import RequestSwapComparison from '../components/RequestSwapComparison';
import { cohortLabel, groupTitle, sessionSummary, sharedGroupNumbers } from '../swapGroups';

const OPEN_REQUEST_WARNING =
  'You already have an open schedule swap request. Withdraw it before posting another.';
const termLabel = (term) => (term ? `${labelFor(term.season)} ${term.academicYear}` : '—');
const desiredText = (groups) =>
  (groups ?? []).map((group) => groupTitle(group)).join(groups?.length > 2 ? ', ' : ' or ');

// What each finished status means for the student, in words (REQ-38)
const STATUS_NOTE = {
  [SWAP_STATUSES.OPEN]: 'Active. Shown above.',
  [SWAP_STATUSES.COMPLETED]: 'Swapped. Your new group is on My schedule.',
  [SWAP_STATUSES.WITHDRAWN]: 'You withdrew this request.',
  [SWAP_STATUSES.EXPIRED]: 'Closed at the swap deadline without a match.',
};
const HISTORY_PREVIEW = 3;

const overline = { display: 'block', fontSize: 12, fontWeight: 500, color: 'text.secondary' };

function SectionHeading({ children, end, description }) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1 }}>
        <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
          {children}
        </Typography>
        {end && (
          <Typography variant="body2" sx={{ ml: 'auto', color: 'text.secondary' }}>
            {end}
          </Typography>
        )}
      </Box>
      {description && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
          {description}
        </Typography>
      )}
    </Box>
  );
}

// The facts the whole page depends on, grouped by spacing and hairlines, not cards
function Facts({ current, term, deadline, swapOpen }) {
  return (
    <Box
      component="dl"
      sx={{
        m: 0,
        mb: 2,
        pb: 2,
        borderBottom: rowRule,
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
        columnGap: 2.5,
        rowGap: 1.5,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box component="dt" sx={overline}>
          My current group
        </Box>
        <Box component="dd" sx={{ m: 0, mt: 0.25 }}>
          {current ? (
            <>
              <Typography component="span" sx={{ display: 'block', fontSize: 22, fontWeight: 700 }}>
                {groupTitle(current)}
              </Typography>
              <Typography
                component="span"
                variant="body2"
                sx={{ display: 'block', color: 'text.secondary' }}
              >
                {[cohortLabel(current), sessionSummary(current)].filter(Boolean).join(' · ')}
              </Typography>
            </>
          ) : (
            <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
              Not processed yet
            </Typography>
          )}
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Box component="dt" sx={overline}>
          Term
        </Box>
        <Box component="dd" sx={{ m: 0, mt: 0.5, fontSize: 17, fontWeight: 600 }}>
          {termLabel(term)}
        </Box>
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Box component="dt" sx={overline}>
          Swap deadline
        </Box>
        <Box
          component="dd"
          sx={{
            m: 0,
            mt: 0.5,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            gap: 0.5,
          }}
        >
          <Typography component="span" variant="mono" sx={{ fontSize: 16, fontWeight: 600 }}>
            {deadline ? formatDateTime(deadline) : '—'}
          </Typography>
          {deadline && (
            <StatusChip
              status={swapOpen ? 'OPEN' : 'EXPIRED'}
              label={swapOpen ? 'Open' : 'Closed'}
              size="small"
            />
          )}
        </Box>
      </Box>
    </Box>
  );
}

// REQ-35, REQ-36, REQ-37, REQ-38, REQ-39
// One journey: find a group → compare it with your week → choose → confirm. With an Open request
// the form gives way to that request (one at a time); then the swaps you can take, then history.
export default function SwapRequestPage() {
  const toast = useToast();
  const [selectedIds, setSelectedIds] = useState([]);
  const [compareId, setCompareId] = useState(null); // the option whose changes are shown
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(null);
  const [completing, setCompleting] = useState(null);
  // REQ-37: a swap is immediate and cannot be undone, so it is confirmed first
  const [swapWith, setSwapWith] = useState(null);
  const [completionError, setCompletionError] = useState('');
  const [comparingOffer, setComparingOffer] = useState(null);
  const [showAllHistory, setShowAllHistory] = useState(false);

  const mineFetch = useFetch(() => swapApi.mine());
  const offersFetch = useFetch(() => swapApi.eligible());
  const groupsFetch = useFetch(() => registrationApi.eligibleGroups());
  // The current term's swap deadline, from the same key dates Home shows
  const keyDates = useFetch(() => welcomeApi.keyDates().catch(() => ({ data: null })));

  const mine = mineFetch.data;
  const requests = mine?.requests ?? [];
  const openRequest = requests.find((request) => request.status === SWAP_STATUSES.OPEN) ?? null;
  const current = mine?.currentSchedule ?? null;
  const offers = offersFetch.data?.requests ?? [];
  const groups = groupsFetch.data?.groups ?? [];
  const shared = sharedGroupNumbers(groups);
  const term = current?.term ?? groupsFetch.data?.term ?? keyDates.data ?? null;
  const deadline = keyDates.data?.swapDeadline ?? openRequest?.term?.swapDeadline ?? null;
  const swapOpen = deadline ? new Date() < new Date(deadline) : true; // the server decides anyway

  const refresh = () => {
    mineFetch.reload();
    groupsFetch.reload();
    offersFetch.reload();
  };

  async function submit() {
    if (openRequest) {
      toast.warning(OPEN_REQUEST_WARNING);
      return;
    }
    setSaving(true);
    try {
      await swapApi.submit(selectedIds);
      setSelectedIds([]);
      toast.success('Swap request posted. It stays open until a matching student accepts it.');
      refresh();
    } catch (error) {
      if (/already have an open schedule swap request/i.test(error?.message ?? '')) {
        toast.warning(OPEN_REQUEST_WARNING);
        mineFetch.reload();
      } else {
        toast.error(error);
      }
    } finally {
      setSaving(false);
    }
  }

  async function withdraw() {
    setSaving(true);
    try {
      await swapApi.withdraw(withdrawing);
      toast.success('Swap request withdrawn. You can post a new one.');
      setWithdrawing(null);
      refresh();
    } catch (error) {
      toast.error(error);
    } finally {
      setSaving(false);
    }
  }

  async function complete(requestId) {
    setCompleting(requestId);
    setCompletionError('');
    try {
      await swapApi.complete(requestId);
      toast.success('Schedules swapped. Your new group is on My schedule.');
      refresh();
    } catch (error) {
      const reason = error?.message ?? 'Unable to complete this schedule swap.';
      setCompletionError(`${reason} The list is refreshing; choose another swap and try again.`);
      mineFetch.reload();
      offersFetch.reload();
      toast.error(error);
    } finally {
      setCompleting(null);
      setSwapWith(null);
    }
  }

  const toggle = (group) => {
    const picked = selectedIds.includes(group._id);
    setSelectedIds((ids) => (picked ? ids.filter((id) => id !== group._id) : [...ids, group._id]));
    setCompareId(group._id);
  };
  const compared =
    groups.find((group) => group._id === compareId) ??
    groups.find((group) => selectedIds.includes(group._id)) ??
    groups[0] ??
    null;

  // REQ-35: why posting waits, in words next to the button
  const blocked = !current
    ? 'Your schedule must be processed before you can ask for a swap.'
    : !swapOpen
      ? `Swap requests closed on ${formatDateTime(deadline)}.`
      : !groups.length
        ? 'No other group has exactly your courses this term.'
        : !selectedIds.length
          ? 'Choose at least one group to post a request.'
          : null;

  const history = showAllHistory ? requests : requests.slice(0, HISTORY_PREVIEW);

  const page = (
    <PageLayout
      title="Schedule swaps"
      subtitle="Trade your whole tutorial schedule with a student who takes exactly your courses. The other student stays anonymous."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule swaps' }]}
    >
      {mineFetch.loading && !mine ? (
        <LoadingState variant="details" rows={5} />
      ) : mineFetch.error ? (
        <ErrorState error={mineFetch.error} onRetry={refresh} />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* 1 · request a swap, or the one Open request (REQ-35, REQ-38, REQ-39) */}
          <Panel sx={{ p: { xs: 2, sm: '20px 24px' } }}>
            <Facts current={current} term={term} deadline={deadline} swapOpen={swapOpen} />

            {openRequest ? (
              <Box aria-labelledby="active-request-title" component="section">
                <Box sx={{ display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.5 }}>
                  <Box
                    sx={{
                      p: 0.75,
                      display: 'flex',
                      bgcolor: 'accent.100',
                      color: 'accent.700',
                      borderRadius: 1.5,
                    }}
                  >
                    <SwapHorizRounded fontSize="small" />
                  </Box>
                  <Box sx={{ flex: '1 1 190px', minWidth: 0 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1,
                        mb: 0.5,
                      }}
                    >
                      <Typography id="active-request-title" component="h2" variant="h6">
                        My active request
                      </Typography>
                      <StatusChip status={SWAP_STATUSES.OPEN} size="small" />
                    </Box>
                    <Typography
                      sx={{
                        fontSize: { xs: 22, sm: 24 },
                        fontWeight: 700,
                        letterSpacing: '-0.02em',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {groupTitle(openRequest.requesterSchedule)} →{' '}
                      {desiredText(openRequest.desiredGroups)}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                      {termLabel(openRequest.term)} · posted {formatDateTime(openRequest.createdAt)}
                    </Typography>
                  </Box>
                  {/* REQ-39: the one action on an Open request */}
                  <Button
                    variant="outlined"
                    color="error"
                    size="small"
                    startIcon={<DeleteOutlineRounded />}
                    sx={{ color: 'error.main', borderColor: 'divider', ml: 'auto' }}
                    disabled={saving}
                    onClick={() => setWithdrawing(openRequest._id)}
                  >
                    Withdraw request
                  </Button>
                </Box>

                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1,
                    p: 1.25,
                    mt: 1.5,
                    bgcolor: 'accent.50',
                    borderRadius: 1.5,
                  }}
                >
                  <InfoOutlined fontSize="small" sx={{ color: 'accent.700', flexShrink: 0 }} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography component="h3" variant="body2" sx={{ fontWeight: 600 }}>
                      What happens next?
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      When a student in {desiredText(openRequest.desiredGroups)} with exactly your
                      courses accepts, your whole schedules swap straight away and you are notified.
                      If nobody accepts before the swap deadline, the request expires.
                    </Typography>
                  </Box>
                </Box>
                <Typography variant="body2" sx={{ mt: 1, fontWeight: 500 }}>
                  Only one request can be open at a time. To ask for other groups, withdraw this one
                  first.
                </Typography>

                <ActiveSwapComparison
                  key={openRequest._id}
                  current={current ?? openRequest.requesterSchedule}
                  desiredGroups={openRequest.desiredGroups}
                />
              </Box>
            ) : (
              <Box aria-labelledby="request-swap-title" component="section">
                <Typography id="request-swap-title" component="h2" variant="h5">
                  Request a schedule swap
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25, mb: 1.5 }}>
                  Choose the groups you would move to. You can choose more than one; you move to
                  whichever a matching student accepts first.
                </Typography>

                {groupsFetch.loading && !groupsFetch.data ? (
                  <LoadingState variant="details" rows={2} />
                ) : groupsFetch.error ? (
                  <ErrorState error={groupsFetch.error} onRetry={groupsFetch.reload} />
                ) : !groupsFetch.data?.hasSchedule ? (
                  <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
                    Groups appear here once the Coordinator assigns and processes your schedule.
                  </Typography>
                ) : !groups.length ? (
                  <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
                    No other published group takes exactly your courses this term, so there is
                    nothing to swap into yet.
                  </Typography>
                ) : (
                  <>
                    <Typography
                      component="h3"
                      variant="h6"
                      sx={{ mb: 0.75 }}
                      id="swap-groups-label"
                    >
                      Eligible groups
                    </Typography>
                    <Box
                      role="group"
                      aria-labelledby="swap-groups-label"
                      sx={{
                        display: 'grid',
                        gap: 1,
                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(175px, 100%), 1fr))',
                        p: 0.75,
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 2,
                      }}
                    >
                      {groups.map((group) => {
                        const picked = selectedIds.includes(group._id);
                        return (
                          <ButtonBase
                            key={group._id}
                            role="checkbox"
                            aria-checked={picked}
                            disabled={!swapOpen || !current}
                            onClick={() => toggle(group)}
                            sx={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              justifyContent: 'flex-start',
                              gap: 1,
                              textAlign: 'left',
                              p: 1,
                              minWidth: 0,
                              borderRadius: 1.5,
                              position: 'relative',
                              bgcolor: picked ? 'ember.100' : 'transparent',
                              '&:not(:last-of-type)::after': {
                                content: '""',
                                position: 'absolute',
                                insetBlock: 8,
                                insetInlineEnd: -4,
                                borderInlineEnd: rowRule,
                                display: { xs: 'none', sm: 'block' },
                              },
                              '&:hover': {
                                bgcolor: picked ? 'ember.100' : 'action.hover',
                              },
                              '&.Mui-focusVisible': {
                                boxShadow: '0 0 0 4px rgba(10,132,255,.15)',
                              },
                              '&.Mui-disabled': { opacity: 0.55 },
                            }}
                          >
                            <Box
                              aria-hidden
                              sx={{
                                mt: '2px',
                                width: 18,
                                height: 18,
                                flexShrink: 0,
                                borderRadius: '6px',
                                display: 'grid',
                                placeItems: 'center',
                                border: '1.5px solid',
                                borderColor: picked ? 'ember.700' : 'grey.500',
                                bgcolor: picked ? 'ember.700' : 'transparent',
                                color: 'common.white',
                              }}
                            >
                              {picked && <CheckRounded sx={{ fontSize: 14 }} />}
                            </Box>
                            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                                {groupTitle(group, { withTutorial: shared.has(group.groupNumber) })}
                              </Typography>
                              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                                {sessionSummary(group)}
                              </Typography>
                            </Box>
                          </ButtonBase>
                        );
                      })}
                    </Box>

                    {current && compared && (
                      <RequestSwapComparison
                        current={current}
                        desired={compared}
                        desiredTitle={groupTitle(compared, {
                          withTutorial: shared.has(compared.groupNumber),
                        })}
                        chosen={selectedIds.includes(compared._id)}
                      />
                    )}
                  </>
                )}

                {/* the one primary action of this section, with its reason when it waits */}
                <Box
                  sx={{
                    mt: 2,
                    pt: 1.5,
                    borderTop: rowRule,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', flex: '1 1 260px', minWidth: 0 }}
                    aria-live="polite"
                  >
                    {blocked ?? (
                      <>
                        <Box component="strong" sx={{ color: 'ember.700' }}>
                          {selectedIds.length} group{selectedIds.length === 1 ? '' : 's'} selected
                        </Box>
                        <br />
                        Your schedule changes only when a matching student accepts.
                      </>
                    )}
                  </Typography>
                  <Button
                    variant="contained"
                    disabled={Boolean(blocked) || saving}
                    loading={saving}
                    onClick={submit}
                    sx={{ bgcolor: 'ember.700', '&:hover': { bgcolor: 'ember.700' } }}
                  >
                    Post swap request
                  </Button>
                </Box>
              </Box>
            )}
          </Panel>

          {/* 2 · swaps you can take now (REQ-36, REQ-37). Requesters stay anonymous */}
          <Panel sx={{ p: { xs: 2, sm: '20px 24px' } }} aria-labelledby="available-swaps-title">
            <SectionHeading
              end={
                offers.length ? (
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-block',
                      px: 1,
                      py: 0.25,
                      borderRadius: 4,
                      bgcolor: tones.green.bg,
                      color: 'success.main',
                      fontWeight: 600,
                    }}
                  >
                    {offers.length} available
                  </Box>
                ) : undefined
              }
              description="Students in other groups who want your group. Taking one trades your whole tutorial schedule with theirs straight away."
            >
              <Box
                component="span"
                id="available-swaps-title"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}
              >
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    p: 0.75,
                    borderRadius: 1.5,
                    bgcolor: 'accent.100',
                    color: 'accent.700',
                  }}
                >
                  <GroupsOutlined fontSize="small" />
                </Box>
                Available swaps
              </Box>
            </SectionHeading>
            {offersFetch.loading && !offersFetch.data ? (
              <LoadingState variant="details" rows={2} />
            ) : offersFetch.error ? (
              <ErrorState error={offersFetch.error} onRetry={offersFetch.reload} />
            ) : !offers.length ? (
              <Typography variant="body2" sx={{ color: 'text.secondary', py: 0.5 }}>
                {!swapOpen
                  ? 'Swaps are closed for this term.'
                  : 'Nobody is asking for your group right now. New requests appear here as soon as they are posted.'}
              </Typography>
            ) : (
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {offers.map((request) => {
                  const their = request.requesterSchedule;
                  const open = comparingOffer === request._id;
                  return (
                    <Box
                      component="li"
                      key={request._id}
                      sx={{
                        display: 'grid',
                        gridTemplateAreas: {
                          xs: '"info" "changes" "actions" "comparison"',
                          md: '"info actions" "changes changes" "comparison comparison"',
                          lg: '"info changes actions" "comparison comparison comparison"',
                        },
                        gridTemplateColumns: {
                          xs: 'minmax(0, 1fr)',
                          md: 'minmax(0, 1fr) auto',
                          lg: 'minmax(0, 1fr) auto auto',
                        },
                        alignItems: 'center',
                        rowGap: 1,
                        columnGap: 2,
                        py: 1.25,
                        borderTop: rowRule,
                      }}
                    >
                      <Box sx={{ display: 'contents' }}>
                        <Box sx={{ gridArea: 'info', minWidth: 0 }}>
                          <Typography
                            sx={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}
                          >
                            A student in {groupTitle(their)} wants your group
                          </Typography>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {[
                              cohortLabel(their),
                              sessionSummary(their),
                              termLabel(offersFetch.data?.term),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: 1,
                            gridArea: 'actions',
                            justifySelf: { xs: 'start', md: 'end' },
                          }}
                        >
                          <Button
                            size="small"
                            aria-expanded={open}
                            onClick={() => setComparingOffer(open ? null : request._id)}
                          >
                            {open ? 'Hide changes' : 'Show changes'}
                          </Button>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={Boolean(completing)}
                            loading={completing === request._id}
                            onClick={() => setSwapWith(request)}
                            sx={{
                              bgcolor: 'ember.700',
                              color: 'common.white',
                              '&:hover': { bgcolor: 'ember.700' },
                            }}
                          >
                            Swap into {groupTitle(their)}
                          </Button>
                        </Box>
                      </Box>
                      {open && current && <GroupComparison current={current} desired={their} />}
                    </Box>
                  );
                })}
              </Box>
            )}
            {completionError && completing === null && (
              <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 1 }}>
                {completionError}
              </Typography>
            )}
          </Panel>

          {/* 3 · every request and how it ended (REQ-38) */}
          <Panel sx={{ p: { xs: 2, sm: '20px 24px' } }} aria-labelledby="my-requests-title">
            <SectionHeading end={requests.length ? `${requests.length} in total` : undefined}>
              <Box component="span" id="my-requests-title">
                My requests
              </Box>
            </SectionHeading>
            {!requests.length ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                No swap requests yet. Requests you post appear here with their status.
              </Typography>
            ) : (
              <>
                <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                  {history.map((request) => (
                    <Box
                      component="li"
                      key={request._id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 1.5,
                        py: 1,
                        borderTop: rowRule,
                      }}
                    >
                      <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
                        <Typography
                          sx={{ fontSize: 16, fontWeight: 600, overflowWrap: 'anywhere' }}
                        >
                          {groupTitle(request.requesterSchedule)} →{' '}
                          {desiredText(request.desiredGroups)}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                          {termLabel(request.term)} · posted {formatDateTime(request.createdAt)} ·{' '}
                          {STATUS_NOTE[request.status] ?? labelFor(request.status)}
                        </Typography>
                      </Box>
                      <StatusChip status={request.status} size="small" sx={{ ml: 'auto' }} />
                    </Box>
                  ))}
                </Box>
                {requests.length > HISTORY_PREVIEW && (
                  <Button
                    size="small"
                    sx={{ mt: 0.5 }}
                    onClick={() => setShowAllHistory((shown) => !shown)}
                  >
                    {showAllHistory ? 'Show fewer' : `Show all ${requests.length} requests`}
                  </Button>
                )}
              </>
            )}
          </Panel>
        </Box>
      )}

      <ConfirmDialog
        open={Boolean(swapWith)}
        title={`Swap into ${swapWith ? groupTitle(swapWith.requesterSchedule) : 'this group'}?`}
        message="Your whole tutorial schedule is traded with the other student's straight away. This cannot be undone."
        confirmLabel="Swap schedules"
        cancelLabel="Back"
        loading={Boolean(completing)}
        onConfirm={() => complete(swapWith._id)}
        onClose={() => setSwapWith(null)}
      />
      <ConfirmDialog
        open={Boolean(withdrawing)}
        title="Withdraw this swap request?"
        message="It stops being offered to other students straight away and cannot be reopened. You can post a new request afterwards."
        confirmLabel="Withdraw request"
        destructive
        loading={saving}
        onConfirm={withdraw}
        onClose={() => setWithdrawing(null)}
      />
    </PageLayout>
  );

  return (
    <Box
      sx={{
        'main:has(&)': { maxWidth: 'none', px: { md: 0 } },
        // Keep the comparison's visually hidden change labels inside their rows.
        '& ul[aria-label^="Changes from"] > li': { position: 'relative', overflow: 'clip' },
      }}
    >
      {page}
    </Box>
  );
}
