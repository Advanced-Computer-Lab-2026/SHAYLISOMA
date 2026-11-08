import { useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CircularProgress from '@mui/material/CircularProgress';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import { SWAP_STATUSES } from '../../../constants/enums';
import PageLayout from '../../../components/layout/PageLayout';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { registrationApi } from '../../registration/api';
import { swapApi } from '../api';

function GroupSchedule({ title, group, selected, onToggle }) {
  return (
    <Accordion>
      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
        <Stack direction="row" sx={{ alignItems: 'center', width: '100%', gap: 1 }}>
          {onToggle && (
            <FormControlLabel
              label=""
              onClick={(event) => event.stopPropagation()}
              onFocus={(event) => event.stopPropagation()}
              control={
                <Checkbox
                  checked={selected}
                  onChange={(event) => onToggle(event.target.checked)}
                  slotProps={{ input: { 'aria-label': `Select group ${group.groupNumber}` } }}
                />
              }
            />
          )}
          <Typography>
            {title} — Group {group.groupNumber}, {group.major}, semester {group.semester}
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails>
        <WeeklySchedule items={group.items} />
      </AccordionDetails>
    </Accordion>
  );
}

// REQ-35, REQ-36, REQ-37, REQ-38, REQ-39
export default function SwapRequestPage() {
  const toast = useToast();
  const [selectedIds, setSelectedIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [withdrawing, setWithdrawing] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [completing, setCompleting] = useState(null);
  const [completionError, setCompletionError] = useState('');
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
      setCompletionError(error?.message ?? 'Unable to complete this schedule swap');
      toast.error(error);
    } finally {
      setCompleting(null);
    }
  }

  const openRequest = mine?.requests?.some((request) => request.status === SWAP_STATUSES.OPEN);
  return (
    <PageLayout
      title="Schedule swaps"
      subtitle="Request a whole-schedule group swap for the current term. Your current schedule is read-only."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule swaps' }]}
    >
      {mineLoading ? (
        <LoadingState variant="details" rows={5} />
      ) : mineError ? (
        <ErrorState error={mineError} onRetry={refresh} />
      ) : (
        <Stack spacing={3}>
          <Stack spacing={1.5}>
            <Typography variant="h6">Your current processed schedule</Typography>
            {mine?.currentSchedule ? (
              <GroupSchedule title="Current" group={mine.currentSchedule} />
            ) : (
              <EmptyState
                title="A processed schedule is required"
                description="Your current schedule will appear here after the Coordinator assigns and processes it."
              />
            )}
          </Stack>

          <Stack spacing={1.5}>
            <Typography variant="h6">Open requests you can swap with</Typography>
            {eligibleRequestsLoading ? (
              <LoadingState variant="details" rows={4} />
            ) : eligibleRequestsError ? (
              <ErrorState error={eligibleRequestsError} onRetry={reloadEligibleRequests} />
            ) : !eligibleRequests?.requests?.length ? (
              <EmptyState title="No eligible open requests" />
            ) : (
              eligibleRequests.requests.map((request) => (
                <Accordion key={request._id}>
                  <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                    <Typography>
                      {labelFor(eligibleRequests.term?.season)}{' '}
                      {eligibleRequests.term?.academicYear}: Group{' '}
                      {request.requesterSchedule.groupNumber} to your group
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Stack spacing={2}>
                      <Typography variant="body2">
                        Requester current group: {request.requesterSchedule.groupNumber}; desired
                        groups: {request.desiredGroups.map((group) => group.groupNumber).join(', ')}
                      </Typography>
                      <GroupSchedule
                        title="Requester current schedule"
                        group={request.requesterSchedule}
                      />
                      {request.desiredGroups.map((group, index) => (
                        <GroupSchedule
                          key={`${group.groupNumber}-${index}`}
                          title="Desired"
                          group={group}
                        />
                      ))}
                      <Button
                        variant="contained"
                        disabled={Boolean(completing)}
                        onClick={() => complete(request._id)}
                        startIcon={
                          completing === request._id ? (
                            <CircularProgress size={16} color="inherit" />
                          ) : null
                        }
                        sx={{ alignSelf: 'flex-start' }}
                      >
                        Complete swap
                      </Button>
                      {completionError && completing === null && (
                        <Typography role="alert" variant="body2" sx={{ color: 'error.main' }}>
                          {completionError}
                        </Typography>
                      )}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              ))
            )}
          </Stack>

          <Stack spacing={1.5}>
            <Typography variant="h6">Choose desired groups</Typography>
            {eligibleLoading ? (
              <LoadingState variant="details" rows={4} />
            ) : eligibleError ? (
              <ErrorState error={eligibleError} onRetry={refresh} />
            ) : !eligible?.hasSchedule ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Eligible groups appear when your processed schedule is available.
              </Typography>
            ) : !eligible.groups.length ? (
              <EmptyState
                title="No eligible destination groups"
                description="No other published group matches your current registered courses."
              />
            ) : (
              <>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Select one or more groups. The system records your current group and full schedule
                  automatically.
                </Typography>
                {eligible.groups.map((group) => (
                  <GroupSchedule
                    key={group._id}
                    title="Desired"
                    group={group}
                    selected={selectedIds.includes(group._id)}
                    onToggle={(checked) =>
                      setSelectedIds((ids) =>
                        checked ? [...ids, group._id] : ids.filter((id) => id !== group._id),
                      )
                    }
                  />
                ))}
                <Button
                  variant="contained"
                  disabled={
                    !selectedIds.length || saving || Boolean(openRequest) || !mine?.currentSchedule
                  }
                  onClick={submit}
                  startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Submit swap request
                </Button>
                {openRequest && (
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    You already have an open swap request.
                  </Typography>
                )}
              </>
            )}
          </Stack>

          <Stack spacing={1.5}>
            <Typography variant="h6">My requests</Typography>
            {!mine?.requests?.length ? (
              <EmptyState title="No swap requests yet" />
            ) : (
              mine.requests.map((request) => (
                <Accordion key={request._id}>
                  <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      sx={{
                        alignItems: { sm: 'center' },
                        justifyContent: 'space-between',
                        width: '100%',
                        gap: 1,
                      }}
                    >
                      <Typography>
                        {labelFor(request.term?.season)} {request.term?.academicYear}: Group{' '}
                        {request.requesterSchedule.groupNumber} →{' '}
                        {request.desiredGroups.map((group) => group.groupNumber).join(', ')}
                      </Typography>
                      <StatusChip status={request.status} size="small" />
                    </Stack>
                  </AccordionSummary>
                  <AccordionDetails>
                    <Stack spacing={2}>
                      <Typography variant="body2">
                        Current group: {request.requesterSchedule.groupNumber}; desired groups:{' '}
                        {request.desiredGroups.map((group) => group.groupNumber).join(', ')}
                      </Typography>
                      <WeeklySchedule items={request.requesterSchedule.items} />
                      {request.desiredGroups.map((group) => (
                        <GroupSchedule key={group.template} title="Desired" group={group} />
                      ))}
                      {request.status === SWAP_STATUSES.OPEN && (
                        <Button
                          variant="outlined"
                          color="error"
                          disabled={saving}
                          onClick={() => {
                            setWithdrawing(request._id);
                            setConfirmOpen(true);
                          }}
                          sx={{ alignSelf: 'flex-start' }}
                        >
                          Withdraw request
                        </Button>
                      )}
                    </Stack>
                  </AccordionDetails>
                </Accordion>
              ))
            )}
          </Stack>
        </Stack>
      )}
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
