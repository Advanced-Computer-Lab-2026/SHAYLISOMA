import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import MuiLink from '@mui/material/Link';
import {
  academicIssues,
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
import { radius } from '../../../theme/tokens';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';
import { useAuth } from '../../../hooks/useAuth';
import PlanReview, { EarlierVersionsButton } from '../components/PlanReview';
import { termName } from '../planLabels';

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
  const { user } = useAuth();
  const { id } = useParams();
  const state = useFetch(() => graduationApi.get(id), [id]);
  const name = state.data?.studentDetails?.fullName;
  const title = studentView
    ? 'My graduation plan'
    : name
      ? `${name.split(' ')[0]}’s graduation plan`
      : 'Graduation plan';
  const breadcrumbs = [
    {
      label: studentView ? 'My graduation plans' : 'Graduation plans',
      to: studentView ? '/my-graduation-plans' : '/graduation-plans',
    },
    { label: studentView ? 'Plan' : (name ?? 'Plan') },
  ];

  if (state.loading || state.error)
    return (
      <PageLayout title={title} breadcrumbs={breadcrumbs}>
        {state.loading ? (
          <LoadingState variant="details" />
        ) : (
          <ErrorState error={state.error} onRetry={state.reload} />
        )}
      </PageLayout>
    );

  if (studentView || user.role === 'COORDINATOR')
    return (
      <PageLayout
        title={title}
        breadcrumbs={breadcrumbs}
        showSearch={false}
        actions={<EarlierVersionsButton plan={state.data} />}
      >
        <PlanReview
          key={`${id}-${state.data.version}`}
          className="page-fill"
          plan={state.data}
          isCoordinator={user.role === 'COORDINATOR'}
          reload={state.reload}
        />
      </PageLayout>
    );

  if (state.data.status !== 'DRAFT') {
    return <AdvisorPlanView plan={state.data} title={title} breadcrumbs={breadcrumbs} />;
  }

  return (
    <Editor
      key={`${id}-${state.data.version}`}
      plan={state.data}
      reload={state.reload}
      title={title}
      breadcrumbs={breadcrumbs}
    />
  );
}

