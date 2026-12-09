import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import EditOutlined from '@mui/icons-material/EditOutlined';
import SyncRounded from '@mui/icons-material/SyncRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import LockOutlined from '@mui/icons-material/LockOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import MuiLink from '@mui/material/Link';
import {
  academicIssues,
  graduationTermLimit,
  passedCourses,
} from '../../../../../server/src/services/graduationAcademic.service.js';
import { formatDateTime } from '../../../utils/format';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { labelFor } from '../../../constants/labels';
import { glass, radius } from '../../../theme/tokens';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';
import { useAuth } from '../../../hooks/useAuth';
import DraftCoverage from '../components/DraftCoverage';
import CoordinatorPlanReview from '../components/CoordinatorPlanReview';
import { EarlierVersionsButton } from '../components/PlanReview';
import MyGraduationPlansPage from './MyGraduationPlansPage';
import { termName } from '../planLabels';
import { createDraftSaveQueue } from '../draftSaveQueue';

// REQ-103
// REQ-104
// REQ-105
// REQ-106
// REQ-107
// REQ-108
// REQ-110
// REQ-113
// REQ-114
export default function GraduationPlanPage({ studentView = false }) {
  return studentView ? <MyGraduationPlansPage /> : <StaffGraduationPlanPage />;
}

function StaffGraduationPlanPage() {
  const { user } = useAuth();
  const { id } = useParams();
  const { search } = useLocation();
  const coordinator = user.role === 'COORDINATOR';
  const fromDelegated = new URLSearchParams(search).get('from') === 'delegated';
  const backTo = '/graduation-plans' + search;
  const state = useFetch(() => graduationApi.get(id), [id]);
  const name = state.data?.studentDetails?.fullName;
  const title = 'Graduation plan';
  const studentId = state.data?.studentDetails?.studentProfile?.studentId;
  const advisorTitle = studentId ? `Graduation plan — ${studentId}` : 'Graduation plan';
  const breadcrumbs = [
    {
      label: fromDelegated || state.data?.delegated ? 'Delegated Work' : 'Graduation plans',
      to: fromDelegated || state.data?.delegated ? '/delegated-work' : '/graduation-plans',
    },
    { label: name ?? 'Plan' },
  ];

  if (coordinator && (state.loading || state.error || !state.data)) {
    return (
      <PageLayout
        title="Graduation plan review"
        breadcrumbs={[{ label: 'Graduation plans', to: backTo }, { label: 'Review' }]}
      >
        {state.error ? (
          <ErrorState error={state.error} onRetry={state.reload} />
        ) : state.loading ? (
          <LoadingState variant="details" />
        ) : (
          <ErrorState title="Graduation plan unavailable" onRetry={state.reload} />
        )}
      </PageLayout>
    );
  }

  if (coordinator)
    return (
      <CoordinatorPlanReview
        key={id}
        plan={state.data}
        reload={state.reload}
        backTo={backTo}
        TermSummary={TermSummary}
      />
    );

  if (state.loading || state.error || !state.data)
    return (
      <PageLayout title={user.role === 'ADVISOR' ? advisorTitle : title} breadcrumbs={breadcrumbs}>
        {state.loading ? (
          <LoadingState variant="details" />
        ) : (
          <PlanLoadFailure error={state.error} retry={state.reload} delegated={fromDelegated} />
        )}
      </PageLayout>
    );

  if (state.data.status !== 'DRAFT') {
    return <AdvisorPlanView plan={state.data} title={advisorTitle} breadcrumbs={breadcrumbs} />;
  }

  return (
    <Editor
      key={`${id}-${state.data.version}`}
      plan={state.data}
      reload={state.reload}
      title={advisorTitle}
      breadcrumbs={breadcrumbs}
    />
  );
}

function delegationAccessLost(error) {
  return error?.status === 403 || error?.status === 404;
}

function PlanLoadFailure({ error, retry, delegated }) {
  if (delegated && delegationAccessLost(error)) {
    return (
      <Alert
        severity="warning"
        action={
          <Button component={Link} to="/delegated-work">
            Back to Delegated Work
          </Button>
        }
      >
        {error.status === 403
          ? 'You do not have permission to open this delegated plan.'
          : 'This delegated plan is unavailable. Coverage may have expired, been revoked, or already been completed.'}
      </Alert>
    );
  }
  return <ErrorState error={error} title="Graduation plan unavailable" onRetry={retry} />;
}

