import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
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
function SlotBox({ label, slot, seats, tone, empty = 'Slot information is unavailable.' }) {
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
        <Typography sx={{ fontSize: 14, opacity: 0.8, mt: 0.5 }}>{empty}</Typography>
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
  const feasible = alternatives.filter((slot) => slot.isFeasible);
  const selected = alternatives.find((slot) => slot._id === replacementSlot);
  // The right side of the comparison: the group the student was moved to, or the one chosen now
  const shown = data.status === REQUEST_STATUSES.APPROVED ? data.replacementSlot : selected;
  const current = compared?.currentSlot;
  const original = data.originalSlot;
  const isCurrentOriginal = current?._id === original?._id;
  const isCurrentReplacement = current && current._id === data.replacementSlot?._id;
  const targetSeats = isCurrentReplacement ? current : selected;
  const student = data.student;
  const course = data.originalSlot?.course;

  async function submit() {
    if (submitting.current || !decision) return;
    submitting.current = true;
    setSaving(true);
    setDecisionError('');
    try {
      const body = { responseNote: responseNote.trim() };
      if (decision === 'approve') body.replacementSlot = replacementSlot;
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

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        minWidth: 0,
        containerType: 'inline-size',
      }}
    >
      {/* REQ-46: the request */}
      <Panel aria-label="Request">
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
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
          <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
            <Typography
              component="h2"
              sx={{ fontWeight: 600, fontSize: 16, overflowWrap: 'anywhere' }}
            >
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
          <StatusChip status={data.status} />
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {detailsPath && (
              <Button size="small" variant="text" component={RouterLink} to={detailsPath}>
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
            label={isCurrentOriginal ? 'Current assigned slot' : 'Original assigned slot'}
            slot={original}
            seats={
              original && typeof original.assignedCount === 'number'
                ? `${original.assignedCount} of ${original.capacity} seats taken`
                : null
            }
          />
          {shown && <ArrowForwardRounded sx={{ color: 'text.secondary', flexShrink: 0 }} />}
          <SlotBox
            label={
              data.status === REQUEST_STATUSES.APPROVED
                ? 'Approved replacement slot'
                : pending
                  ? 'Move to'
                  : 'Not moved'
            }
            slot={shown}
            empty={pending ? 'Choose a replacement group below.' : 'No replacement was applied.'}
            tone={shown ? sessionTone(shown.type) : null}
            seats={
              targetSeats && typeof targetSeats.remainingCapacity === 'number'
                ? `${targetSeats.remainingCapacity} of ${targetSeats.capacity} seats left`
                : null
            }
          />
        </Box>
        {current && !isCurrentOriginal && !isCurrentReplacement && (
          <Box sx={{ mt: 1.5 }}>
            <SlotBox
              label="Current assigned slot"
              slot={current}
              seats={`${current.remainingCapacity} of ${current.capacity} seats left`}
            />
          </Box>
        )}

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
          alignItems: 'start',
          gridTemplateColumns: 'minmax(0, 1fr)',
          ...(pending && {
            '@container (min-width: 650px)': {
              gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 2fr)',
            },
          }),
        }}
      >
        {/* REQ-47: every other group of this course component, checked by the server */}
        <InkPanel
          aria-label="Alternative groups"
          aria-busy={comparison.loading}
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
        >
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.5 }}>
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
              Alternative groups
            </Typography>
            {compared && !compared.reason && (
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                {feasible.length} of {alternatives.length} groups fit
              </Typography>
            )}
          </Box>
          {comparison.loading && !compared ? (
            <Typography role="status" sx={{ fontSize: 14, color: 'rgba(255,255,255,.72)', py: 1 }}>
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
          ) : compared?.reason ? (
            <Typography sx={{ fontSize: 14, color: palette.ember[500], py: 1 }}>
              {compared.reason}
            </Typography>
          ) : !alternatives.length ? (
            <Typography sx={{ fontSize: 14, color: 'rgba(255,255,255,.72)', py: 1 }}>
              No other groups exist for this course component in the current term.
            </Typography>
          ) : (
            <RadioGroup
              aria-label="Replacement group"
              value={selected?.isFeasible ? replacementSlot : ''}
              onChange={(_event, id) => setReplacementSlot(id)}
              sx={{
                minWidth: 0,
              }}
            >
              {alternatives.map((slot) => {
                const pickable = pending && canApprove && slot.isFeasible;
                const summary = (
                  <Box
                    component="span"
                    sx={{ display: 'flex', alignItems: 'start', gap: 1, flexWrap: 'wrap' }}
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
                      <Box
                        component="span"
                        sx={{ display: 'block', fontWeight: 600, fontSize: 14 }}
                      >
                        {slotName(slot)}
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          display: 'block',
                          fontSize: 13,
                          color: 'rgba(255,255,255,.72)',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {(slot.meetings ?? []).map(meetingLine).join(' / ')}
                      </Box>
                      <Box component="span" sx={{ display: 'block', fontSize: 13 }}>
                        {slot.isFeasible ? 'No timetable clashes' : slot.reasons.join(' ')}
                      </Box>
                    </Box>
                    <Box
                      component="b"
                      sx={{ fontFamily: monoFamily, fontWeight: 500, fontSize: 13, flexShrink: 0 }}
                    >
                      {slot.remainingCapacity} of {slot.capacity} left
                    </Box>
                  </Box>
                );
                return (
                  <Box key={slot._id} sx={{ py: 1, borderTop: '1px solid rgba(255,255,255,.1)' }}>
                    {pickable ? (
                      <FormControlLabel
                        value={slot._id}
                        disabled={saving}
                        control={
                          <Radio
                            size="small"
                            sx={{
                              color: 'primary.contrastText',
                              '&.Mui-checked': { color: 'accent.300' },
                              '&.Mui-focusVisible': { outline: `2px solid ${palette.accent[500]}` },
                            }}
                          />
                        }
                        label={summary}
                        sx={{
                          m: 0,
                          width: '100%',
                          '& .MuiFormControlLabel-label': {
                            color: 'primary.contrastText',
                            flex: 1,
                            minWidth: 0,
                          },
                        }}
                      />
                    ) : (
                      summary
                    )}
                  </Box>
                );
              })}
            </RadioGroup>
          )}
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
            {comparison.data && !comparison.loading && !comparison.error && !canApprove && (
              <Typography sx={{ fontSize: 13, color: 'warning.dark', mt: 0.5 }}>
                Approval requires the original slot in the current unprocessed schedule, Ready for
                Student Review. You can still reject this Pending request.
              </Typography>
            )}
            {decisionError && (
              <Typography role="alert" sx={{ fontSize: 13, color: 'error.main', mt: 0.5 }}>
                {decisionError}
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
              minRows={3}
              label="Response note (optional)"
              placeholder="The student reads this"
              value={responseNote}
              onChange={(event) => setResponseNote(event.target.value)}
              disabled={saving}
              error={Boolean(errors.responseNote)}
              helperText={errors.responseNote ?? 'Up to 2,000 characters.'}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              sx={{ mt: 1.5 }}
            />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
              <Button
                variant="outlined"
                color="error"
                disabled={saving}
                onClick={(event) => {
                  decisionTrigger.current = event.currentTarget;
                  setDecision('reject');
                }}
                sx={{ flex: 1 }}
              >
                Reject
              </Button>
              <Button
                variant="contained"
                disabled={saving || !canApprove || !selected?.isFeasible}
                onClick={(event) => {
                  decisionTrigger.current = event.currentTarget;
                  setDecision('approve');
                }}
                sx={{
                  flex: 2,
                  '&.Mui-disabled': {
                    opacity: 1,
                    backgroundColor: 'grey.200',
                    color: 'grey.700',
                  },
                }}
              >
                {selected ? `Approve and move to ${slotName(selected)}` : 'Approve'}
              </Button>
            </Box>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 1, textAlign: 'center' }}>
              {canApprove && !selected?.isFeasible
                ? 'Choose an available group to approve.'
                : 'Approval reserves the new seat and releases the current one.'}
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
        onClose={() => {
          setDecision(null);
          requestAnimationFrame(() => decisionTrigger.current?.focus());
        }}
      />
    </Box>
  );
}
