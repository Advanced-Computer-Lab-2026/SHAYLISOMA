import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { curriculumCodes } from '../../../../../server/src/services/graduationAcademic.service.js';
import {
  creditHourAllowance,
  PROBATION_GPA_THRESHOLD,
} from '../../../../../server/src/constants/rules.js';
import { labelFor } from '../../../constants/labels';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { transcriptApi } from '../../transcript/api';
import { graduationApi } from '../api';
import { termName } from '../planLabels';
import { EarlierVersionsButton } from './PlanReview';

const secondary = { color: 'text.secondary' };
const wrapped = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };
const ELECTIVE_SLOTS = 4; // REQ-103: four distinct four-credit elective courses.
const UNKNOWN = 'Not verified';

function Title({ id, children }) {
  return (
    <Typography component="h2" variant="h5" id={id} sx={{ mb: 1 }}>
      {children}
    </Typography>
  );
}

function academicEvidence(plan, transcript, terms, exception) {
  const profile = transcript?.student?.studentProfile;
  const results = transcript?.results;
  const courseList = new Map(
    [...(transcript?.remainingCourses ?? []), ...(results ?? []).map((result) => result.course)]
      .filter(Boolean)
      .map((course) => [course._id, course]),
  );
  const byCode = new Map([...courseList.values()].map((course) => [course.code, course]));
  const assigned = new Map(plan.items.map((item) => [item.course, item.term]));
  const passed = new Set(
    (results ?? [])
      .filter((result) => result.status === 'PASSED')
      .map((result) => result.course?._id),
  );
  const covered = (id) => passed.has(id) || assigned.has(id) || id === exception?.course?._id;
  const major = profile?.major;
  const required = ['CS', 'DMET'].includes(major) ? curriculumCodes(major) : [];
  const recordsComplete =
    Array.isArray(results) && results.every((result) => result.course?._id && result.status);
  const requiredVerified =
    recordsComplete && required.length > 0 && required.every((code) => byCode.has(code));
  const electiveVerified =
    recordsComplete &&
    required.length > 0 &&
    plan.items.every((item) => courseList.has(item.course)) &&
    (!exception || courseList.has(exception.course?._id));
  const electives = [...courseList.values()].filter(
    (course) =>
      course.type === 'ELECTIVE' &&
      course.creditHours === 4 &&
      !required.includes(course.code) &&
      course.majors?.includes(major) &&
      covered(course._id),
  ).length;
  const issues = [];
  const termById = new Map(terms.map((term) => [term._id, term]));
  let prerequisitesVerified = recordsComplete;
  for (const item of plan.items) {
    const course = courseList.get(item.course);
    const term = termById.get(item.term);
    if (!Array.isArray(course?.prerequisites) || !Number.isFinite(Date.parse(term?.startDate))) {
      prerequisitesVerified = false;
      continue;
    }
    for (const code of course.prerequisites) {
      const prerequisite = byCode.get(code);
      const priorTerm = termById.get(assigned.get(prerequisite?._id));
      if (prerequisite?.majors?.includes(major) && passed.has(prerequisite._id)) continue;
      if (priorTerm && !Number.isFinite(Date.parse(priorTerm.endDate))) {
        prerequisitesVerified = false;
        continue;
      }
      if (
        recordsComplete &&
        (!priorTerm || Date.parse(priorTerm.endDate) >= Date.parse(term.startDate))
      ) {
        issues.push(course.code + ': ' + code + ' must be passed or planned in an earlier term.');
      }
    }
  }
  const allowance = profile
    ? creditHourAllowance(
        profile.currentSemester,
        profile.gpa >= PROBATION_GPA_THRESHOLD || profile.academicStanding === 'PROBATION',
      )
    : null;
  const details = new Map(plan.courseDetails.map((course) => [course._id, course]));
  const creditsVerified = plan.items.every((item) =>
    Number.isFinite(details.get(item.course)?.creditHours),
  );
  if (allowance !== null && creditsVerified) {
    for (const term of terms) {
      const total = plan.items
        .filter((item) => item.term === term._id)
        .reduce((sum, item) => sum + details.get(item.course).creditHours, 0);
      if (total > allowance)
        issues.push(
          termName(term) +
            ': ' +
            total +
            ' credits exceed the standard allowance of ' +
            allowance +
            '.',
        );
    }
  }
  return {
    requiredCoverage: requiredVerified
      ? required.filter((code) => covered(byCode.get(code)._id)).length +
        ' of ' +
        required.length +
        ' courses'
      : UNKNOWN,
    electiveCoverage: electiveVerified
      ? Math.min(electives, ELECTIVE_SLOTS) + ' of ' + ELECTIVE_SLOTS + ' slots'
      : UNKNOWN,
    credits: creditsVerified
      ? plan.items.reduce((sum, item) => sum + details.get(item.course).creditHours, 0)
      : UNKNOWN,
    allowance,
    issues,
    prerequisitesVerified,
    creditsVerified,
  };
}

