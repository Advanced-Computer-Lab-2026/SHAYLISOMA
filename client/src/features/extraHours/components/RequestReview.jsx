import { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableFooter from '@mui/material/TableFooter';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Facts, NameCode, PanelTitle } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime, formatHours, formatMoney } from '../../../utils/format';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { canRecordDecision, decisionNoteError } from '../../extraHoursReview/coordinatorDecision';

function StudentFacts({ request }) {
  const student = request.student;
  return (
    <Box component="section">
      <PanelTitle
        color="ink"
        sx={{ flexWrap: 'wrap' }}
        action={
          student?._id && (
            <Button
              size="small"
              variant="outlined"
              component={RouterLink}
              to={`/student-transcript/${student._id}`}
            >
              View transcript
            </Button>
          )
        }
      >
        Student information
      </PanelTitle>
      <Facts
        items={[
          {
            label: 'Student',
            value: <NameCode name={student?.fullName} code={student?.studentProfile?.studentId} />,
          },
          { label: 'Requested extra hours', value: formatHours(request.requestedHours) },
          { label: 'Requesting Advisor', value: request.advisor?.fullName },
          { label: 'Submitted', value: formatDateTime(request.createdAt) },
          {
            label: 'Academic term',
            value: request.term
              ? `${labelFor(request.term.season)} ${request.term.academicYear ?? ''}`.trim()
              : '—',
          },
        ]}
      />
    </Box>
  );
}

function EligibilityChecks({ request }) {
  const eligibility = request.eligibility ?? {};
  const { standardAllowance, proposedHours, maximumTotalHours, scheduledHours, checkedAt } =
    eligibility;
  const requestedHours = request.requestedHours;
  const hasAllowance = Number.isFinite(standardAllowance) && Number.isFinite(requestedHours);
  return (
    <Box component="section">
      <PanelTitle color="ink">Eligibility checks at submission</PanelTitle>
      <Facts
        items={[
          { label: 'Standard allowance', value: formatHours(standardAllowance) },
          {
            label: 'Requested extra hours',
            value: Number.isFinite(requestedHours) ? `+${formatHours(requestedHours)}` : '—',
          },
          {
            label: 'Proposed allowance',
            value: formatHours(hasAllowance ? standardAllowance + requestedHours : null),
          },
          { label: 'Currently scheduled in saved draft', value: formatHours(scheduledHours) },
          { label: 'Proposed course load', value: formatHours(proposedHours) },
          { label: 'Maximum permitted allowance', value: formatHours(maximumTotalHours) },
          {
            label: 'Probation',
            value:
              typeof eligibility.isOnProbation === 'boolean'
                ? eligibility.isOnProbation
                  ? 'On probation'
                  : 'Not on probation'
                : '—',
          },
          {
            label: 'One-year graduation status recorded at submission',
            value:
              typeof request.isGraduatingWithinOneYear === 'boolean'
                ? request.isGraduatingWithinOneYear
                  ? 'Yes'
                  : 'No'
                : '—',
          },
          { label: 'Eligibility checked', value: formatDateTime(checkedAt) },
        ]}
      />
    </Box>
  );
}

