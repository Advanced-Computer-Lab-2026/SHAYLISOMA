import { useState } from 'react';
import { useNavigate } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CloseRounded from '@mui/icons-material/CloseRounded';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import StatusChip from '../../../components/common/StatusChip';
import HistoryRail from '../../../components/common/HistoryRail';
import { InkNumber, InkPanel, Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { displayFamily, progressColor, monoFamily, palette } from '../../../theme/tokens';
import { formatDate, formatDateTime, initials } from '../../../utils/format';
import { useToast } from '../../../hooks/useToast';
import { graduationApi } from '../api';
import { termName } from '../planLabels';

const inkRule = '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.1))';
const isProject = (course) => /bachelor/i.test(course?.name ?? '');

/** One course in a term column: the name, the code in mono beside it. */
export function PlanCourse({ name, code, dark = false, repeat = false, onRemove, removeLabel }) {
  const project = isProject({ name });
  return (
    <Box
      sx={{
        flex: '1 0 auto',
        maxHeight: 96,
        minHeight: 44,
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.25,
        py: 0.75,
        borderRadius: '12px',
        fontSize: 13.5,
        bgcolor: project
          ? palette.ember[500]
          : dark
            ? 'rgba(255,255,255,.1)'
            : 'rgba(17,17,17,.045)',
        color: project ? palette.ink[900] : 'inherit',
        border: repeat ? `1.5px solid ${palette.accent[600]}` : '1.5px solid transparent',
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0, fontWeight: project ? 600 : 500, overflowWrap: 'anywhere' }}>
        {name ?? '—'}
      </Box>
      <Box
        sx={{
          fontFamily: monoFamily,
          fontSize: 12,
          opacity: 0.75,
          flexShrink: 0,
          maxWidth: 76,
          textAlign: 'right',
        }}
      >
        {code}
      </Box>
      {onRemove && (
        <IconButton
          size="small"
          aria-label={removeLabel}
          onClick={onRemove}
          sx={{ p: 0.25, ml: -0.25, color: 'inherit', opacity: 0.6, '&:hover': { opacity: 1 } }}
        >
          <CloseRounded sx={{ fontSize: 16 }} />
        </IconButton>
      )}
    </Box>
  );
}

/** A term column: title, a chip, a sub line, then its courses sharing the height, then a footer. */
export function TermColumn({ title, chip, sub, dark = false, children, footer }) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={{
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 0.75,
        p: 1.5,
        borderRadius: '18px',
        bgcolor: dark
          ? 'var(--advisa-ink-card-bg, ' + palette.ink[900] + ')'
          : 'rgba(255,255,255,.7)',
        color: dark ? 'var(--advisa-ink-card-fg, #FFFFFF)' : 'text.primary',
        border: dark ? 'none' : '1px solid rgba(17,17,17,.06)',
      }}
    >
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
          <Typography component="h3" sx={{ fontWeight: 600, fontSize: 15 }}>
            {title}
          </Typography>
          {chip}
        </Box>
        {sub && (
          <Typography
            sx={{
              fontSize: 12.5,
              color: dark ? 'var(--advisa-ink-card-muted, rgba(255,255,255,.7))' : 'text.secondary',
            }}
          >
            {sub}
          </Typography>
        )}
      </Box>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 0.75,
        }}
      >
        {children}
      </Box>
      {footer}
    </Box>
  );
}

const hoursOf = (items, courseDetails) =>
  items.reduce(
    (sum, item) => sum + (courseDetails.find((c) => c._id === item.course)?.creditHours ?? 0),
    0,
  );

// The plan's terms side by side; the last term with courses is the graduation term (ink)
function PlanTerms({ snapshot, plan }) {
  const termIds = snapshot.terms.length
    ? snapshot.terms
    : [...new Set(snapshot.items.map((item) => item.term))];
  const lastUsed = [...termIds].reverse().find((id) => snapshot.items.some((i) => i.term === id));
  if (!snapshot.items.length)
    return (
      <Typography sx={{ fontSize: 14, color: 'text.secondary', py: 1 }}>
        No courses assigned in this snapshot.
      </Typography>
    );
  return (
    <Box
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: {
          xs: '1fr',
          md: `repeat(${Math.max(1, termIds.length)}, minmax(0, 1fr))`,
        },
        gridTemplateRows: { md: 'minmax(0, 1fr)' },
      }}
    >
      {termIds.map((id) => {
        const term = plan.termDetails.find((t) => t._id === id);
        const items = snapshot.items.filter((item) => item.term === id);
        const last = id === lastUsed;
        return (
          <TermColumn
            key={id}
            dark={last}
            title={term ? termName(term) : id}
            sub={`${items.length} course${items.length === 1 ? '' : 's'} · ${hoursOf(items, plan.courseDetails)} hrs${last ? ' · graduation' : ''}`}
          >
            {items.length ? (
              items.map((item) => {
                const course = plan.courseDetails.find((c) => c._id === item.course);
                return (
                  <PlanCourse
                    key={item.course}
                    dark={last}
                    name={course?.name}
                    code={course?.code ?? item.course}
                  />
                );
              })
            ) : (
              <Typography sx={{ fontSize: 13, opacity: 0.7 }}>No courses this term.</Typography>
            )}
          </TermColumn>
        );
      })}
    </Box>
  );
}