// REQ-103/106/107/108/113
function Editor({ plan: initialPlan, reload, title, breadcrumbs }) {
  const [saveState, setSaveState] = useState({
    version: initialPlan.version,
    savedAt: initialPlan.updatedAt,
  });
  const plan = { ...initialPlan, version: saveState.version, updatedAt: saveState.savedAt };
  const [scope, shake] = useShake();
  const options = useFetch(
    () =>
      plan.delegated
        ? graduationApi.delegatedOptions(plan._id)
        : graduationApi.options(plan.student),
    [plan._id, plan.student, plan.delegated],
  );
  const [items, setItems] = useState(plan.items);
  const [exitExamRequest, setExit] = useState(plan.exitExamRequest ?? '');
  const [reason, setReason] = useState('');
  const requestingExit = useRef(false);
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const deleting = useRef(false);
  const toast = useToast();
  const navigate = useNavigate();
  const ctx = options.data;

  const coverageState = useFetch(
    () => (plan.delegated ? Promise.resolve({ data: null }) : graduationApi.coverage(plan._id)),
    [plan._id, plan.delegated, plan.version],
  );
  const [saveQueue] = useState(() =>
    createDraftSaveQueue(initialPlan, (snapshot) =>
      graduationApi.save(initialPlan._id, { ...snapshot, preserveCoverageConsent: true }),
    ),
  );
  const dirty = Boolean(saveState.dirty);
  const saving = Boolean(saveState.saving);
  const bypassNavigation = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !bypassNavigation.current &&
      (dirty || saving) &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search ||
        currentLocation.hash === nextLocation.hash),
  );
  const terms = useMemo(() => ctx?.terms.map((term) => term._id), [ctx]);
  const coveragePaused =
    !plan.delegated &&
    (coverageState.loading ||
      coverageState.error ||
      coverageState.data?.consent ||
      coverageState.data?.active);
  const canSave = Boolean(
    ctx &&
    !options.error &&
    !coveragePaused &&
    items.length <= 100 &&
    items.every(
      ({ course, term }) =>
        terms.includes(term) && ctx.courses.some((entry) => entry._id === course),
    ) &&
    (!exitExamRequest ||
      (!plan.delegated &&
        ctx.exitRequests.some(
          (request) => request._id === exitExamRequest && request.status === 'APPROVED',
        ))),
  );

  useEffect(() => saveQueue.subscribe(setSaveState), [saveQueue]);
  useEffect(() => {
    saveQueue.update({ items, terms, exitExamRequest }, canSave, !busy && !dialog);
  }, [saveQueue, items, terms, exitExamRequest, canSave, busy, dialog]);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, saving]);

  async function run(action, operation, success) {
    setBusy(action);
    setError(null);
    try {
      await operation();
      toast.success(success);
      setDialog(null);
      return true;
    } catch (err) {
      shake();
      setError(err);
      if (action !== 'exit') setDialog(null);
      toast.error(err);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const leaveConfirmation = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      title="Leave with unsaved changes?"
      message="Changes that have not been confirmed as saved may be lost."
      confirmLabel="Leave plan"
      cancelLabel="Keep editing"
      onClose={() => blocker.reset?.()}
      onConfirm={() => blocker.proceed?.()}
    />
  );

  if (!ctx || options.error || (plan.delegated && delegationAccessLost(error))) {
    return (
      <PageLayout
        title={title}
        subtitle={plan.studentDetails?.fullName}
        breadcrumbs={breadcrumbs}
        showSearch={false}
      >
        {leaveConfirmation}
        {options.loading && !options.error ? (
          <LoadingState variant="details" />
        ) : (
          <PlanLoadFailure
            error={options.error ?? error}
            retry={options.reload}
            delegated={plan.delegated}
          />
        )}
      </PageLayout>
    );
  }

  const passed = passedCourses(ctx.results);
  const unresolved = new Set(
    ctx.results.filter((r) => ['FAILED', 'UNATTENDED'].includes(r.status)).map((r) => r.course),
  );
  const failed = new Set(ctx.results.filter((r) => r.status === 'FAILED').map((r) => r.course));
  const assignments = new Map(items.map((item) => [item.course, item.term]));
  const courses = new Map(ctx.courses.map((course) => [course._id, course]));
  const isRequired = (course) => ctx.requiredCodes.includes(course.code);
  const isElective = (course) =>
    course.type === 'ELECTIVE' && course.creditHours === 4 && !isRequired(course);
  const candidates = ctx.courses.filter(
    (course) => !passed.has(course._id) || assignments.has(course._id),
  );
  const required = candidates.filter((course) => isRequired(course) || unresolved.has(course._id));
  const other = candidates.filter((course) => !required.includes(course));
  const approved = ctx.exitRequests.find(
    (request) => request._id === exitExamRequest && request.status === 'APPROVED',
  );
  const covered = approved?.course;
  const approvedRequests = ctx.exitRequests.filter((request) => request.status === 'APPROVED');
  const unresolvedFailed = [...failed].filter((id) => !passed.has(id));
  const exitCourse = unresolvedFailed.length === 1 ? courses.get(unresolvedFailed[0]) : undefined;
  const exitBlock = plan.delegated
    ? 'Exit-exam requests are outside this delegation.'
    : exitEligibilityMessage(ctx, unresolvedFailed.length, exitCourse);
  const activeRequest = ctx.exitRequests.some(
    (request) =>
      request.course === exitCourse?._id && ['PENDING', 'APPROVED'].includes(request.status),
  );
  const canRequestExit = !plan.delegated && !exitBlock && !activeRequest;

  function openExitRequest() {
    setError(null);
    setDialog('exit');
  }
  const coverage = (ids, limit = ids.length) => {
    const counts = { passed: 0, planned: 0, exit: 0 };
    for (const id of ids) {
      if (passed.has(id)) counts.passed++;
      else if (id === covered) counts.exit++;
      else if (assignments.has(id)) counts.planned++;
    }
    const passedCount = Math.min(counts.passed, limit);
    const exitCount = Math.min(counts.exit, limit - passedCount);
    const plannedCount = Math.min(counts.planned, limit - passedCount - exitCount);
    return {
      total: passedCount + plannedCount + exitCount,
      detail: `${passedCount} passed · ${plannedCount} planned · ${exitCount} exit exam`,
    };
  };
  const byCode = new Map(ctx.courses.map((course) => [course.code, course]));
  const requiredIds = [
    ...new Set([
      ...ctx.requiredCodes.map((code) => byCode.get(code)?._id ?? code),
      ...[...unresolved].filter((id) => !passed.has(id)),
    ]),
  ];
  const requiredCoverage = coverage(requiredIds);
  const electiveCoverage = coverage(
    ctx.courses.filter(isElective).map((course) => course._id),
    ctx.electiveSlots,
  );
  const remainingRequired = requiredIds.filter((id) => !passed.has(id) && id !== covered);
  const requiredAssigned = remainingRequired.filter((id) => assignments.has(id)).length;
  const issues = academicIssues(ctx, { items, terms }, covered);
  if (exitExamRequest && !approved)
    issues.push('Choose an approved exit-exam request or clear your selection');
  if (ctx.terms.length) {
    const earliest = Math.min(...ctx.terms.map((term) => Date.parse(term.startDate)));
    const anniversary = new Date(earliest);
    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
    if (ctx.terms.some((term) => new Date(term.endDate) > anniversary)) {
      issues.push('The selected planning terms do not finish within one academic year');
    }
  }
  const hours = (list) =>
    list.reduce((sum, item) => sum + (courses.get(item.course)?.creditHours ?? 0), 0);
  const lastUsed = [...ctx.terms]
    .sort((a, b) => Date.parse(b.startDate) - Date.parse(a.startDate))
    .find((term) => items.some((item) => item.term === term._id));
  const latest = plan.reviews?.at(-1);
  const termById = new Map(ctx.terms.map((term) => [term._id, term]));
  const hoursByTerm = new Map(
    ctx.terms.map((term) => [term._id, hours(items.filter((item) => item.term === term._id))]),
  );
  const published = new Set(
    ctx.offerings
      .filter((offering) => offering.isPublished)
      .map((offering) => `${offering.course}:${offering.term}`),
  );

  // REQ-103/107: preview academic conditions for each candidate assignment.
  function termAvailability(course, term) {
    const restrictions = [];
    if (!course.offeringSeasons.includes(term.season)) restrictions.push('Ineligible season');
    if (!published.has(`${course._id}:${term._id}`)) restrictions.push('No published offering');
    return restrictions;
  }

  function termWarnings(course, term) {
    const warnings = [];
    const missing = (course.prerequisites ?? []).filter((code) => {
      const prerequisite = byCode.get(code);
      if (!prerequisite) return true;
      if (passed.has(prerequisite._id)) return false;
      const prior =
        prerequisite._id === course._id ? term : termById.get(assignments.get(prerequisite._id));
      return !prior || Date.parse(prior.endDate) >= Date.parse(term.startDate);
    });
    if (missing.length) warnings.push(`Prerequisite not satisfied (${missing.join(', ')})`);
    const addedHours = assignments.get(course._id) === term._id ? 0 : course.creditHours;
    // REQ-103 (PM): 34 hours in a semester, 12 in the summer (same rule as the server)
    const limit = graduationTermLimit(term.season);
    if (hoursByTerm.get(term._id) + addedHours > limit) {
      warnings.push(`Credit limit exceeded (${limit} credits in ${labelFor(term.season)})`);
    }
    return warnings;
  }

  async function saveDraft() {
    try {
      await saveQueue.flush();
    } catch {
      // The queue exposes the failure without discarding unsaved changes.
    }
  }

  async function deleteDraft() {
    if (deleting.current) return;
    deleting.current = true;
    try {
      await run(
        'delete',
        async () => {
          await graduationApi.remove(plan._id, plan.version);
          bypassNavigation.current = true;
          navigate('/graduation-plans');
        },
        'Draft deleted',
      );
    } finally {
      deleting.current = false;
    }
  }

  function assign(course, term) {
    setItems((current) => {
      if (!term) return current.filter((item) => item.course !== course);
      return current.some((item) => item.course === course)
        ? current.map((item) => (item.course === course ? { course, term } : item))
        : [...current, { course, term }];
    });
  }

  function courseRow(course) {
    const assigned = assignments.get(course._id) ?? '';
    const selectedTerm = termById.get(assigned);
    const options = ctx.terms.map((term) => ({
      term,
      restrictions: termAvailability(course, term),
      warnings: termWarnings(course, term),
    }));
    const selected = options.find(({ term }) => term._id === assigned);
    const selectedWarnings = selected
      ? [...selected.restrictions, ...selected.warnings]
      : assigned
        ? ['Previously assigned term is no longer available. Choose another term or unassign.']
        : [];
    return (
      <Box component="li" key={course._id} sx={courseRowSx}>
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
            <Typography component="span" variant="mono" sx={{ ...secondary, mr: 1 }}>
              {course.code}
            </Typography>
            {course.name}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {course.creditHours} credits
            {failed.has(course._id)
              ? ' · Failed'
              : unresolved.has(course._id)
                ? ' · Unattended'
                : ''}
            {covered === course._id ? ' · Approved exit exam' : ''}
          </Typography>
          {!exitBlock && course._id === exitCourse?._id && (
            <Button
              size="small"
              href="#exit-exam-heading"
              onClick={() => {
                document.getElementById('exit-exam-heading')?.focus({ preventScroll: true });
              }}
            >
              Exit exam options
            </Button>
          )}
        </Box>
        <TextField
          id={`course-${course._id}`}
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: {
              displayEmpty: true,
              SelectDisplayProps: { id: `term-${course._id}` },
              renderValue: (value) =>
                value
                  ? selectedTerm
                    ? termName(selectedTerm)
                    : 'Previously assigned term'
                  : 'Unassigned',
            },
          }}
          size="small"
          fullWidth
          label={`Term for ${course.code}`}
          value={assigned}
          disabled={!!busy}
          helperText={selectedWarnings.join(' · ') || undefined}
          sx={{ '& .MuiFormHelperText-root': { color: 'warning.dark', mx: 0 } }}
          onChange={(event) => {
            const value = event.target.value;
            if (
              !value ||
              options.some(({ term, restrictions }) => term._id === value && !restrictions.length)
            ) {
              assign(course._id, value);
            }
          }}
        >
          <MenuItem value="">Unassigned</MenuItem>
          {assigned && !terms.includes(assigned) && (
            <MenuItem value={assigned} disabled>
              Previously assigned term
            </MenuItem>
          )}
          {options.map(({ term, restrictions, warnings }) => {
            const locked = restrictions.length > 0;
            return (
              <MenuItem
                key={term._id}
                value={term._id}
                disabled={locked}
                sx={{
                  whiteSpace: 'normal',
                  display: 'block',
                  '&.Mui-disabled': { opacity: 1, color: 'text.secondary' },
                }}
              >
                <Typography variant="body2">{termName(term)}</Typography>
                <Typography
                  variant="caption"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    color: locked
                      ? 'text.secondary'
                      : warnings.length
                        ? 'warning.dark'
                        : 'success.dark',
                  }}
                >
                  {locked && <LockOutlined fontSize="inherit" />}
                  {locked
                    ? `Locked · ${restrictions.join(' · ')}`
                    : warnings.join(' · ') || 'Eligible'}
                </Typography>
              </MenuItem>
            );
          })}
        </TextField>
      </Box>
    );
  }

  return (
    <PageLayout
      title={title}
      subtitle={plan.studentDetails?.fullName}
      breadcrumbs={breadcrumbs}
      showSearch={false}
    >
      <Box
        ref={scope}
        sx={{
          display: 'grid',
          gap: 1.5,
          minWidth: 0,
          '& :is(input, textarea, button, a, [role="combobox"])': {
            scrollMarginBlockStart: { xs: 112, sm: 80 },
          },
        }}
      >
        <Box
          role="group"
          aria-label="Draft actions"
          sx={{
            ...glass.pill,
            position: 'sticky',
            top: 4,
            zIndex: 2,
            justifySelf: 'end',
            width: 'fit-content',
            maxWidth: '100%',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: { xs: 'flex-start', sm: 'center' },
            flexDirection: { xs: 'column', sm: 'row' },
            gap: { xs: 0.5, sm: 1.5 },
            borderRadius: `${radius.control}px`,
            px: 1,
            py: 0.75,
          }}
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            <Button
              variant="contained"
              href="#plan-review"
              endIcon={<ArrowForwardRounded />}
              sx={{ minHeight: { xs: 44, sm: 38 } }}
            >
              Review plan
            </Button>
            <Button
              variant="outlined"
              disabled={!!busy || !dirty || !canSave}
              loading={saving}
              onClick={saveDraft}
              sx={{ minHeight: { xs: 44, sm: 38 } }}
            >
              {saveState.failure ? 'Retry save' : 'Save draft'}
            </Button>
          </Box>
          <Typography
            variant="caption"
            role="status"
            sx={{ ...secondary, display: 'flex', alignItems: 'center', gap: 0.5, px: 0.5 }}
          >
            {saving ? (
              <SyncRounded fontSize="inherit" />
            ) : dirty ? (
              <EditOutlined fontSize="inherit" />
            ) : (
              <CheckRounded fontSize="inherit" />
            )}
            {saving
              ? 'Saving'
              : saveState.failure
                ? 'Save Failed'
                : dirty
                  ? 'Unsaved Changes'
                  : 'All Changes Saved'}
            {saveState.savedAt && ' / Last saved ' + formatDateTime(saveState.savedAt)}
          </Typography>
        </Box>
        {saveState.failure && (
          <Alert severity="error">
            {saveState.failure.message}
            {saveState.failure.status === 409 && (
              <Button size="small" onClick={() => setDialog('reload')}>
                Reload latest version
              </Button>
            )}
          </Alert>
        )}
        {dirty && coveragePaused && (
          <Alert severity="warning">
            {coverageState.data?.consent || coverageState.data?.active
              ? 'Withdraw coverage permission before saving changes to this protected draft.'
              : 'Saving is paused until coverage permission can be checked.'}
            {coverageState.error && (
              <Button size="small" onClick={coverageState.reload}>
                Check again
              </Button>
            )}
          </Alert>
        )}
        {plan.delegated && (
          <Alert severity="info">
            You are editing this draft under temporary delegation. Submission completes the
            delegation and returns you to Delegated Work.
          </Alert>
        )}
        <Panel aria-label="Student and plan status">
          <PlanIdentity
            student={plan.delegated ? (plan.studentDetails ?? ctx.student) : ctx.student}
            plan={plan}
          />
          <Facts
            sx={{ mt: 1.5 }}
            items={[
              {
                label: 'Required courses covered',
                value: `${requiredCoverage.total} of ${requiredIds.length} courses`,
              },
              {
                label: 'Elective slots covered',
                value: `${electiveCoverage.total} of ${ctx.electiveSlots} slots`,
              },
              {
                label: 'Assignments for remaining required courses',
                value: `${requiredAssigned} of ${remainingRequired.length} courses`,
              },
              { label: 'Planned credit hours', value: hours(items) },
              {
                label: 'Expected graduation term',
                value: lastUsed && !issues.length ? termName(lastUsed) : 'Pending academic review',
              },
            ]}
          />
          <Box component="details" sx={{ mt: 1 }}>
            <Typography component="summary" variant="body2" sx={disclosureSx}>
              Coverage breakdown
            </Typography>
            <Typography variant="body2" sx={secondary}>
              Required courses · {requiredCoverage.detail}
            </Typography>
            <Typography variant="body2" sx={secondary}>
              Elective slots · {electiveCoverage.detail}
            </Typography>
          </Box>
          {latest?.decision === 'REJECTED' && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Returned for correction by the Coordinator. {latest.responseNote}
            </Alert>
          )}
        </Panel>

        <Panel aria-labelledby="remaining-courses">
          <SectionTitle id="remaining-courses">1. Review remaining courses</SectionTitle>
          <Typography variant="body2" sx={secondary}>
            Choose a term beside each course. Terms with academic warnings can be saved in a draft.
          </Typography>
          <Typography component="h3" variant="h6" sx={{ mt: 2 }}>
            Required and unresolved courses
          </Typography>
          {required.length ? (
            <Box component="ul" sx={courseListSx}>
              {required.map(courseRow)}
            </Box>
          ) : (
            <Typography variant="body2" sx={secondary}>
              No remaining required or unresolved courses.
            </Typography>
          )}
          <Box component="details" sx={{ mt: 2 }}>
            <Typography component="summary" sx={disclosureSx}>
              Electives and other courses
            </Typography>
            <Typography variant="body2" sx={secondary}>
              Choose distinct four-credit electives outside the named curriculum.
            </Typography>
            {other.length ? (
              <Box component="ul" sx={courseListSx}>
                {other.map(courseRow)}
              </Box>
            ) : (
              <Typography variant="body2" sx={secondary}>
                No additional courses available.
              </Typography>
            )}
          </Box>
        </Panel>

        <Panel aria-labelledby="term-assignments">
          <SectionTitle id="term-assignments">2. Assign courses to academic terms</SectionTitle>
          <Typography variant="body2" sx={secondary}>
            Review the distribution of credits. Select a planned course to return to its term
            control.
          </Typography>
          <TermSummary
            terms={ctx.terms}
            items={items}
            courses={courses}
            onCourse={(id) => {
              const field = document.getElementById(`term-${id}`);
              const details = field?.closest('details');
              if (details) details.open = true;
              field?.scrollIntoView({ block: 'center' });
              field?.focus({ preventScroll: true });
            }}
          />
          {ctx.terms.length !== 3 && (
            <Alert severity="info" sx={{ mt: 2 }}>
              Some upcoming terms are missing. Exit-exam requests require Winter, Spring and Summer.
            </Alert>
          )}
        </Panel>

        {!plan.delegated && (
          <Panel aria-labelledby="exit-exam-heading">
            <Typography
              component="h2"
              variant="h5"
              id="exit-exam-heading"
              tabIndex={-1}
              sx={{ scrollMarginTop: { xs: 112, sm: 80 } }}
            >
              Exit-exam request
            </Typography>
            {!ctx.exitRequests.length && (
              <StatusChip status="NOT_STARTED" label="Not requested" size="small" sx={{ mt: 1 }} />
            )}
            {canRequestExit && (
              <Box sx={{ ...actionRowSx, mt: 1.5 }}>
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <NameCode name={exitCourse.name} code={exitCourse.code} />
                  <Typography variant="body2" sx={secondary}>
                    {exitCourse.creditHours} credits · Failed
                  </Typography>
                  <Typography variant="body2" sx={{ ...secondary, mt: 0.5 }}>
                    The planning terms have no published repeat offering in an eligible season. The
                    Coordinator reviews each request.
                  </Typography>
                </Box>
                <Button
                  variant="contained"
                  disabled={!!busy || options.loading}
                  onClick={openExitRequest}
                >
                  Request exit exam{ctx.exitRequests.length === 0 ? ' for ' + exitCourse.code : ''}
                </Button>
              </Box>
            )}
            {exitBlock && (
              <Typography variant="body2" sx={{ ...secondary, mt: 1 }}>
                {exitBlock}
              </Typography>
            )}
            {ctx.exitRequests.map((request) => {
              const course = courses.get(request.course);
              return (
                <Box
                  key={request._id}
                  sx={{
                    mt: 1.5,
                    pt: 1.5,
                    borderTop: 1,
                    borderColor: 'divider',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <Box sx={{ ...actionRowSx, justifyContent: 'flex-start' }}>
                    <NameCode name={course?.name ?? 'Course unavailable'} code={course?.code} />
                    <StatusChip status={request.status} size="small" />
                  </Box>
                  {request.status === 'PENDING' && (
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Awaiting Coordinator decision
                    </Typography>
                  )}
                  {request.reason && (
                    <Typography variant="body2" sx={secondary}>
                      Request reason · {request.reason}
                    </Typography>
                  )}
                  {request.responseNote && (
                    <Typography variant="body2" sx={{ mt: 0.5 }}>
                      Coordinator response · {request.responseNote}
                    </Typography>
                  )}
                  {request.status === 'REJECTED' && (
                    <Typography variant="body2" sx={{ ...secondary, mt: 0.5 }}>
                      Review the Coordinator’s response before deciding how to proceed.
                    </Typography>
                  )}
                </Box>
              );
            })}
            {approvedRequests.length > 0 ? (
              <TextField
                id="approved-exit-exam"
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                select
                fullWidth
                size="small"
                disabled={!!busy}
                label="Apply approved exit-exam exception"
                value={exitExamRequest}
                onChange={(event) => setExit(event.target.value)}
                sx={{ mt: 2, maxWidth: 380 }}
              >
                <MenuItem value="">None</MenuItem>
                {exitExamRequest && !approved && (
                  <MenuItem value={exitExamRequest} disabled>
                    Previously selected request
                  </MenuItem>
                )}
                {approvedRequests.map((request) => (
                  <MenuItem key={request._id} value={request._id}>
                    {courses.get(request.course)?.code ?? 'Course unavailable'} ·{' '}
                    {labelFor(request.status)}
                  </MenuItem>
                ))}
              </TextField>
            ) : (
              exitExamRequest && (
                <Alert severity="warning" sx={{ mt: 1.5 }}>
                  The saved exit-exam exception is unavailable.
                  <Button size="small" disabled={!!busy} onClick={() => setExit('')}>
                    Clear exception
                  </Button>
                </Alert>
              )
            )}
          </Panel>
        )}

        <Panel aria-labelledby="plan-review">
          <SectionTitle id="plan-review">3. Review plan and submit</SectionTitle>
          <Typography variant="body2" sx={secondary}>
            {items.length} planned courses · {hours(items)} credits. Submitting sends the saved plan
            to the Coordinator for review. Planning does not register courses.
          </Typography>
          {issues.length ? (
            <Box component="details" sx={{ mt: 1.5 }}>
              <Typography component="summary" sx={disclosureSx}>
                Academic review · {issues.length} {issues.length === 1 ? 'issue' : 'issues'} to
                resolve
              </Typography>
              <Box component="ul" sx={{ pl: 3, my: 1 }}>
                {issues.map((issue) => (
                  <Typography component="li" variant="body2" key={issue}>
                    {issue}
                  </Typography>
                ))}
              </Box>
            </Box>
          ) : (
            <Alert severity="success" sx={{ mt: 1.5 }}>
              No issues found in the preview. Academic checks run again on submission.
            </Alert>
          )}
          {error && dialog !== 'exit' && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {error.message}
              {error.errors?.length > 0 && (
                <Box component="ul" sx={{ pl: 2, mb: 0 }}>
                  {error.errors.map((issue, index) => (
                    <li key={index}>{issue.message}</li>
                  ))}
                </Box>
              )}
              {/reload|locked/i.test(error.message) && (
                <Button size="small" onClick={() => setDialog('reload')}>
                  Reload latest version
                </Button>
              )}
            </Alert>
          )}
          {dirty && (
            <Typography variant="body2" sx={{ ...secondary, mt: 1.5 }}>
              Pending changes will be saved before submission.
            </Typography>
          )}
          <Box sx={{ ...actionRowSx, mt: 1.5, justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              disabled={!!busy || (dirty && !canSave)}
              onClick={() => setDialog('submit')}
            >
              Submit to Coordinator
            </Button>
          </Box>
          {!plan.delegated && (
            <Box sx={{ ...actionRowSx, mt: 2, pt: 1, borderTop: 1, borderColor: 'divider' }}>
              <EarlierVersionsButton plan={plan} size="small" />
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<DeleteOutlineRounded />}
                disabled={!!busy || saving || plan.delegated}
                onClick={() => setDialog('delete')}
              >
                Delete draft
              </Button>
            </Box>
          )}
        </Panel>
      </Box>

      {!plan.delegated && (
        <DraftCoverage plan={plan} coverage={coverageState} dirty={dirty || saving} />
      )}
      {!plan.delegated && (
        <>
          <FormDialog
            open={dialog === 'exit'}
            title="Request an exit exam"
            description="Explain why the failed course cannot be repeated before graduation. Your reason goes to the Coordinator."
            submitLabel="Request exit exam"
            loading={busy === 'exit'}
            onClose={() => {
              setDialog(null);
              setError(null);
            }}
            onSubmit={async () => {
              if (requestingExit.current || options.loading) return;
              if (!canRequestExit || !exitCourse) {
                setError({
                  message: exitBlock ?? 'An active request already exists for this course.',
                });
                return;
              }
              if (!reason.trim()) {
                setError({ fieldErrors: { reason: 'Enter a reason.' } });
                return;
              }
              requestingExit.current = true;
              try {
                const ok = await run(
                  'exit',
                  async () => {
                    await graduationApi.requestExit({
                      student: plan.student,
                      course: exitCourse._id,
                      terms,
                      reason,
                    });
                    options.reload();
                  },
                  'Exit-exam request sent',
                );
                if (ok) setReason('');
              } finally {
                requestingExit.current = false;
              }
            }}
          >
            <Typography variant="body2">{ctx.student.fullName}</Typography>
            <NameCode name={exitCourse?.name} code={exitCourse?.code} />
            {error?.fieldErrors?.course && (
              <Typography variant="body2" sx={{ color: 'error.main' }}>
                {error.fieldErrors.course}
              </Typography>
            )}
            <TextField
              id="exit-exam-reason"
              label="Reason for requesting an exit exam"
              multiline
              required
              autoFocus
              disabled={busy === 'exit'}
              minRows={2}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              error={!!error?.fieldErrors?.reason}
              helperText={error?.fieldErrors?.reason}
            />
            {dialog === 'exit' && error?.message && <Alert severity="error">{error.message}</Alert>}
          </FormDialog>

          <Dialog
            open={dialog === 'delete'}
            onClose={busy === 'delete' ? undefined : () => setDialog(null)}
            slotProps={{ paper: { role: 'alertdialog' } }}
            aria-labelledby="delete-draft-title"
            aria-describedby="delete-draft-warning delete-draft-description delete-draft-scope"
            maxWidth="xs"
            fullWidth
          >
            <DialogTitle id="delete-draft-title">Delete draft permanently?</DialogTitle>
            <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
              <Alert id="delete-draft-warning" severity="error" icon={<WarningAmberRounded />}>
                This action cannot be undone.
              </Alert>
              <DialogContentText
                id="delete-draft-description"
                variant="body2"
                sx={{ color: 'text.primary', overflowWrap: 'anywhere' }}
              >
                The private graduation-plan draft for <strong>{ctx.student.fullName}</strong>{' '}
                <Typography component="span" variant="mono">
                  ({ctx.student.studentProfile.studentId})
                </Typography>{' '}
                will be permanently deleted.
              </DialogContentText>
              <DialogContentText id="delete-draft-scope" variant="body2">
                Only this draft will be removed. The student account and unrelated records will
                remain unchanged.
              </DialogContentText>
            </DialogContent>
            <DialogActions sx={{ flexWrap: 'wrap' }}>
              <Button
                autoFocus
                color="inherit"
                disabled={busy === 'delete'}
                onClick={() => setDialog(null)}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<DeleteOutlineRounded />}
                loading={busy === 'delete'}
                onClick={deleteDraft}
              >
                Delete draft permanently
              </Button>
            </DialogActions>
          </Dialog>
        </>
      )}
      <ConfirmDialog
        open={dialog === 'submit'}
        title="Submit graduation plan?"
        message={`Send ${ctx.student.fullName}’s saved plan with ${items.length} courses and ${hours(items)} credits. The plan becomes read-only while the Coordinator reviews it.`}
        confirmLabel="Submit to Coordinator"
        loading={busy === 'submit'}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          run(
            'submit',
            async () => {
              const version = await saveQueue.flush();
              await graduationApi.submit(plan._id, version);
              bypassNavigation.current = true;
              if (plan.delegated) navigate('/delegated-work');
              else reload();
            },
            'Plan submitted',
          )
        }
      />
      {leaveConfirmation}
      <ConfirmDialog
        open={dialog === 'reload'}
        title="Reload the latest plan?"
        message="Reloading discards any unsaved changes in this editor."
        confirmLabel="Reload plan"
        onClose={() => setDialog(null)}
        onConfirm={reload}
      />
    </PageLayout>
  );
}