function CourseCosts({ request }) {
  return (
    <Box component="section">
      <PanelTitle color="ink">Requested courses and itemized cost</PanelTitle>
      <Box role="region" aria-label="Itemized course costs" tabIndex={0} sx={{ overflowX: 'auto' }}>
        <Table size="small" aria-label="Requested courses" sx={{ minWidth: 570 }}>
          <TableHead>
            <TableRow>
              <TableCell>Course</TableCell>
              <TableCell>Classification</TableCell>
              <TableCell align="right">Credits</TableCell>
              <TableCell align="right">Extra hours</TableCell>
              <TableCell align="right">Price per hour</TableCell>
              <TableCell align="right">Subtotal</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(request.courses ?? []).map((course) => (
              <TableRow key={course.course}>
                <TableCell component="th" scope="row">
                  <NameCode name={course.name} code={course.code} />
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={course.isRepeated ? 'Repeated' : 'New course'}
                  />
                </TableCell>
                <TableCell align="right">{course.creditHours}</TableCell>
                <TableCell align="right">{course.requestedHours}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(course.pricePerHour)}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(course.subtotal)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={5} sx={{ fontWeight: 600, color: 'text.primary' }}>
                Total cost
              </TableCell>
              <TableCell
                align="right"
                sx={{ fontWeight: 600, color: 'text.primary', whiteSpace: 'nowrap' }}
              >
                {formatMoney(request.totalCost)}
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Box>
    </Box>
  );
}

function DecisionFacts({ request }) {
  return (
    <Box component="section">
      <PanelTitle color="ink">Decision and settlement</PanelTitle>
      <Facts
        sx={{ '& > :last-child': { gridColumn: '1 / -1', whiteSpace: 'pre-wrap' } }}
        items={[
          {
            label: 'Coordinator decision',
            value:
              request.decision === 'WITHDRAWN' ? (
                'No decision'
              ) : (
                <StatusChip status={request.decision} size="small" />
              ),
          },
          request.decision === 'WITHDRAWN' && {
            label: 'Request status',
            value: <StatusChip status="CANCELLED" size="small" />,
          },
          {
            label: 'Settlement option',
            value: request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
          },
          {
            label: 'Settlement status',
            value: <StatusChip status={request.settlementStatus} size="small" />,
          },
          { label: 'Coordinator', value: request.coordinator?.fullName },
          { label: 'Decision date', value: formatDateTime(request.decidedAt) },
          { label: 'Response note', value: request.responseNote || '—' },
        ]}
      />
    </Box>
  );
}

// REQ-84, REQ-87: review the saved snapshot, then ask for explicit confirmation.
export default function RequestReview({ requestId, onClose, onDecided }) {
  const details = useFetch(() => extraHoursReviewApi.get(requestId), [requestId]);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const inFlight = useRef(false);
  const toast = useToast();
  const request = details.data;
  const actionable = !details.loading && !details.error && canRecordDecision(request);
  const noteError = decisionNoteError(note);
  const fieldError = submitError?.fieldErrors?.responseNote;
  const decisionDisabled = Boolean(noteError || fieldError || saving);
  const isApproval = confirming === 'APPROVED';

  async function submit() {
    if (!confirming || !actionable || decisionDisabled || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setSubmitError(null);
    try {
      const result = await extraHoursReviewApi.decide(requestId, {
        decision: confirming,
        responseNote: note.trim(),
      });
      toast.success(result.message);
      onDecided();
    } catch (error) {
      setSubmitError(error);
      setConfirming(null);
      toast.error(error);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={saving ? undefined : onClose}
        fullWidth
        maxWidth="md"
        aria-labelledby="extra-hours-review-title"
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1, sm: 4 },
              width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
              maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
            },
          },
        }}
      >
        <DialogTitle id="extra-hours-review-title">
          {actionable ? 'Review extra-hours request' : 'Extra-hours request details'}
        </DialogTitle>
        <DialogContent dividers>
          {details.error ? (
            <ErrorState error={details.error} onRetry={details.reload} />
          ) : details.loading || !request ? (
            <LoadingState variant="details" rows={4} />
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
              <StudentFacts request={request} />
              <Divider />
              <EligibilityChecks request={request} />
              <Divider />
              <CourseCosts request={request} />
              <Divider />
              <DecisionFacts request={request} />
              {actionable && (
                <>
                  <Divider />
                  {submitError && <Alert severity="error">{submitError.message}</Alert>}
                  <TextField
                    label="Response note (required)"
                    placeholder="Shown to the Advisor and the student"
                    multiline
                    minRows={2}
                    maxRows={5}
                    fullWidth
                    required
                    value={note}
                    disabled={saving}
                    error={Boolean((note && noteError) || fieldError)}
                    helperText={fieldError || (note && noteError) || 'Up to 2,000 characters'}
                    onChange={(event) => {
                      setNote(event.target.value);
                      setSubmitError(null);
                    }}
                  />
                </>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', rowGap: 0.75 }}>
          {actionable && (
            <>
              <Button
                type="button"
                variant="contained"
                disabled={decisionDisabled}
                onClick={() => setConfirming('APPROVED')}
              >
                Approve request
              </Button>
              <Button
                type="button"
                variant="outlined"
                color="error"
                disabled={decisionDisabled}
                onClick={() => setConfirming('REJECTED')}
              >
                Reject request
              </Button>
            </>
          )}
          <Button type="button" variant="outlined" onClick={onClose} disabled={saving}>
            {actionable ? 'Cancel' : 'Close'}
          </Button>
        </DialogActions>
      </Dialog>
      {confirming && (
        <ConfirmDialog
          open
          title={isApproval ? 'Approve extra-hours request?' : 'Reject extra-hours request?'}
          message={
            isApproval
              ? 'Approval makes the request available for settlement. Extra hours and courses become usable only after settlement.'
              : 'The Advisor and student will see the rejection and your response note.'
          }
          confirmLabel={isApproval ? 'Confirm approval' : 'Confirm rejection'}
          cancelLabel="Keep reviewing"
          destructive={!isApproval}
          loading={saving}
          onClose={() => setConfirming(null)}
          onConfirm={submit}
        />
      )}
    </>
  );
}