// REQ-110/113: coordinator-only view of the submitted snapshot and review history.
export default function CoordinatorPlanReview({ plan, reload, backTo, TermSummary }) {
  const student = plan.studentDetails;
  const studentId = student?._id ?? plan.student;
  const history = useFetch(
    () => (studentId ? transcriptApi.getById(studentId) : { data: null }),
    [studentId],
  );
  const terms = plan.termDetails.filter((term) => plan.terms.includes(term._id));
  const courses = new Map(plan.courseDetails.map((course) => [course._id, course]));
  const last = terms
    .filter((term) => plan.items.some((item) => item.term === term._id))
    .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate))[0];
  const exit = plan.exitExamDetails?.find((entry) => entry._id === plan.exitExamRequest);
  const evidence = academicEvidence(
    plan,
    history.error || history.loading ? null : history.data,
    terms,
    exit?.status === 'APPROVED' ? exit : null,
  );
  const latest = plan.reviews?.at(-1);

  return (
    <PageLayout
      title="Graduation plan review"
      breadcrumbs={[{ label: 'Graduation plans', to: backTo }, { label: 'Review' }]}
      showSearch={false}
      actions={<EarlierVersionsButton plan={plan} />}
    >
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Panel aria-label="Submission details">
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 1,
              flexWrap: 'wrap',
              overflowWrap: 'anywhere',
            }}
          >
            <NameCode
              name={student?.fullName ?? 'Student unavailable'}
              code={student?.studentProfile?.studentId}
            />
            <StatusChip status={plan.status} label={labelFor(plan.status)} />
          </Box>
          <Facts
            sx={{ mt: 1.5 }}
            items={[
              { label: 'Advisor', value: plan.advisorDetails?.fullName ?? 'Unavailable' },
              { label: 'Submitted', value: formatDateTime(plan.submittedAt) },
              { label: 'Version', value: plan.version },
            ]}
          />
        </Panel>
        <Panel aria-labelledby="plan-summary">
          <Title id="plan-summary">Plan summary</Title>
          <Facts
            items={[
              { label: 'Expected graduation term', value: last ? termName(last) : 'Unavailable' },
              { label: 'Required course coverage', value: evidence.requiredCoverage },
              { label: 'Elective requirements', value: evidence.electiveCoverage },
              { label: 'Total planned credits', value: evidence.credits },
            ]}
          />
          <Typography variant="body2" sx={{ ...secondary, mt: 1 }}>
            Coverage includes passed courses, planned courses, and any linked approved exit exam.
          </Typography>
        </Panel>
        <Panel aria-labelledby="term-plan">
          <Title id="term-plan">Academic term plan</Title>
          <TermSummary terms={terms} items={plan.items} courses={courses} />
        </Panel>
        <Panel aria-labelledby="plan-evidence">
          <Title id="plan-evidence">Academic review</Title>
          <Typography variant="body2" sx={secondary}>
            {plan.status === 'ACCEPTED'
              ? 'The Coordinator accepted this submission.'
              : 'Acceptance reruns the server’s academic checks, including published offerings and exit-exam eligibility.'}
          </Typography>
          {history.loading && (
            <Typography variant="body2" role="status">
              Loading transcript evidence…
            </Typography>
          )}
          {history.error && (
            <Alert
              severity="info"
              sx={{ mt: 1 }}
              action={<Button onClick={history.reload}>Retry</Button>}
            >
              Transcript evidence could not be loaded.
            </Alert>
          )}
          <Box component="details" open={evidence.issues.length ? true : undefined} sx={{ mt: 1 }}>
            <Typography
              component="summary"
              variant="body2"
              sx={{ cursor: 'pointer', fontWeight: 600 }}
            >
              Prerequisites and credit limits
            </Typography>
            {evidence.issues.length > 0 && (
              <Box component="ul" sx={{ pl: 3, my: 0.75 }}>
                {evidence.issues.map((issue) => (
                  <Typography component="li" variant="body2" key={issue}>
                    {issue}
                  </Typography>
                ))}
              </Box>
            )}
            <Typography variant="body2" sx={secondary}>
              {evidence.prerequisitesVerified
                ? 'Prerequisites reviewed against recorded passes and earlier planned terms.'
                : 'Prerequisites could not be fully verified from the available transcript and term dates.'}
            </Typography>
            <Typography variant="body2" sx={secondary}>
              {evidence.allowance !== null && evidence.creditsVerified
                ? 'Standard allowance per term: ' + evidence.allowance + ' credits.'
                : 'The standard credit limit could not be verified.'}
            </Typography>
          </Box>
          <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider' }}>
            <Typography component="h3" variant="h6">
              Exit-exam exception
            </Typography>
            <Typography variant="body2" sx={{ ...secondary, ...wrapped }}>
              {exit
                ? [
                    exit.course?.code,
                    exit.course?.name,
                    exit.status === 'APPROVED' ? 'Approved' : 'Approval not verified',
                    exit.responseNote,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : plan.exitExamRequest
                  ? 'Linked exception details are unavailable.'
                  : 'No exception is linked to this submission.'}
            </Typography>
          </Box>
          {studentId && (
            <Button
              component={Link}
              to={'/student-transcript/' + studentId}
              size="small"
              variant="outlined"
              sx={{ mt: 1.5 }}
            >
              Review academic history
            </Button>
          )}
        </Panel>
        {plan.status === 'SUBMITTED' && !latest?.decision ? (
          <PlanDecision key={plan.version} plan={plan} reload={reload} backTo={backTo} />
        ) : (
          <Panel aria-labelledby="plan-response">
            <Title id="plan-response">Coordinator response</Title>
            <Typography sx={wrapped}>
              {latest?.responseNote ?? 'No response note is available.'}
            </Typography>
            {latest?.decidedAt && (
              <Typography variant="body2" sx={{ ...secondary, mt: 0.5 }}>
                {formatDateTime(latest.decidedAt)}
              </Typography>
            )}
          </Panel>
        )}
      </Box>
    </PageLayout>
  );
}

