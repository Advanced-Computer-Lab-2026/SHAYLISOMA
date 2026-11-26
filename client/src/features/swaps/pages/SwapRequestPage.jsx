import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { SWAP_STATUSES } from '../../../constants/enums';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, Panel } from '../../../components/layout/surfaces';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import MiniWeek from '../../schedules/components/MiniWeek';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, palette } from '../../../theme/tokens';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import { registrationApi } from '../../registration/api';
import { swapApi } from '../api';

// A swap trades whole tutorial schedules, so every group is named by its group and tutorial
const groupName = (group) =>
  group ? `${tutorialLabel(group)} · ${group.major} ${group.semester}` : '—';
const rowRule = '1px solid rgba(17,17,17,.06)';
const OPEN_REQUEST_WARNING =
  'You already have an open schedule swap request. Withdraw it in My requests before posting another.';

function SectionTitle({ children, end }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
      <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
        {children}
      </Typography>
      <Typography sx={{ ml: 'auto', fontSize: 12.5, color: 'text.secondary' }}>{end}</Typography>
    </Box>
  );
}

// REQ-35, REQ-36, REQ-37, REQ-38, REQ-39
// One screen: on the left what you can do (post a request, take someone's, withdraw yours), on
// the right your week and the week you would move to.
export default function SwapRequestPage() {
  const toast = useToast();
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completing, setCompleting] = useState(null);
  // REQ-37: a swap is immediate and cannot be undone, so it is confirmed first
  const [swapWith, setSwapWith] = useState(null); // the open request about to be completed
  const [completionError, setCompletionError] = useState('');
  const [previewKey, setPreviewKey] = useState(null); // the group whose week is shown
  const {
    data: mine,
    loading: mineLoading,
    error: mineError,
    reload: reloadMine,
  } = useFetch(() => swapApi.mine());
  const {
    data: eligibleRequests,
    loading: eligibleRequestsLoading,
    error: eligibleRequestsError,
    reload: reloadEligibleRequests,
  } = useFetch(() => swapApi.eligible());
  const {
    data: eligible,
    loading: eligibleLoading,
    error: eligibleError,
    reload: reloadEligible,
  } = useFetch(() => registrationApi.eligibleGroups());

  const requests = mine?.requests ?? [];
  const openRequest = requests.some((request) => request.status === SWAP_STATUSES.OPEN);

  const refresh = () => {
    reloadMine();
    reloadEligible();
    reloadEligibleRequests();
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
      toast.success('Schedule swap request submitted');
      refresh();
    } catch (error) {
      if (/already have an open schedule swap request/i.test(error?.message ?? '')) {
        toast.warning(OPEN_REQUEST_WARNING);
        reloadMine();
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
      toast.success('Schedule swap request withdrawn');
      setConfirmOpen(false);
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
      toast.success('Schedule swap completed');
      refresh();
    } catch (error) {
      const reason = error?.message ?? 'Unable to complete this schedule swap.';
      setCompletionError(
        `${reason} Your requests are refreshing. Choose an available open request and try again.`,
      );
      reloadMine();
      reloadEligibleRequests();
      toast.error(error);
    } finally {
      setCompleting(null);
      setSwapWith(null);
    }
  }

  const current = mine?.currentSchedule;
  const offers = eligibleRequests?.requests ?? [];
  const groups = eligible?.groups ?? [];

  // The week on the right: the offer or group last pointed at, else the first one available
  const previews = [
    ...offers.map((request) => ({
      key: `offer-${request._id}`,
      group: request.requesterSchedule,
      note: 'You would move here',
    })),
    ...groups.map((group) => ({
      key: `group-${group._id}`,
      group,
      note: 'A group you can ask for',
    })),
  ];
  const preview = previews.find((entry) => entry.key === previewKey) ?? previews[0] ?? null;

  return (
    <PageLayout
      title="Schedule swaps"
      subtitle="Trade your whole tutorial schedule with a student who takes exactly your courses. The other student stays anonymous."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule swaps' }]}
    >
      {mineLoading ? (
        <LoadingState variant="details" rows={5} />
      ) : mineError ? (
        <ErrorState error={mineError} onRetry={refresh} />
      ) : (
        <Box
          className="page-fill"
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 360px' },
            gridTemplateRows: { lg: 'minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            {/* REQ-35: post a request for one or more groups */}
            <Box
              component="section"
              sx={{
                borderRadius: '24px',
                p: '20px 24px',
                color: '#FFFFFF',
                background: `linear-gradient(135deg, ${palette.accent[500]} 0%, #5B5BE6 60%, #5B2FB8 100%)`,
              }}
            >
              <Typography sx={{ fontSize: 12.5, opacity: 0.8 }}>Post a swap request</Typography>
              <Typography
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 22,
                  letterSpacing: '-0.03em',
                }}
              >
                Which groups would you move to?
              </Typography>
              {eligibleLoading ? (
                <Typography sx={{ mt: 1, fontSize: 13, opacity: 0.8 }}>Loading groups…</Typography>
              ) : eligibleError ? (
                <Typography sx={{ mt: 1, fontSize: 13 }}>{eligibleError.message}</Typography>
              ) : !eligible?.hasSchedule ? (
                <Typography sx={{ mt: 1, fontSize: 13, opacity: 0.8 }}>
                  Groups appear here once your processed schedule is available.
                </Typography>
              ) : !groups.length ? (
                <Typography sx={{ mt: 1, fontSize: 13, opacity: 0.8 }}>
                  No other published group matches your registered courses.
                </Typography>
              ) : (
                <Box
                  sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}
                >
                  {groups.map((group) => {
                    const picked = selectedIds.includes(group._id);
                    return (
                      <ButtonBase
                        key={group._id}
                        aria-pressed={picked}
                        onMouseEnter={() => setPreviewKey(`group-${group._id}`)}
                        onFocus={() => setPreviewKey(`group-${group._id}`)}
                        onClick={() =>
                          setSelectedIds((ids) =>
                            picked ? ids.filter((id) => id !== group._id) : [...ids, group._id],
                          )
                        }
                        sx={{
                          borderRadius: 999,
                          px: 1.75,
                          py: 0.9,
                          fontSize: 13,
                          fontWeight: 600,
                          bgcolor: picked ? '#FFFFFF' : 'rgba(255,255,255,.16)',
                          color: picked ? 'grey.900' : '#FFFFFF',
                          '&:focus-visible': { outline: '2px solid #FFFFFF', outlineOffset: 2 },
                        }}
                      >
                        {picked ? '✓ ' : ''}
                        {tutorialLabel(group)}
                      </ButtonBase>
                    );
                  })}
                  <Button
                    variant="contained"
                    disabled={!selectedIds.length || saving || !current}
                    loading={saving && !confirmOpen}
                    onClick={submit}
                    sx={{
                      ml: 'auto',
                      bgcolor: '#FFFFFF',
                      color: 'grey.900',
                      '&:hover': { bgcolor: '#FFFFFF' },
                      '&.Mui-disabled': {
                        bgcolor: 'rgba(255,255,255,.2)',
                        color: 'rgba(255,255,255,.6)',
                      },
                    }}
                  >
                    Post swap request
                  </Button>
                </Box>
              )}
              {openRequest && (
                <Typography sx={{ mt: 1, fontSize: 12.5, opacity: 0.85 }}>
                  Withdraw your open request under My requests before posting another.
                </Typography>
              )}
            </Box>

            {/* REQ-36/37: requests from students who want your group */}
            <Panel sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              <SectionTitle end={offers.length ? `${offers.length} match your courses` : undefined}>
                Students you can swap with
              </SectionTitle>
              {eligibleRequestsLoading ? (
                <LoadingState variant="details" rows={3} />
              ) : eligibleRequestsError ? (
                <ErrorState error={eligibleRequestsError} onRetry={reloadEligibleRequests} />
              ) : !offers.length ? (
                <EmptyState
                  title="Nobody is asking for your group yet"
                  description="Post a request above. The swap happens as soon as a matching student takes it."
                />
              ) : (
                <Box
                  sx={{
                    flex: 1,
                    minHeight: 0,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  {offers.map((request) => (
                    <Box
                      key={request._id}
                      onMouseEnter={() => setPreviewKey(`offer-${request._id}`)}
                      onFocus={() => setPreviewKey(`offer-${request._id}`)}
                      tabIndex={0}
                      role="group"
                      aria-label={`Preview ${groupName(request.requesterSchedule)} schedule`}
                      sx={{
                        flex: '1 0 auto',
                        maxHeight: 84,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        py: 1.25,
                        borderTop: rowRule,
                        '&:focus-visible': {
                          outline: '2px solid',
                          outlineColor: 'primary.main',
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600 }}>
                          {groupName(request.requesterSchedule)}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                          Wants group{request.desiredGroups.length === 1 ? '' : 's'}{' '}
                          {request.desiredGroups.map((group) => group.groupNumber).join(', ')} ·{' '}
                          {labelFor(eligibleRequests.term?.season)}{' '}
                          {eligibleRequests.term?.academicYear}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        variant="contained"
                        color="secondary"
                        disabled={Boolean(completing)}
                        loading={completing === request._id}
                        onClick={() => setSwapWith(request)}
                      >
                        Swap schedules
                      </Button>
                    </Box>
                  ))}
                </Box>
              )}
              {completionError && completing === null && (
                <Typography role="alert" sx={{ fontSize: 13, color: 'error.main', mt: 1 }}>
                  {completionError}
                </Typography>
              )}
            </Panel>

            {/* REQ-38/39: your own requests */}
            <Panel sx={{ maxHeight: 190, overflowY: 'auto' }}>
              <SectionTitle
                end={`${requests.filter((request) => request.status === SWAP_STATUSES.OPEN).length} open`}
              >
                My requests
              </SectionTitle>
              {!requests.length ? (
                <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 0.5 }}>
                  No swap requests yet.
                </Typography>
              ) : (
                requests.map((request) => (
                  <Box
                    key={request._id}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      py: 1,
                      borderTop: rowRule,
                    }}
                  >
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600 }}>
                        Group {request.requesterSchedule.groupNumber} → group
                        {request.desiredGroups.length === 1 ? '' : 's'}{' '}
                        {request.desiredGroups.map((group) => group.groupNumber).join(', ')}
                      </Typography>
                      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                        {labelFor(request.term?.season)} {request.term?.academicYear}
                      </Typography>
                    </Box>
                    <StatusChip status={request.status} size="small" />
                    {request.status === SWAP_STATUSES.OPEN && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={saving}
                        onClick={() => {
                          setWithdrawing(request._id);
                          setConfirmOpen(true);
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                  </Box>
                ))
              )}
            </Panel>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            <InkPanel sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.7)' }}>
                Your schedule now
              </Typography>
              <Typography
                sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 20, mb: 1.5 }}
              >
                {current ? groupName(current) : 'Not processed yet'}
              </Typography>
              {current ? (
                <MiniWeek dark items={current.items} />
              ) : (
                <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.7)' }}>
                  Your schedule appears here after the Coordinator assigns and processes it.
                </Typography>
              )}
            </InkPanel>
            <Panel sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                {preview?.note ?? 'The week you would move to'}
              </Typography>
              <Typography
                sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 20, mb: 1.5 }}
              >
                {preview ? groupName(preview.group) : 'Point at a group to see its week'}
              </Typography>
              <MiniWeek items={preview?.group?.items ?? []} />
            </Panel>
          </Box>
        </Box>
      )}
      <ConfirmDialog
        open={Boolean(swapWith)}
        title={`Swap into ${swapWith ? tutorialLabel(swapWith.requesterSchedule) : 'this group'}?`}
        message="Your whole tutorial schedule is traded with the other student's straight away. This cannot be undone."
        confirmLabel="Swap schedules"
        cancelLabel="Back"
        loading={Boolean(completing)}
        onConfirm={() => complete(swapWith._id)}
        onClose={() => setSwapWith(null)}
      />
      <ConfirmDialog
        open={confirmOpen}
        title="Withdraw this swap request?"
        message="Only an open request can be withdrawn. This action cannot be undone."
        confirmLabel="Withdraw request"
        destructive
        loading={saving}
        onConfirm={withdraw}
        onClose={() => {
          setConfirmOpen(false);
          setWithdrawing(null);
        }}
      />
    </PageLayout>
  );
}
