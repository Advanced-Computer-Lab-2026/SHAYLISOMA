import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import StatusChip from '../../../components/common/StatusChip';
import {
  Facts,
  InkNumber,
  InkPanel,
  InkRow,
  Panel,
  PanelTitle,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { displayFamily, gradient, monoFamily } from '../../../theme/tokens';
import { formatDate, formatDateTime, formatMoney, initials } from '../../../utils/format';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { canRecordDecision, decisionNoteError } from '../../extraHoursReview/coordinatorDecision';

const termName = (term) =>
  term ? `${labelFor(term.season)} ${term.academicYear ?? ''}`.trim() : '—';
const mono = { fontFamily: monoFamily, fontSize: 13 };

/**
 * REQ-84, REQ-87: who asked, for which courses and what it costs (docs/approved-designs/ExtraHoursReview).
 */
export function RequestSummary({ request }) {
  const eligibility = request.eligibility ?? {};
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Box
          aria-hidden
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            flexShrink: 0,
            background: gradient.progress,
            color: '#FFFFFF',
            display: 'grid',
            placeItems: 'center',
            fontFamily: displayFamily,
            fontWeight: 700,
            fontSize: 14,
          }}
        >
          {initials(request.student?.fullName ?? '')}
        </Box>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Typography sx={{ fontSize: 17, fontWeight: 600 }}>
            {request.student?.fullName ?? 'Student'} · {request.requestedHours} extra{' '}
            {request.requestedHours === 1 ? 'hour' : 'hours'}
          </Typography>
          <Typography sx={{ ...mono, color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {request.student?.studentProfile?.studentId ?? '—'} · {termName(request.term)} · asked
            by {request.advisor?.fullName ?? '—'} on {formatDateTime(request.createdAt)}
          </Typography>
        </Box>
        {eligibility.isOnProbation && <StatusChip status="PROBATION" size="small" />}
        <StatusChip status={request.decision} size="small" />
        {request.student?._id && (
          <Button
            size="small"
            variant="outlined"
            component={RouterLink}
            to={`/student-transcript/${request.student._id}`}
          >
            View transcript
          </Button>
        )}
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
          <thead>
            <tr>
              {['Course', 'Kind', 'Credit hours', 'Extra hours', 'Price per hour', 'Cost'].map(
                (header, index) => (
                  <Box
                    component="th"
                    key={header}
                    scope="col"
                    sx={{
                      textAlign: index >= 2 ? 'right' : 'left',
                      fontSize: 13,
                      fontWeight: 600,
                      color: 'text.secondary',
                      py: 1,
                      px: 1,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {header}
                  </Box>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {(request.courses ?? []).map((course) => (
              <Box component="tr" key={course.course} sx={{ borderTop: rowRule }}>
                <Box component="td" sx={{ py: 1.25, px: 1 }}>
                  <b>{course.name}</b>{' '}
                  <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
                    {course.code}
                  </Box>
                </Box>
                <Box component="td" sx={{ px: 1 }}>
                  <StatusChip
                    size="small"
                    status={course.isRepeated ? 'REJECTED' : 'DRAFT'}
                    label={course.isRepeated ? 'Repeated' : 'New course'}
                  />
                </Box>
                <Box component="td" sx={{ px: 1, textAlign: 'right' }}>
                  {course.creditHours}
                </Box>
                <Box component="td" sx={{ px: 1, textAlign: 'right' }}>
                  {course.requestedHours}
                </Box>
                <Box component="td" sx={{ px: 1, textAlign: 'right', ...mono }}>
                  {formatMoney(course.pricePerHour)}
                </Box>
                <Box component="td" sx={{ px: 1, textAlign: 'right', ...mono }}>
                  {formatMoney(course.subtotal)}
                </Box>
              </Box>
            ))}
            <Box component="tr" sx={{ borderTop: rowRule }}>
              <Box component="td" colSpan={5} sx={{ py: 1.25, px: 1, fontWeight: 600 }}>
                Total cost
              </Box>
              <Box component="td" sx={{ px: 1, textAlign: 'right', ...mono, fontWeight: 600 }}>
                {formatMoney(request.totalCost)}
              </Box>
            </Box>
          </tbody>
        </Box>
      </Box>
    </Panel>
  );
}

/** REQ-84: the eligibility recorded at submission, as "what approving means". */
export function ApproveImpactCard({ request, sx }) {
  const e = request.eligibility ?? {};
  const under = e.proposedHours <= e.maximumTotalHours;
  const decided = request.decision !== 'PENDING';
  return (
    <InkPanel sx={{ display: 'flex', flexDirection: 'column', ...sx }}>
      <InkNumber
        label={decided ? 'Proposed with this request' : 'If you approve'}
        value={e.proposedHours ?? '—'}
        suffix={`hours, up from ${e.standardAllowance ?? '—'}`}
      />
      <Box
        sx={{
          mt: 1.5,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          '& > div': { flex: '1 1 auto', alignItems: 'center' },
        }}
      >
        <InkRow
          label={`Under the ${e.maximumTotalHours ?? '—'}-hour maximum`}
          value={under ? 'Yes' : 'No'}
          tone={under ? 'green' : 'red'}
        />
        <InkRow label="Saved draft hours" value={e.scheduledHours ?? '—'} />
        <InkRow
          label="On probation"
          value={e.isOnProbation ? 'Yes' : 'No'}
          tone={e.isOnProbation ? 'gold' : undefined}
        />
        <InkRow
          label="Graduating within one year"
          value={`${request.isGraduatingWithinOneYear ? 'Yes' : 'No'} (Advisor declaration)`}
        />
        <InkRow
          label="The student pays"
          value={
            <Box component="span" sx={{ fontFamily: monoFamily }}>
              {formatMoney(request.totalCost)}
            </Box>
          }
          tone="gold"
        />
        <InkRow label="Checked at" value={formatDateTime(e.checkedAt)} />
      </Box>
      <Typography sx={{ mt: 1, fontSize: 12, color: 'rgba(255,255,255,.6)' }}>
        The graduation declaration is the Advisor's and is not independently verified.
      </Typography>
    </InkPanel>
  );
}

/**
 * REQ-87: the Coordinator's decision, inline. Same endpoint, validation and messages as
 * ExtraHoursDecisionAction; a decided request shows its recorded outcome instead.
 */
export function DecisionPanel({ request, onDecided, sx }) {
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const toast = useToast();
  const [scope, shake] = useShake();

  if (!canRecordDecision(request)) {
    // A recorded outcome is a few facts: it keeps its own height (never stretched blank)
    return (
      <Panel>
        <PanelTitle color="ink">Decision</PanelTitle>
        <Facts
          columns={3}
          items={[
            {
              label: 'Coordinator decision',
              value: <StatusChip status={request.decision} size="small" />,
            },
            {
              label: 'Settlement status',
              value: <StatusChip status={request.settlementStatus} size="small" />,
            },
            {
              label: 'Settlement option',
              value: request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
            },
            { label: 'Coordinator', value: request.coordinator?.fullName },
            {
              label: 'Decision date',
              value: request.decidedAt ? formatDate(request.decidedAt) : '—',
            },
            { label: 'Response note', value: request.responseNote || '—', span: 3 },
          ]}
        />
      </Panel>
    );
  }

  function ask(decision) {
    const noteError = decisionNoteError(note);
    if (noteError) {
      setErrors({ responseNote: noteError });
      shake();
      return;
    }
    setErrors({});
    setConfirming(decision);
  }

  async function submit() {
    setSaving(true);
    try {
      const result = await extraHoursReviewApi.decide(request._id, {
        decision: confirming,
        responseNote: note.trim(),
      });
      toast.success(result.message);
      setConfirming(null);
      setNote('');
      onDecided();
    } catch (error) {
      setErrors({ ...error.fieldErrors, form: error.message });
      toast.error(error);
      setConfirming(null);
      shake();
    } finally {
      setSaving(false);
    }
  }

  const hours = `${request.requestedHours} ${request.requestedHours === 1 ? 'hour' : 'hours'}`;
  return (
    <Panel ref={scope} sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, ...sx }}>
      <PanelTitle color="ink" sx={{ mb: 0 }}>
        Your decision
      </PanelTitle>
      {errors.form && <Alert severity="error">{errors.form}</Alert>}
      <TextField
        label="Response note (required)"
        placeholder="Shown to the advisor and the student"
        multiline
        minRows={3}
        value={note}
        disabled={saving}
        error={Boolean(errors.responseNote)}
        helperText={errors.responseNote || 'Up to 2,000 characters'}
        onChange={(event) => setNote(event.target.value)}
        sx={{
          flex: 1,
          minHeight: 0,
          '& .MuiInputBase-root': { height: '100%', alignItems: 'flex-start' },
          '& textarea': { height: '100% !important', overflowY: 'auto !important' },
        }}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 1 }}>
        <Button variant="outlined" color="error" disabled={saving} onClick={() => ask('REJECTED')}>
          Reject
        </Button>
        <Button variant="contained" disabled={saving} onClick={() => ask('APPROVED')}>
          Approve {hours}
        </Button>
      </Box>
      <Typography sx={{ fontSize: 13, color: 'text.secondary', textAlign: 'center' }}>
        Approval rechecks eligibility and itemized cost. The student then chooses to pay now or with
        the next installment; approval does not activate hours or add courses.
      </Typography>
      <ConfirmDialog
        open={Boolean(confirming)}
        title={confirming === 'APPROVED' ? `Approve ${hours}?` : 'Reject this request?'}
        message={note.trim()}
        confirmLabel="Confirm decision"
        destructive={confirming === 'REJECTED'}
        loading={saving}
        onConfirm={submit}
        onClose={() => setConfirming(null)}
      />
    </Panel>
  );
}