// REQ-108: preview the server eligibility checks using the current options response.
function exitEligibilityMessage(ctx, failedCount, course) {
  if (ctx.terms.length !== 3)
    return 'Winter, Spring and Summer must be configured to check eligibility.';
  const ordered = [...ctx.terms].sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
  const anniversary = new Date(ordered[0].startDate);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  if (Date.parse(ordered[2].startDate) >= anniversary)
    return 'The planning terms must fit within one academic year.';
  if (!failedCount) return 'There are no unresolved failed courses.';
  if (failedCount !== 1) return 'An exit exam requires exactly one unresolved failed course.';
  if (!course) return 'The unresolved failed course is missing from the major catalogue.';
  if (
    ctx.results.some((result) => result.course === course._id && result.status === 'IN_PROGRESS')
  ) {
    return 'The course is in progress. Wait for its final result before requesting an exit exam.';
  }
  const repeat = ctx.offerings.some(
    (offering) =>
      offering.course === course._id &&
      ctx.terms.some(
        (term) => term._id === offering.term && course.offeringSeasons.includes(term.season),
      ),
  );
  return repeat ? 'A published repeat offering is available in an eligible term.' : null;
}

const secondary = { color: 'text.secondary' };
const actionRowSx = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  flexWrap: 'wrap',
  gap: 1,
};
const courseListSx = { m: 0, p: 0, listStyle: 'none' };
const courseRowSx = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 220px)' },
  alignItems: 'center',
  gap: { xs: 0.5, sm: 1.5 },
  py: 0.5,
  '& + &': { borderTop: 1, borderColor: 'divider' },
};
const disclosureSx = { cursor: 'pointer', fontWeight: 600, py: 0.75 };

