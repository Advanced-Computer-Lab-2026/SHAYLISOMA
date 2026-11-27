import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { monoFamily, tones } from '../../../theme/tokens';
import { formatDateTime, initials } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import { meetingLine, slotName } from '../slotLabels';
import StaffSlotChangeAlternatives from './StaffSlotChangeAlternatives';

// One side of the comparison: where the student is now, or where she would move
function SlotBox({ label, slot, seats, replacement, empty = 'Slot information is unavailable.' }) {
  return (
    <Box
      sx={{
        minWidth: 0,
        borderRadius: '16px',
        p: '12px 16px',
        bgcolor: replacement ? tones.green.bg : 'action.hover',
        color: 'text.primary',
      }}
    >
      <Typography sx={{ fontSize: 12.5, opacity: 0.8 }}>{label}</Typography>
      {slot ? (
        <>
          <Typography sx={{ fontWeight: 600, fontSize: 16 }}>{slotName(slot)}</Typography>
          {(slot.meetings ?? []).map((meeting, index) => (
            <Typography key={index} sx={{ fontSize: 14, overflowWrap: 'anywhere' }}>
              {meetingLine(meeting)}
            </Typography>
          ))}
          {seats && (
            <Typography sx={{ fontFamily: monoFamily, fontSize: 13, opacity: 0.8 }}>
              {seats}
            </Typography>
          )}
        </>
      ) : (
        <Typography sx={{ fontSize: 14, opacity: 0.8, mt: 0.5 }}>{empty}</Typography>
      )}
    </Box>
  );
}

/**
 * REQ-46/47/48 for both staff views: the selected request, the
 * current slot beside the chosen alternative, every alternative checked by the server, and the
 * decision. The comparison is read only; only the confirmed approve/reject POST changes anything,
 * and the server re-checks the chosen group.
 */