function PlanDecision({ plan, reload, backTo }) {
  const [decision, setDecision] = useState('');
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const submitting = useRef(false);
  const navigate = useNavigate();
  const toast = useToast();
  const trimmed = note.trim();
  const valid = !!decision && !!trimmed && trimmed.length <= 3000;
  const conflict =
    error?.status === 404 ||
    (error?.status === 409 &&
      /plan changed|snapshot is missing|pending submission|not awaiting|not submitted/i.test(
        error.message,
      ));
  const accepting = decision === 'APPROVED';
  const outcome = accepting
    ? 'The plan becomes accepted and read-only.'
    : 'The plan returns to the Advisor as a private editable draft for correction.';

  async function submit() {
    if (submitting.current || !valid || conflict) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    try {
      await graduationApi.decidePlan(plan._id, {
        version: plan.version,
        decision,
        responseNote: trimmed,
      });
      toast.success(accepting ? 'Graduation plan accepted' : 'Plan returned as a private draft');
      setConfirm(false);
      if (accepting) reload();
      else navigate(backTo, { replace: true });
    } catch (err) {
      setError(err);
      toast.error(err);
      setConfirm(false);
      setBusy(false);
      submitting.current = false;
    }
  }

  return (
    <Panel aria-labelledby="coordinator-decision">
      <Title id="coordinator-decision">Coordinator decision</Title>
      {error && (
        <Alert
          severity="error"
          sx={{ mb: 1.5 }}
          action={conflict ? <Button onClick={reload}>Reload plan</Button> : undefined}
        >
          {error.message}
          {error.errors?.some((issue) => issue.field !== 'responseNote') && (
            <Box component="ul" sx={{ pl: 2, mb: 0 }}>
              {error.errors
                .filter((issue) => issue.field !== 'responseNote')
                .map((issue, index) => (
                  <li key={index}>{issue.message}</li>
                ))}
            </Box>
          )}
        </Alert>
      )}
      <FormControl disabled={busy || conflict}>
        <FormLabel id="plan-decision-choice">Decision</FormLabel>
        <RadioGroup
          value={decision}
          aria-labelledby="plan-decision-choice"
          onChange={(event) => setDecision(event.target.value)}
          sx={{ flexDirection: { xs: 'column', sm: 'row' }, columnGap: 2 }}
        >
          <FormControlLabel value="APPROVED" control={<Radio />} label="Accept graduation plan" />
          <FormControlLabel
            value="REJECTED"
            control={<Radio />}
            label="Reject / Return for correction"
          />
        </RadioGroup>
      </FormControl>
      {decision && (
        <>
          <Typography variant="body2" sx={secondary}>
            {outcome}
          </Typography>
          <TextField
            id="plan-response-note"
            fullWidth
            required
            multiline
            minRows={3}
            label="Response to Advisor"
            value={note}
            disabled={busy || conflict}
            onChange={(event) => setNote(event.target.value)}
            error={trimmed.length > 3000 || !!error?.fieldErrors?.responseNote}
            helperText={error?.fieldErrors?.responseNote ?? 'Required. Up to 3,000 characters.'}
            sx={{ mt: 1.5 }}
          />
        </>
      )}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, flexWrap: 'wrap', mt: 2 }}>
        <Button component={Link} to={backTo} disabled={busy}>
          Back to plans
        </Button>
        <Button
          variant="contained"
          disabled={!valid || busy || conflict}
          onClick={() => setConfirm(true)}
        >
          Submit decision
        </Button>
      </Box>
      <ConfirmDialog
        open={confirm}
        title={accepting ? 'Accept graduation plan?' : 'Return plan for correction?'}
        message={outcome}
        confirmLabel="Confirm decision"
        destructive={!accepting}
        loading={busy}
        onClose={() => setConfirm(false)}
        onConfirm={submit}
      />
    </Panel>
  );
}