function SectionTitle({ id, children }) {
  return (
    <Typography component="h2" variant="h5" id={id} sx={{ scrollMarginTop: { xs: 112, sm: 80 } }}>
      {children}
    </Typography>
  );
}

function PlanIdentity({ student, plan }) {
  return (
    <Box sx={actionRowSx}>
      <NameCode
        name={student?.fullName ?? 'Student unavailable'}
        code={student?.studentProfile?.studentId}
      />
      <StatusChip
        status={plan.status}
        label={`${labelFor(plan.status)} · Version ${plan.version}`}
      />
    </Box>
  );
}

function TermSummary({ terms, items, courses, onCourse }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(3, minmax(0, 1fr))' },
        gap: 2,
        mt: 2,
        alignItems: 'start',
      }}
    >
      {['WINTER', 'SPRING', 'SUMMER'].map((season) => {
        const term = terms.find((entry) => entry.season === season);
        const assigned = term ? items.filter((item) => item.term === term._id) : [];
        const hours = assigned.reduce(
          (sum, item) => sum + (courses.get(item.course)?.creditHours ?? 0),
          0,
        );
        return (
          <Box
            key={season}
            sx={{
              p: 1.5,
              border: 1,
              borderColor: 'divider',
              borderRadius: `${radius.tile}px`,
              minWidth: 0,
            }}
          >
            <Typography component="h3" variant="h6">
              {term ? termName(term) : labelFor(season)}
            </Typography>
            {term ? (
              <>
                <Typography variant="body2" sx={secondary}>
                  {assigned.length} {assigned.length === 1 ? 'course' : 'courses'} · {hours} credits
                </Typography>
                {assigned.length > 0 && (
                  <Box component="ul" sx={{ ...courseListSx, mt: 1 }}>
                    {assigned.map((item) => {
                      const course = courses.get(item.course);
                      const name = course
                        ? `${course.code} · ${course.name}`
                        : 'Course unavailable';
                      return (
                        <Box
                          component="li"
                          key={item.course}
                          sx={{ py: 0.5, overflowWrap: 'anywhere' }}
                        >
                          {onCourse && course ? (
                            <MuiLink
                              component="button"
                              type="button"
                              variant="body2"
                              sx={{ textAlign: 'left' }}
                              onClick={() => onCourse(item.course)}
                            >
                              {name}
                            </MuiLink>
                          ) : (
                            <Typography variant="body2">{name}</Typography>
                          )}
                        </Box>
                      );
                    })}
                  </Box>
                )}
              </>
            ) : (
              <Typography variant="body2" sx={secondary}>
                Term unavailable in this plan.
              </Typography>
            )}
          </Box>
        );
      })}
    </Box>
  );
}

