import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { InkPanel, Panel } from '../../../components/layout/surfaces';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, gradient, monoFamily, palette, sessionTone } from '../../../theme/tokens';
import { formatDateTime, initials } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import { slotName } from '../slotLabels';

const meetingLine = (meeting) =>
  `${labelFor(meeting.day)} · ${meeting.startTime}–${meeting.endTime}${meeting.room ? ` · ${meeting.room}` : ''}`;

// One side of the comparison: where the student is now, or where she would move
function SlotBox({ label, slot, seats, tone }) {
  return (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        borderRadius: '16px',
        p: '12px 16px',
        bgcolor: tone ? tone.bg : 'rgba(17,17,17,.05)',
        color: tone ? tone.fg : 'text.primary',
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
        <Typography sx={{ fontSize: 14, opacity: 0.8, mt: 0.5 }}>
          Pick a group from the checks below.
        </Typography>
      )}
    </Box>
  );
}

/**
 * REQ-46/47/48 for the staff list: the selected request (who, which session, her note), the
 * current slot beside the chosen alternative, every alternative checked by the server, and the
 * decision. The comparison is read only; only the confirmed approve/reject POST changes anything,
 * and the server re-checks the chosen group.
 */
export default function StaffSlotChangeReview({ requestId, onChanged, detailsPath }) {
  const toast = useToast();
  const [replacementSlot, setReplacementSlot] = useState('');
  const [responseNote, setResponseNote] = useState('');
  const [decision, setDecision] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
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
  const canApprove = Boolean(compared?.canApprove);
  const feasible = alternatives.filter((slot) => slot.isFeasible);
  const selected = alternatives.find((slot) => slot._id === replacementSlot);
  // The right side of the comparison: the group the student was moved to, or the one chosen now
  const shown = data.status === REQUEST_STATUSES.APPROVED ? data.replacementSlot : selected;
  const current = compared?.currentSlot ?? data.originalSlot;
  const student = data.student;
  const course = data.originalSlot?.course;

  const reloadAll = () => {
    request.reload();
    comparison.reload();
    onChanged?.();
  };

  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    try {
      const body = { responseNote: responseNote.trim() };
      if (decision === 'approve') body.replacementSlot = replacementSlot;
      await slotChangeRequestsApi[decision](requestId, body);
      toast.success(`Slot-change request ${decision === 'approve' ? 'approved' : 'rejected'}`);
      setReplacementSlot('');
      setResponseNote('');
      setErrors({});
    } catch (error) {
      setErrors(error.fieldErrors ?? {});
      toast.error(error);
    } finally {
      setDecision(null);
      setSaving(false);
      submitting.current = false;
      reloadAll();
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
      {/* REQ-46: the request */}
      <Panel aria-label="Request">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            aria-hidden
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: gradient.progress,
              color: '#FFFFFF',
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: 15,
            }}
          >
            {initials(student?.fullName)}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontWeight: 600, fontSize: 16 }}>
              {student?.fullName ?? 'Student unavailable'} wants a different{' '}
              {labelFor(data.originalSlot?.type)?.toLowerCase() || 'slot'}
            </Typography>
            <Typography
              sx={{
                fontFamily: monoFamily,
                fontSize: 13,
                color: 'text.secondary',
                overflowWrap: 'anywhere',
              }}
            >
              {[
                student?.studentProfile?.studentId,
                course ? `${course.name} · ${course.code}` : null,
                `${labelFor(data.term?.season)} ${data.term?.academicYear ?? ''}`.trim(),
                `asked ${formatDateTime(data.createdAt)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
          <Button size="small" variant="text" component={RouterLink} to={detailsPath}>
            Full details
          </Button>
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

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            mt: 1.75,
            flexDirection: { xs: 'column', sm: 'row' },
            '& > :not(svg)': { alignSelf: 'stretch' },
          }}
        >
          <SlotBox
            label="Now"
            slot={current}
            seats={
              current && typeof current.assignedCount === 'number'
                ? `${current.assignedCount} of ${current.capacity} seats taken`
                : null
            }
          />
          <ArrowForwardRounded sx={{ color: 'text.secondary', flexShrink: 0 }} />
          <SlotBox
            label={
              data.status === REQUEST_STATUSES.APPROVED
                ? 'Moved to'
                : pending
                  ? 'Move to'
                  : 'Not moved'
            }
            slot={shown}
            tone={shown ? sessionTone(shown.type) : null}
            seats={
              selected && typeof selected.remainingCapacity === 'number'
                ? `${selected.remainingCapacity} seat${selected.remainingCapacity === 1 ? '' : 's'} left`
                : null
            }
          />
        </Box>

        <Box
          sx={{ mt: 1.5, borderRadius: '14px', p: '10px 14px', bgcolor: 'rgba(255,255,255,.7)' }}
        >
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {student?.fullName?.split(' ')[0] ?? 'The student'}’s note
          </Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 15 }}>
            {data.preferenceNote || 'No preference note provided.'}
          </Typography>
          {!pending && (
            <>
              <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1 }}>
                Response
                {data.respondedBy
                  ? ` · ${data.respondedBy.fullName} · ${labelFor(data.respondedBy.role)}`
                  : ''}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontSize: 15 }}>
                {data.responseNote || 'No response note available.'}
              </Typography>
            </>
          )}
        </Box>
      </Panel>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: pending ? 'minmax(0, 1fr) minmax(0, 1fr)' : '1fr' },
          gridTemplateRows: { md: 'minmax(0, 1fr)' },
        }}
      >
        {/* REQ-47: every other group of this course component, checked by the server */}
        <InkPanel
          aria-label="Checked for you"
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
            <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
              Checked for you
            </Typography>
            {compared && !compared.reason && (
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                {feasible.length} of {alternatives.length} groups fit
              </Typography>
            )}
          </Box>
          {comparison.loading && !compared ? (
            <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.72)', py: 1 }}>
              Comparing groups…
            </Typography>
          ) : comparison.error ? (
            <Box sx={{ py: 1 }}>
              <Typography role="alert" sx={{ fontSize: 14 }}>
                {comparison.error.message ?? 'We couldn’t compare the groups.'}
              </Typography>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={comparison.reload}
                sx={{ mt: 1 }}
              >
                Try again
              </Button>
            </Box>
          ) : compared.reason ? (
            <Typography sx={{ fontSize: 14, color: palette.ember[500], py: 1 }}>
              {compared.reason}
            </Typography>
          ) : !alternatives.length ? (
            <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.72)', py: 1 }}>
              No other groups exist for this course component in the current term.
            </Typography>
          ) : (
            <Box
              role={pending && canApprove ? 'radiogroup' : 'list'}
              aria-label="Alternative groups"
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              {alternatives.map((slot) => {
                const picked = slot._id === replacementSlot;
                const pickable = pending && canApprove && slot.isFeasible;
                return (
                  <ButtonBase
                    key={slot._id}
                    role={pending && canApprove ? 'radio' : 'listitem'}
                    aria-checked={pending && canApprove ? picked : undefined}
                    disabled={!pickable || saving}
                    onClick={() => setReplacementSlot(picked ? '' : slot._id)}
                    sx={{
                      flex: '1 0 auto',
                      maxHeight: 96,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: 1.25,
                      px: 1,
                      py: 1,
                      textAlign: 'left',
                      font: 'inherit',
                      color: '#FFFFFF',
                      borderRadius: '12px',
                      borderTop: '1px solid rgba(255,255,255,.1)',
                      bgcolor: picked ? 'rgba(255,255,255,.12)' : 'transparent',
                      '&:hover': pickable ? { bgcolor: 'rgba(255,255,255,.08)' } : undefined,
                      '&.Mui-disabled': { color: '#FFFFFF' },
                      '&.Mui-focusVisible': {
                        outline: `2px solid ${palette.ember[500]}`,
                        outlineOffset: -2,
                      },
                    }}
                  >
                    <Box
                      aria-hidden
                      sx={{
                        width: 20,
                        height: 20,
                        flexShrink: 0,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        bgcolor: slot.isFeasible ? '#30D158' : palette.ember[500],
                        color: palette.ink[900],
                      }}
                    >
                      {slot.isFeasible ? (
                        <CheckRounded sx={{ fontSize: 14 }} />
                      ) : (
                        <PriorityHighRounded sx={{ fontSize: 14 }} />
                      )}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ fontWeight: 600, fontSize: 14 }}>
                        {slotName(slot)}
                        {picked && (
                          <Box component="span" sx={{ color: palette.ember[500], ml: 1 }}>
                            chosen
                          </Box>
                        )}
                      </Box>
                      <Box sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                        {slot.isFeasible
                          ? (slot.meetings ?? []).map(meetingLine).join(' / ') ||
                            'No timetable clashes'
                          : slot.reasons.join(' ')}
                      </Box>
                    </Box>
                    <Box
                      component="b"
                      sx={{ fontFamily: monoFamily, fontWeight: 500, fontSize: 13, flexShrink: 0 }}
                    >
                      {slot.remainingCapacity} of {slot.capacity} left
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          )}
          <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.6)', mt: 1 }}>
            Read-only comparison. No seats are reserved and no schedule changes are applied.
          </Typography>
        </InkPanel>

        {/* REQ-48: only an explicit confirmed POST applies a decision */}
        {pending && (
          <Panel
            aria-label="Your decision"
            sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
          >
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
              Your decision
            </Typography>
            {comparison.data && !canApprove && (
              <Typography sx={{ fontSize: 13, color: 'warning.dark', mt: 0.5 }}>
                Approval requires the original slot in the current unprocessed schedule, Ready for
                Student Review. You can still reject this Pending request.
              </Typography>
            )}
            {errors.replacementSlot && (
              <Typography role="alert" sx={{ fontSize: 13, color: 'error.main', mt: 0.5 }}>
                {errors.replacementSlot}
              </Typography>
            )}
            <TextField
              fullWidth
              multiline
              label="Response note (optional)"
              placeholder="The student reads this"
              value={responseNote}
              onChange={(event) => setResponseNote(event.target.value)}
              disabled={saving}
              error={Boolean(errors.responseNote)}
              helperText={errors.responseNote ?? 'Up to 2,000 characters.'}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              sx={{
                mt: 1.5,
                flex: 1,
                minHeight: 120,
                display: 'flex',
                flexDirection: 'column',
                '& .MuiInputBase-root': { flex: 1, alignItems: 'flex-start' },
                '& textarea': { height: '100% !important', overflowY: 'auto !important' },
              }}
            />
            <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
              <Button
                variant="outlined"
                color="error"
                disabled={saving}
                onClick={() => setDecision('reject')}
                sx={{ flex: 1 }}
              >
                Reject
              </Button>
              <Button
                variant="contained"
                disabled={saving || !canApprove || !selected?.isFeasible}
                onClick={() => setDecision('approve')}
                sx={{ flex: 2 }}
              >
                {selected ? `Approve and move to ${slotName(selected)}` : 'Approve'}
              </Button>
            </Box>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1, textAlign: 'center' }}>
              {canApprove && !selected
                ? 'Choose a group that passes every check to approve.'
                : 'Approving frees the current seat at once.'}
            </Typography>
          </Panel>
        )}
      </Box>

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
        onClose={() => setDecision(null)}
      />
    </Box>
  );
}
