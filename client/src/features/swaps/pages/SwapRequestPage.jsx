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
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import { registrationApi } from '../../registration/api';
import { swapApi } from '../api';

// A swap trades whole tutorial schedules, so every group is named by its group and tutorial
const groupName = (group) =>
  group ? `${tutorialLabel(group)} · ${group.major} ${group.semester}` : '—';
const rowRule = '1px solid rgba(17,17,17,.06)';

// Who the other student is: name, then student ID and email in mono
function StudentLine({ student }) {
  if (!student) return null;
  return (
    <Typography sx={{ fontSize: 13, color: 'text.secondary', overflowWrap: 'anywhere' }}>
      <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>
        {student.fullName}
      </Box>{' '}
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12 }}>
        · {student.studentId} · {student.email}
      </Box>
    </Typography>
  );
}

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
  // Every step that changes something is confirmed first: { kind, id, group }
  const [dialog, setDialog] = useState(null);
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

  const refresh = () => {
    reloadMine();
    reloadEligible();
    reloadEligibleRequests();
  };

  async function submit() {
    setSaving(true);
    try {
      await swapApi.submit(selectedIds);
      setSelectedIds([]);
      toast.success('Schedule swap request submitted');
      refresh();
    } catch (error) {
      toast.error(error);
    } finally {
      setSaving(false);
    }
  }

  // A swap needs both students: one asks to take a request (accept), the one who posted it
  // confirms. Each of these, and backing out, goes through the confirmation dialog.
  const other = dialog?.student;
  const who = other
    ? `${other.fullName} (${other.studentId}, ${other.email})`
    : 'the other student';
  const DIALOGS = {
    withdraw: {
      title: 'Withdraw this swap request?',
      message: 'Only an open request can be withdrawn. This action cannot be undone.',
      confirmLabel: 'Withdraw request',
      destructive: true,
      action: swapApi.withdraw,
      success: 'Schedule swap request withdrawn',
    },
    accept: {
      title: `Ask to swap into ${dialog?.group ? tutorialLabel(dialog.group) : 'this group'}?`,
      message: `You would trade your whole tutorial schedule with ${who}. Nothing changes until they confirm too, and you can cancel before that.`,
      confirmLabel: 'Ask to swap',
      action: swapApi.accept,
      success: 'Sent. The swap happens when the other student confirms',
    },
    confirm: {
      title: `Swap into ${dialog?.group ? tutorialLabel(dialog.group) : 'their group'} now?`,
      message: `Your whole tutorial schedule is traded with ${who} straight away. This uses one of your ${mine?.swapLimit ?? 2} swaps this semester and cannot be undone.`,
      confirmLabel: 'Confirm swap',
      action: swapApi.confirm,
      success: 'Schedule swap completed',
    },
    decline: {
      title: 'Decline this swap?',
      message: 'Your schedule stays as it is and your request stays open for another student.',
      confirmLabel: 'Decline',
      destructive: true,
      action: swapApi.decline,
      success: 'Swap declined',
    },
    cancel: {
      title: 'Cancel your swap offer?',
      message: 'The other student has not confirmed yet, so nothing has changed.',
      confirmLabel: 'Cancel my offer',
      destructive: true,
      action: swapApi.decline,
      success: 'Your offer was cancelled',
    },
  };
  const step = dialog ? DIALOGS[dialog.kind] : null;

  async function runDialog() {
    setSaving(true);
    try {
      await step.action(dialog.id);
      toast.success(step.success);
      setDialog(null);
      refresh();
    } catch (error) {
      toast.error(error);
      setDialog(null);
      refresh();
    } finally {
      setSaving(false);
    }
  }

  const requests = mine?.requests ?? [];
  const openRequest = requests.some((request) => request.status === SWAP_STATUSES.OPEN);
  const current = mine?.currentSchedule;
  const offers = eligibleRequests?.requests ?? [];
  const groups = eligible?.groups ?? [];
  // At most 2 swaps a semester (the server enforces it; this explains it up front)
  const swapLimit = mine?.swapLimit ?? 2;
  const swapsUsed = mine?.swapsUsed ?? 0;
  const noSwapsLeft = swapsUsed >= swapLimit;
  const awaitingMe = requests.some((request) => request.awaitingConfirmation);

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
      subtitle="Trade your whole tutorial schedule with a student who takes exactly your courses. Both of you confirm before anything moves."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule swaps' }]}
      actions={
        mine && (
          <StatusChip
            status={noSwapsLeft ? 'REJECTED' : 'OPEN'}
            label={`${swapsUsed} of ${swapLimit} swaps used this semester`}
          />
        )
      }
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
                background: `linear-gradient(135deg, ${palette.accent[500]} 0%, #8A0014 60%, #3A0008 100%)`,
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
                    disabled={
                      !selectedIds.length || saving || openRequest || !current || noSwapsLeft
                    }
                    loading={saving && !dialog}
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
              {noSwapsLeft ? (
                <Typography sx={{ mt: 1, fontSize: 12.5, opacity: 0.85 }}>
                  You have used both swaps allowed this semester.
                </Typography>
              ) : (
                openRequest && (
                  <Typography sx={{ mt: 1, fontSize: 12.5, opacity: 0.85 }}>
                    You already have an open request. Withdraw it to post another.
                  </Typography>
                )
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
                  description="Post a request above. When a matching student asks to take it, you confirm and the swap happens."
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
                      sx={{
                        flex: '1 0 auto',
                        maxHeight: 96,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 2,
                        py: 1.25,
                        borderTop: rowRule,
                      }}
                    >
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600 }}>
                          {groupName(request.requesterSchedule)}
                        </Typography>
                        <StudentLine student={request.student} />
                        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                          Wants group{request.desiredGroups.length === 1 ? '' : 's'}{' '}
                          {request.desiredGroups.map((group) => group.groupNumber).join(', ')} ·{' '}
                          {labelFor(eligibleRequests.term?.season)}{' '}
                          {eligibleRequests.term?.academicYear}
                        </Typography>
                      </Box>
                      {request.acceptedByMe ? (
                        <>
                          <StatusChip
                            status="PENDING"
                            label="Waiting for them to confirm"
                            size="small"
                          />
                          <Button
                            size="small"
                            variant="outlined"
                            disabled={saving}
                            onClick={() => setDialog({ kind: 'cancel', id: request._id })}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          disabled={saving || noSwapsLeft}
                          onClick={() =>
                            setDialog({
                              kind: 'accept',
                              id: request._id,
                              group: request.requesterSchedule,
                              student: request.student,
                            })
                          }
                        >
                          Ask to swap
                        </Button>
                      )}
                    </Box>
                  ))}
                </Box>
              )}
            </Panel>

            {/* REQ-38/39: your own requests */}
            {/* A swap waiting for your answer is the first thing to see: it moves above the list */}
            <Panel
              sx={{
                maxHeight: 190,
                overflowY: 'auto',
                ...(awaitingMe && { order: -1, borderColor: 'rgba(226,0,26,.35)' }),
              }}
            >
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
                        {request.awaitingConfirmation
                          ? `Wants to swap with you${request.acceptedGroup ? ` · ${tutorialLabel(request.acceptedGroup)}` : ''}`
                          : request.otherStudent
                            ? 'Swapped with'
                            : `${labelFor(request.term?.season)} ${request.term?.academicYear}`}
                      </Typography>
                      <StudentLine student={request.otherStudent} />
                    </Box>
                    {request.awaitingConfirmation ? (
                      <>
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={saving}
                          onClick={() => setDialog({ kind: 'decline', id: request._id })}
                        >
                          Decline
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="secondary"
                          disabled={saving || noSwapsLeft}
                          onClick={() =>
                            setDialog({
                              kind: 'confirm',
                              id: request._id,
                              group: request.acceptedGroup,
                              student: request.otherStudent,
                            })
                          }
                        >
                          Confirm swap
                        </Button>
                      </>
                    ) : (
                      <>
                        <StatusChip status={request.status} size="small" />
                        {request.status === SWAP_STATUSES.OPEN && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            disabled={saving}
                            onClick={() => setDialog({ kind: 'withdraw', id: request._id })}
                          >
                            Withdraw
                          </Button>
                        )}
                      </>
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
        open={Boolean(dialog)}
        title={step?.title}
        message={step?.message}
        confirmLabel={step?.confirmLabel}
        cancelLabel="Back"
        destructive={step?.destructive}
        loading={saving}
        onConfirm={runDialog}
        onClose={() => setDialog(null)}
      />
    </PageLayout>
  );
}