function InkLine({ label, children }) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 2,
        py: 0.875,
        fontSize: 14,
        borderTop: inkRule,
      }}
    >
      <Box component="span" sx={{ color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.72))' }}>
        {label}
      </Box>
      <Box component="b" sx={{ fontWeight: 600, textAlign: 'right', minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
}

/** "Earlier versions" in a header: opens the submission and decision history (REQ-113). */
export function EarlierVersionsButton({ plan, size }) {
  const [open, setOpen] = useState(false);
  if (!plan.reviews?.length) return null;
  return (
    <>
      <Button variant="outlined" size={size} onClick={() => setOpen(true)}>
        Earlier versions {plan.reviews.length}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>Submission and decision history</DialogTitle>
        <DialogContent>
          <PlanHistory plan={plan} bare />
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

// REQ-110
// REQ-113: review never mounts the Advisor's editor or calls its options endpoint.
// The plan's terms side by side on top; below, the black summary and the Coordinator's decision
// (or the latest response). `onDecided` replaces the default after-decision navigation (used by
// the list page, which shows the plan beside the list). `action` sits in the plan's header.
export default function PlanReview({ plan, isCoordinator, reload, onDecided, action, className }) {
  const [decision, setDecision] = useState(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const deciding = isCoordinator && plan.status === 'SUBMITTED';

  async function decide() {
    setBusy(true);
    setError(null);
    try {
      await graduationApi.decidePlan(plan._id, {
        version: plan.version,
        decision,
        responseNote: note.trim(),
      });
      toast.success(
        decision === 'APPROVED' ? 'Graduation plan accepted' : 'Plan returned as a private draft',
      );
      const decided = decision;
      setDecision(null);
      if (onDecided) onDecided(decided);
      else if (decided === 'REJECTED') navigate('/graduation-plans');
      else reload();
    } catch (e) {
      setError(e);
      setDecision(null);
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }
  function open(value) {
    if (!note.trim() || note.trim().length > 3000) {
      setError({ fieldErrors: { responseNote: 'Enter a response note of 1–3,000 characters.' } });
      return;
    }
    setError(null);
    setDecision(value);
  }

  const student = plan.studentDetails;
  const termIds = plan.terms.length ? plan.terms : [...new Set(plan.items.map((i) => i.term))];
  const lastUsed = [...termIds].reverse().find((id) => plan.items.some((i) => i.term === id));
  const graduationTerm = plan.termDetails.find((t) => t._id === lastUsed);
  const exit = plan.exitExamDetails.find((e) => e._id === plan.exitExamRequest);
  const latest = plan.reviews?.at(-1);

  return (
    <Box
      className={className}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}
    >
      <Panel
        aria-label="Planned courses"
        sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
          <Box
            aria-hidden
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              background: progressColor,
              color: '#FFFFFF',
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: 15,
            }}
          >
            {initials(student?.fullName ?? '')}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography component="h2" sx={{ fontWeight: 600, fontSize: 16 }}>
              {student?.fullName ?? 'Student unavailable'} · version {plan.version}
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
                plan.advisorDetails
                  ? `Advisor ${plan.advisorDetails.fullName} · ${plan.advisorDetails.email}`
                  : null,
                plan.submittedAt ? `submitted ${formatDateTime(plan.submittedAt)}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
          </Box>
          <StatusChip status={plan.status} size="small" />
          {action}
        </Box>
        <PlanTerms snapshot={plan} plan={plan} />
      </Panel>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
        }}
      >
        <InkPanel aria-label="Plan summary">
          <InkNumber
            label="Graduates after"
            value={
              <Box component="span" sx={{ fontSize: 26 }}>
                {graduationTerm ? termName(graduationTerm) : '—'}
              </Box>
            }
          />
          <Box sx={{ mt: 1 }}>
            <InkLine label="Planned">
              {plan.items.length} course{plan.items.length === 1 ? '' : 's'} ·{' '}
              {hoursOf(plan.items, plan.courseDetails)} hours
            </InkLine>
            <InkLine label="Terms">{termIds.length}</InkLine>
            <InkLine label="Exit exam">
              {exit
                ? `${exit.course?.code} · ${labelFor(exit.status)}${exit.responseNote ? ` · ${exit.responseNote}` : ''}`
                : 'None'}
            </InkLine>
          </Box>
          {plan.status === 'ACCEPTED' && (
            <Typography
              sx={{ fontSize: 13, color: 'var(--advisa-ink-card-success, #30D158)', mt: 1 }}
            >
              The Coordinator confirmed that the student can complete the remaining graduation
              requirements within one year.
            </Typography>
          )}
        </InkPanel>

        {deciding ? (
          <Panel aria-label="Your decision" sx={{ display: 'flex', flexDirection: 'column' }}>
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
              Your decision
            </Typography>
            <TextField
              multiline
              minRows={2}
              maxRows={4}
              required
              label="Response note"
              placeholder="The Advisor sees this"
              value={note}
              disabled={busy}
              onChange={(e) => setNote(e.target.value)}
              error={!!error?.fieldErrors?.responseNote}
              helperText={error?.fieldErrors?.responseNote ?? 'Needed to accept or return it.'}
              sx={{ mt: 1.5 }}
            />
            {error?.message && (
              <Alert severity="error" sx={{ mt: 1 }}>
                {error.message}
                {error.errors?.map((e, i) => (
                  <div key={i}>{e.message}</div>
                ))}
                <Button size="small" disabled={busy} onClick={reload}>
                  Reload plan
                </Button>
              </Alert>
            )}
            <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
              <Button
                variant="outlined"
                color="error"
                disabled={busy}
                onClick={() => open('REJECTED')}
                sx={{ flex: 1 }}
              >
                Return to advisor
              </Button>
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => open('APPROVED')}
                sx={{ flex: 1 }}
              >
                Accept plan
              </Button>
            </Box>
          </Panel>
        ) : (
          <Panel aria-label="Latest decision">
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
              {latest ? 'Latest decision' : 'Review'}
            </Typography>
            {latest ? (
              <>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
                  <StatusChip status={latest.decision ?? 'SUBMITTED'} size="small" />
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                    Version {latest.submissionVersion} ·{' '}
                    {formatDate(latest.decidedAt ?? latest.submittedAt)}
                  </Typography>
                </Box>
                <Typography
                  sx={{
                    mt: 1,
                    fontSize: 14,
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    maxHeight: 120,
                    overflowY: 'auto',
                  }}
                >
                  {latest.responseNote || 'No response note.'}
                </Typography>
              </>
            ) : (
              <Typography sx={{ mt: 1, fontSize: 14, color: 'text.secondary' }}>
                {plan.status === 'SUBMITTED'
                  ? 'Waiting for the Coordinator’s review.'
                  : 'No decisions yet.'}
              </Typography>
            )}
          </Panel>
        )}
      </Box>

      <ConfirmDialog
        open={!!decision}
        title={decision === 'APPROVED' ? 'Accept graduation plan?' : 'Return plan for correction?'}
        message={
          decision === 'APPROVED'
            ? 'By accepting, you confirm that the student can complete the remaining graduation requirements within one year. Academic checks will run again before acceptance.'
            : 'Rejection returns this plan to its creating Advisor as a private editable draft. The submitted snapshot and your response remain in its history.'
        }
        confirmLabel={decision === 'APPROVED' ? 'Accept plan' : 'Reject plan'}
        destructive={decision === 'REJECTED'}
        loading={busy}
        onConfirm={decide}
        onClose={() => setDecision(null)}
      />
    </Box>
  );
}

// REQ-113: earlier decisions and their submitted content survive draft edits and resubmission.
// `bare` drops the card (inside the Earlier versions dialog).
export function PlanHistory({ plan, bare = false }) {
  if (!plan.reviews.length) return null;
  const content = (
    <>
      <HistoryRail
        items={[...plan.reviews].reverse().map((review) => ({
          title: `Submission version ${review.submissionVersion} · ${labelFor(review.decision ?? 'SUBMITTED')}`,
          meta: `${formatDateTime(review.submittedAt)}${review.decidedAt ? ` · Decided ${formatDateTime(review.decidedAt)}` : ''}`,
          detail: review.responseNote,
          tone:
            review.decision === 'APPROVED'
              ? 'success'
              : review.decision === 'REJECTED'
                ? 'error'
                : 'warning',
        }))}
      />
      {[...plan.reviews].reverse().map((review) => (
        <Box key={review.submissionVersion} sx={{ mt: 2 }}>
          <Typography sx={{ fontWeight: 600, mb: 1 }}>
            Submission version {review.submissionVersion} · {formatDateTime(review.submittedAt)}
          </Typography>
          <PlanTerms snapshot={review} plan={plan} />
          {(() => {
            const exit = plan.exitExamDetails.find((e) => e._id === review.exitExamRequest);
            return exit ? (
              <Typography sx={{ fontSize: 14, mt: 1 }}>
                Exit exam: {exit.course?.code} · {labelFor(exit.status)} · {exit.responseNote}
              </Typography>
            ) : null;
          })()}
        </Box>
      ))}
    </>
  );
  if (bare) return content;
  return (
    <Panel>
      <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600, mb: 1.5 }}>
        Submission and decision history
      </Typography>
      {content}
    </Panel>
  );
}