function AdvisorPlanView({ plan, title, breadcrumbs }) {
  const courses = new Map(plan.courseDetails.map((course) => [course._id, course]));
  const terms = plan.termDetails.filter((term) => plan.terms.includes(term._id));
  const lastTerm = [...plan.terms]
    .reverse()
    .find((id) => plan.items.some((item) => item.term === id));
  const graduation = terms.find((term) => term._id === lastTerm);
  const latest = plan.reviews?.at(-1);
  const exit = plan.exitExamDetails.find((request) => request._id === plan.exitExamRequest);
  return (
    <PageLayout
      title={title}
      breadcrumbs={breadcrumbs}
      showSearch={false}
      subtitle={plan.studentDetails?.fullName}
      actions={<EarlierVersionsButton plan={plan} />}
    >
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Panel aria-label="Student and plan status">
          <PlanIdentity student={plan.studentDetails} plan={plan} />
          <Facts
            sx={{ mt: 2 }}
            items={[
              { label: 'Submitted', value: formatDateTime(plan.submittedAt) },
              {
                label: 'Expected graduation term',
                value: graduation ? termName(graduation) : undefined,
              },
              {
                label: 'Review status',
                value:
                  plan.status === 'ACCEPTED'
                    ? 'Confirmed by Coordinator'
                    : 'Awaiting Coordinator review',
              },
            ]}
          />
        </Panel>
        <Panel aria-labelledby="planned-courses">
          <SectionTitle id="planned-courses">Planned courses</SectionTitle>
          <TermSummary terms={terms} items={plan.items} courses={courses} />
        </Panel>
        {latest?.responseNote && (
          <Panel aria-labelledby="decision">
            <SectionTitle id="decision">Coordinator response</SectionTitle>
            <Typography
              variant="body2"
              sx={{ ...secondary, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
            >
              {formatDateTime(latest.decidedAt)} · {latest.responseNote}
            </Typography>
          </Panel>
        )}
        <Panel aria-labelledby="review-exit">
          <SectionTitle id="review-exit">Exit exam</SectionTitle>
          <Typography variant="body2" sx={secondary}>
            {exit
              ? `${exit.course?.code ?? 'Course unavailable'} · ${labelFor(exit.status)}`
              : 'No exit-exam exception on this plan.'}
          </Typography>
          {exit?.responseNote && (
            <Typography variant="body2" sx={secondary}>
              {exit.responseNote}
            </Typography>
          )}
        </Panel>
      </Box>
    </PageLayout>
  );
}