export default function StaffSlotChangeReview({ requestId, onChanged, detailsPath }) {
  const toast = useToast();
  const headingId = useId();
  const inQueue = Boolean(detailsPath);
  const [replacementSlot, setReplacementSlot] = useState('');
  const [responseNote, setResponseNote] = useState('');
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [decisionError, setDecisionError] = useState('');
  const decisionTrigger = useRef(null);
  const submitting = useRef(false);

  const request = useFetch(() => slotChangeRequestsApi.staffDetails(requestId), [requestId]);
  const comparison = useFetch(() => slotChangeRequestsApi.comparison(requestId), [requestId]);

  if (request.loading && !request.data) return <LoadingState variant="details" rows={5} />;
  if (request.error)
    return (
      <Panel>
        <ErrorState error={request.error} onRetry={request.reload} />
      </Panel>
    );

  const data = request.data;
  const pending = data.status === REQUEST_STATUSES.PENDING;
  const compared = comparison.data;
  const alternatives = compared?.alternatives ?? [];
  const canApprove = Boolean(compared?.canApprove && !comparison.loading && !comparison.error);
  const selected = alternatives.find((slot) => slot._id === replacementSlot && slot.isFeasible);
  // The right side of the comparison: the group the student was moved to, or the one chosen now
  const shown =
    data.status === REQUEST_STATUSES.APPROVED ? data.replacementSlot : pending ? selected : null;
  const current = compared?.currentSlot;
  const original = data.originalSlot;
  const currentOrOriginal = current ?? original;
  const isCurrentReplacement = current && current._id === data.replacementSlot?._id;
  const targetSeats = isCurrentReplacement ? current : selected;
  const student = data.student;
  const course = data.originalSlot?.course;

  async function submit() {
    if (
      submitting.current ||
      !decision ||
      !pending ||
      (decision === 'approve' && (!canApprove || !selected))
    )
      return;
    submitting.current = true;
    setSaving(true);
    setDecisionError('');
    try {
      const body = { responseNote: responseNote.trim() };
      if (decision === 'approve') body.replacementSlot = selected._id;
      await slotChangeRequestsApi[decision](requestId, body);
      toast.success(`Slot-change request ${decision === 'approve' ? 'approved' : 'rejected'}`);
      setReplacementSlot('');
      setResponseNote('');
      setErrors({});
      onChanged?.();
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      setDecisionError(error.message);
    } finally {
      setDecision(null);
      setSaving(false);
      submitting.current = false;
      request.reload();
      comparison.reload();
    }
  }

  const preference = (
    <Box component="section" sx={{ borderTop: rowRule, pt: 1.5 }}>
      <Typography component="h3" variant="h6">
        Student preference note
      </Typography>
      <Typography
        variant="body2"
        sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
      >
        {data.preferenceNote || 'No preference note provided.'}
      </Typography>
    </Box>
  );

  const decisionControls = pending ? (
    <>
      <Typography component="h3" variant="h6">
        Your decision
      </Typography>
      {comparison.data && !comparison.loading && !comparison.error && !canApprove && (
        <Typography variant="body2" sx={{ color: 'warning.dark', mt: 0.5 }}>
          Approval requires the original slot in the current unprocessed schedule, Ready for Student
          Review. You can still reject this Pending request.
        </Typography>
      )}
      {(decisionError || errors.replacementSlot) && (
        <Typography role="alert" variant="body2" sx={{ color: 'error.main', mt: 0.5 }}>
          {errors.replacementSlot ?? decisionError}
        </Typography>
      )}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          mt: 1.5,
          ...(inQueue && {
            '@container (min-width: 690px)': { flexDirection: 'row', alignItems: 'start' },
          }),
        }}
      >
        <TextField
          fullWidth
          multiline
          minRows={inQueue ? 2 : 3}
          label="Response note (optional)"
          placeholder="Add a note for the student"
          value={responseNote}
          onChange={(event) => {
            setResponseNote(event.target.value);
            if (errors.responseNote)
              setErrors((previous) => ({ ...previous, responseNote: undefined }));
          }}
          disabled={saving}
          error={Boolean(errors.responseNote)}
          helperText={
            errors.responseNote ??
            `${responseNote.length.toLocaleString('en-US')} / 2,000 characters`
          }
          slotProps={{ htmlInput: { maxLength: 2000 } }}
          sx={{ flex: 1, minWidth: 0 }}
        />
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Button
            variant="outlined"
            color="error"
            disabled={saving}
            onClick={(event) => {
              decisionTrigger.current = event.currentTarget;
              setDecision('reject');
            }}
          >
            Reject
          </Button>
          <Button
            variant="contained"
            disabled={saving || !canApprove || !selected}
            onClick={(event) => {
              decisionTrigger.current = event.currentTarget;
              setDecision('approve');
            }}
          >
            {selected ? `Approve and move to ${slotName(selected)}` : 'Approve'}
          </Button>
        </Box>
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.75 }}>
        {canApprove && !selected
          ? 'Choose an available replacement group to approve.'
          : canApprove
            ? 'Approval reserves the new seat and releases the current one.'
            : 'You can reject this request without changing the schedule.'}
      </Typography>
    </>
  ) : (
    <>
      <Typography component="h3" variant="h6">
        Request outcome
      </Typography>
      {data.respondedBy && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          {data.respondedBy.fullName} · {labelFor(data.respondedBy.role)}
        </Typography>
      )}
      <Typography
        variant="body2"
        sx={{ mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
      >
        {data.responseNote || 'No response note available.'}
      </Typography>
    </>
  );

  return (
    <Box sx={{ minWidth: 0, containerType: 'inline-size' }}>
      <Panel flush aria-labelledby={headingId} sx={{ overflow: 'visible' }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1.5,
            p: { xs: 2, md: 2.5 },
            borderBottom: rowRule,
          }}
        >
          <Box
            aria-hidden
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'ember.100',
              color: 'ember.700',
              fontWeight: 600,
            }}
          >
            {initials(student?.fullName)}
          </Box>
          <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
            <Typography
              id={headingId}
              component="h2"
              variant="h5"
              sx={{ overflowWrap: 'anywhere' }}
            >
              {student?.fullName ?? 'Student unavailable'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
              {[
                student?.studentProfile?.studentId,
                course && [course.name, course.code].filter(Boolean).join(' · '),
                [labelFor(data.term?.season), data.term?.academicYear].filter(Boolean).join(' '),
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: { xs: 'start', sm: 'end' },
              flexDirection: 'column',
              gap: 0.5,
            }}
          >
            <StatusChip status={data.status} />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Submitted {formatDateTime(data.createdAt)} (Cairo)
            </Typography>
          </Box>
          {(detailsPath || student?._id) && (
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 1,
                flexBasis: '100%',
                '@container (min-width: 680px)': { flexBasis: 'auto' },
              }}
            >
              {detailsPath && (
                <Button size="small" component={RouterLink} to={detailsPath}>
                  Full details
                </Button>
              )}
              {student?._id && (
                <Button
                  size="small"
                  variant="outlined"
                  component={RouterLink}
                  to={`/advising-schedules/${student._id}`}
                >
                  Open schedule
                </Button>
              )}
            </Box>
          )}
        </Box>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr)',
            alignItems: 'start',
            ...(!inQueue && {
              '@container (min-width: 790px)': {
                gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
              },
            }),
          }}
        >
          <Box sx={{ minWidth: 0, p: { xs: 2, md: 2.5 }, display: 'grid', gap: 2 }}>
            <Box component="section" aria-label="Requested change">
              <Typography component="h3" variant="h6" sx={{ mb: 1 }}>
                Requested change
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr)',
                  gap: 1,
                  alignItems: 'stretch',
                  '@container (min-width: 500px)': {
                    gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                  },
                }}
              >
                <SlotBox
                  label={current ? 'Current assigned slot' : 'Original assigned slot'}
                  slot={currentOrOriginal}
                  seats={
                    typeof currentOrOriginal?.assignedCount === 'number'
                      ? `${currentOrOriginal.assignedCount} of ${currentOrOriginal.capacity} seats taken`
                      : null
                  }
                />
                <ArrowForwardRounded
                  aria-hidden
                  sx={{
                    alignSelf: 'center',
                    justifySelf: 'center',
                    color: 'text.secondary',
                    transform: 'rotate(90deg)',
                    '@container (min-width: 500px)': { transform: 'none' },
                  }}
                />
                <Box aria-live="polite" sx={{ display: 'grid' }}>
                  <SlotBox
                    label={
                      data.status === REQUEST_STATUSES.APPROVED
                        ? 'Approved replacement slot'
                        : 'Replacement slot'
                    }
                    slot={shown}
                    empty={
                      pending
                        ? 'Choose an available replacement group below.'
                        : 'No replacement was applied.'
                    }
                    replacement={Boolean(shown)}
                    seats={
                      typeof targetSeats?.remainingCapacity === 'number'
                        ? `${targetSeats.remainingCapacity} of ${targetSeats.capacity} seats left`
                        : null
                    }
                  />
                </Box>
              </Box>
              {current && original && current._id !== original._id && (
                <Typography
                  variant="body2"
                  sx={{ mt: 1, color: 'text.secondary', overflowWrap: 'anywhere' }}
                >
                  Originally assigned {slotName(original)}
                  {original.meetings?.length
                    ? ` · ${original.meetings.map(meetingLine).join(' / ')}`
                    : ''}
                </Typography>
              )}
            </Box>
            {!inQueue && preference}
            <StaffSlotChangeAlternatives
              comparison={comparison}
              pageSize={inQueue ? 3 : 5}
              readOnly={!pending}
              selectionEnabled={pending && canApprove && !saving}
              selectedId={pending ? (selected?._id ?? '') : ''}
              onSelect={setReplacementSlot}
            />
            {inQueue && preference}
          </Box>
          <Box
            component={inQueue ? 'footer' : 'aside'}
            aria-label={pending ? 'Your decision' : 'Request outcome'}
            sx={{
              minWidth: 0,
              p: { xs: 2, md: 2.5 },
              borderTop: rowRule,
              ...(!inQueue && {
                '@container (min-width: 790px)': {
                  borderTop: 0,
                  borderLeft: rowRule,
                  alignSelf: 'stretch',
                },
              }),
            }}
          >
            {decisionControls}
          </Box>
        </Box>
      </Panel>

      <ConfirmDialog
        open={Boolean(decision)}
        title={
          decision === 'approve' ? 'Approve this slot change?' : 'Reject this slot-change request?'
        }
        message={
          decision === 'approve'
            ? `Move the student to group ${selected?.groupNumber}. The schedule and both seat counts will change together.`
            : 'The request will be Rejected. The schedule and seat counts will remain unchanged.'
        }
        confirmLabel={decision === 'approve' ? 'Approve request' : 'Reject request'}
        destructive={decision === 'reject'}
        loading={saving}
        onConfirm={submit}
        onClose={() => {
          setDecision(null);
          requestAnimationFrame(() => decisionTrigger.current?.focus());
        }}
      />
    </Box>
  );
}