// REQ-103/106/107/108/113
function Editor({ plan, reload, title, breadcrumbs }) {
  const [scope, shake] = useShake();
  const options = useFetch(() => graduationApi.options(plan.student), [plan.student]);
  const [items, setItems] = useState(plan.items);
  const [exitExamRequest, setExit] = useState(plan.exitExamRequest ?? '');
  const [reason, setReason] = useState('');
  const [exitCourse, setExitCourse] = useState('');
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();
  const ctx = options.data;
  const dirty =
    JSON.stringify(items) !== JSON.stringify(plan.items) ||
    exitExamRequest !== (plan.exitExamRequest ?? '');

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

  const actions = (
    <Button size="small" variant="outlined" href="#plan-review">
      Go to review
    </Button>
  );

  if (!ctx || options.error) {
    return (
      <PageLayout title={title} breadcrumbs={breadcrumbs} showSearch={false}>
        {options.error ? (
          <ErrorState error={options.error} onRetry={options.reload} />
        ) : (
          <LoadingState variant="details" />
        )}
      </PageLayout>
    );
  }

  const terms = ctx.terms.map((term) => term._id);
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
  const accountedFor = (course) =>
    passed.has(course._id) || assignments.has(course._id) || covered === course._id;
  const requiredCovered = required.filter(accountedFor).length;
  const electiveCovered = ctx.courses.filter(
    (course) => isElective(course) && accountedFor(course),
  ).length;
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
    .reverse()
    .find((term) => items.some((item) => item.term === term._id));
  const latest = plan.reviews?.at(-1);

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
    return (
      <Box component="li" key={course._id} sx={courseRowSx}>
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <NameCode name={course.name} code={course.code} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {course.creditHours} credits
            {failed.has(course._id)
              ? ' · Failed'
              : unresolved.has(course._id)
                ? ' · Unattended'
                : ''}
            {covered === course._id ? ' · Approved exit exam' : ''}
          </Typography>
        </Box>
        <TextField
          id={`course-${course._id}`}
          select
          slotProps={{
            inputLabel: { shrink: true },
            select: { displayEmpty: true, SelectDisplayProps: { id: `term-${course._id}` } },
          }}
          size="small"
          fullWidth
          label={`Term for ${course.code}`}
          value={assigned}
          disabled={!!busy}
          onChange={(event) => assign(course._id, event.target.value)}
        >
          <MenuItem value="">Unassigned</MenuItem>
          {assigned && !terms.includes(assigned) && (
            <MenuItem value={assigned} disabled>
              Previously assigned term
            </MenuItem>
          )}
          {ctx.terms.map((term) => {
            const eligible = course.offeringSeasons.includes(term.season);
            const published = ctx.offerings.some(
              (o) => o.course === course._id && o.term === term._id,
            );
            return (
              <MenuItem key={term._id} value={term._id} sx={{ whiteSpace: 'normal' }}>
                {termName(term)}
                {!eligible ? ' · Ineligible season' : !published ? ' · No published offering' : ''}
              </MenuItem>
            );
          })}
        </TextField>
      </Box>
    );
  }

  return (
    <PageLayout title={title} breadcrumbs={breadcrumbs} showSearch={false} actions={actions}>
      <Box ref={scope} sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
        <Panel aria-label="Student and plan status">
          <PlanIdentity student={ctx.student} plan={plan} />
          <Facts
            sx={{ mt: 2 }}
            items={[
              {
                label: 'Required courses covered',
                value: `${requiredCovered} of ${required.length}`,
              },
              { label: 'Electives covered', value: `${electiveCovered} of ${ctx.electiveSlots}` },
              {
                label: 'Graduates after',
                value: lastUsed ? termName(lastUsed) : 'Awaiting assignments',
              },
            ]}
          />
          {latest?.decision === 'REJECTED' && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Returned for correction by the Coordinator. {latest.responseNote}
            </Alert>
          )}
        </Panel>

        <Panel aria-labelledby="remaining-courses">
          <SectionTitle id="remaining-courses">1. Review remaining courses</SectionTitle>
          <Typography variant="body2" sx={secondary}>
            Choose a term beside each course. Passed courses and qualifying four-credit electives
            count toward coverage, along with applicable approved exit exams.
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
              field?.focus();
            }}
          />
          {ctx.terms.length !== 3 && (
            <Alert severity="info" sx={{ mt: 2 }}>
              Some upcoming terms are missing. Exit-exam requests require Winter, Spring and Summer.
            </Alert>
          )}
        </Panel>

        <Panel aria-labelledby="exit-exam-heading">
          <Box sx={actionRowSx}>
            <SectionTitle id="exit-exam-heading">Exit-exam requests</SectionTitle>
            <Button
              size="small"
              variant="outlined"
              disabled={!!busy}
              onClick={() => {
                setError(null);
                setDialog('exit');
              }}
            >
              Request an exit exam
            </Button>
          </Box>
          {ctx.exitRequests.length === 0 && (
            <Typography variant="body2" sx={secondary}>
              No requests for this student yet.
            </Typography>
          )}
          {ctx.exitRequests.map((request) => (
            <Box key={request._id} sx={{ ...actionRowSx, justifyContent: 'flex-start', mt: 1 }}>
              <Typography variant="mono">
                {courses.get(request.course)?.code ?? 'Course unavailable'}
              </Typography>
              <StatusChip status={request.status} size="small" />
              <Typography variant="body2" sx={{ ...secondary, overflowWrap: 'anywhere' }}>
                {request.responseNote ?? request.reason}
              </Typography>
            </Box>
          ))}
          <TextField
            id="approved-exit-exam"
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            select
            fullWidth
            size="small"
            disabled={!!busy}
            label="Approved exit-exam request"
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
            {ctx.exitRequests
              .filter((request) => request.status === 'APPROVED')
              .map((request) => (
                <MenuItem key={request._id} value={request._id}>
                  {courses.get(request.course)?.code ?? 'Course unavailable'} ·{' '}
                  {labelFor(request.status)}
                </MenuItem>
              ))}
          </TextField>
        </Panel>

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
          <Typography variant="body2" role="status" sx={{ ...secondary, mt: 1.5 }}>
            {dirty ? 'Unsaved changes. Save your draft before submitting.' : 'All changes saved.'}
          </Typography>
          <Box sx={{ ...actionRowSx, mt: 1.5, justifyContent: 'flex-end' }}>
            <Button
              variant="outlined"
              disabled={!!busy}
              loading={busy === 'save'}
              onClick={() =>
                run(
                  'save',
                  async () => {
                    await graduationApi.save(plan._id, {
                      items,
                      terms,
                      exitExamRequest: exitExamRequest || null,
                      version: plan.version,
                    });
                    reload();
                  },
                  'Private draft saved',
                )
              }
            >
              Save draft
            </Button>
            <Button
              variant="contained"
              disabled={!!busy || dirty}
              onClick={() => setDialog('submit')}
            >
              Submit to Coordinator
            </Button>
          </Box>
          <Box sx={{ ...actionRowSx, mt: 2, pt: 1, borderTop: 1, borderColor: 'divider' }}>
            <EarlierVersionsButton plan={plan} size="small" />
            <Button
              size="small"
              color="error"
              disabled={!!busy}
              onClick={() => setDialog('delete')}
            >
              Delete draft
            </Button>
          </Box>
        </Panel>
      </Box>

      <FormDialog
        open={dialog === 'exit'}
        title="Request an exit exam"
        description="For a failed course that cannot be repeated before graduation."
        submitLabel="Request exit exam"
        loading={busy === 'exit'}
        onClose={() => {
          setDialog(null);
          setError(null);
        }}
        onSubmit={async () => {
          if (!exitCourse || !reason.trim()) {
            setError({
              message: 'Choose a failed course and say why it cannot be repeated.',
              fieldErrors: {
                ...(exitCourse ? {} : { course: 'Choose a failed course' }),
                ...(reason.trim() ? {} : { reason: 'Enter a reason' }),
              },
            });
            return;
          }
          const ok = await run(
            'exit',
            async () => {
              await graduationApi.requestExit({
                student: plan.student,
                course: exitCourse,
                terms,
                reason,
              });
              options.reload();
            },
            'Exit-exam request sent',
          );
          if (ok) {
            setExitCourse('');
            setReason('');
          }
        }}
      >
        <TextField
          id="exit-exam-course"
          select
          required
          label="Failed course"
          value={exitCourse}
          onChange={(event) => setExitCourse(event.target.value)}
          error={!!error?.fieldErrors?.course}
          helperText={
            error?.fieldErrors?.course ??
            (candidates.some((c) => failed.has(c._id) && !passed.has(c._id))
              ? undefined
              : 'No failed courses to choose from.')
          }
        >
          {candidates
            .filter((course) => failed.has(course._id) && !passed.has(course._id))
            .map((course) => (
              <MenuItem key={course._id} value={course._id}>
                {course.code} · {course.name}
              </MenuItem>
            ))}
        </TextField>
        <TextField
          id="exit-exam-reason"
          label="Why can this course not be repeated before graduation?"
          multiline
          required
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={!!error?.fieldErrors?.reason}
          helperText={error?.fieldErrors?.reason}
        />
        {dialog === 'exit' && error && <Alert severity="error">{error.message}</Alert>}
      </FormDialog>

      <ConfirmDialog
        open={dialog === 'delete'}
        title="Delete private draft?"
        message="This draft will be permanently deleted."
        confirmLabel="Delete draft"
        destructive
        loading={busy === 'delete'}
        onClose={() => setDialog(null)}
        onConfirm={() =>
          run(
            'delete',
            async () => {
              await graduationApi.remove(plan._id, plan.version);
              navigate('/graduation-plans');
            },
            'Draft deleted',
          )
        }
      />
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
              await graduationApi.submit(plan._id, plan.version);
              reload();
            },
            'Plan submitted',
          )
        }
      />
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
  gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 260px)' },
  alignItems: 'center',
  gap: 1,
  py: 1.25,
  '& + &': { borderTop: 1, borderColor: 'divider' },
};
const disclosureSx = { cursor: 'pointer', fontWeight: 600, py: 0.75 };

function SectionTitle({ id, children }) {
  return (
    <Typography component="h2" variant="h5" id={id}>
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
      actions={<EarlierVersionsButton plan={plan} />}
    >
      <Box sx={{ display: 'grid', gap: 2 }}>
        <Panel aria-label="Student and plan status">
          <PlanIdentity student={plan.studentDetails} plan={plan} />
          <Facts
            sx={{ mt: 2 }}
            items={[
              { label: 'Submitted', value: formatDateTime(plan.submittedAt) },
              { label: 'Graduates after', value: graduation ? termName(graduation) : undefined },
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
