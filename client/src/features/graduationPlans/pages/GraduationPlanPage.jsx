import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import { InkNumber, InkPanel, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { labelFor } from '../../../constants/labels';
import { monoFamily, palette } from '../../../theme/tokens';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';
import { useAuth } from '../../../hooks/useAuth';
import PlanReview, {
  EarlierVersionsButton,
  PlanCourse,
  TermColumn,
} from '../components/PlanReview';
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

  if (studentView || user.role === 'COORDINATOR' || state.data.status !== 'DRAFT')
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

// `ok` true: green check; false: gold "!"; null: a plain fact (grey dot)
function CheckLine({ ok, children, end }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        py: 1,
        fontSize: 14,
        borderTop: '1px solid rgba(255,255,255,.1)',
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 18,
          height: 18,
          flexShrink: 0,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 12,
          fontWeight: 700,
          bgcolor: ok === null ? 'rgba(255,255,255,.25)' : ok ? '#30D158' : palette.ember[500],
          color: palette.ink[900],
        }}
      >
        {ok === null ? '' : ok ? '✓' : '!'}
      </Box>
      <Box sx={{ flex: 1 }}>{children}</Box>
      {end && (
        <Box component="b" sx={{ fontWeight: 600 }}>
          {end}
        </Box>
      )}
    </Box>
  );
}

// The Advisor's private draft: summary and unplaced courses on the left, the terms on the right.
// Courses are added to a term from that term's column and removed from their chip; nothing is
// stored until "Save draft".
function Editor({ plan, reload, title, breadcrumbs }) {
  const [scope, shake] = useShake();
  const options = useFetch(() => graduationApi.options(plan.student), [plan.student]);
  const [items, setItems] = useState(plan.items);
  const [exitExamRequest, setExit] = useState(plan.exitExamRequest ?? '');
  const [reason, setReason] = useState('');
  const [exitCourse, setExitCourse] = useState('');
  const [exitOpen, setExitOpen] = useState(false);
  const [placing, setPlacing] = useState(null); // { anchor, courseId } for "Not placed yet"
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();
  const ctx = options.data;
  const editable = plan.status === 'DRAFT';
  const dirty =
    JSON.stringify(items) !== JSON.stringify(plan.items) ||
    exitExamRequest !== (plan.exitExamRequest ?? '');

  async function run(action, success) {
    setBusy(true);
    setError(null);
    try {
      await action();
      toast.success(success);
      setConfirm(null);
      return true;
    } catch (e) {
      shake();
      setError(e);
      toast.error(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  const actions = (
    <>
      <StatusChip
        status={plan.status}
        label={`${labelFor(plan.status)} · version ${plan.version}`}
      />
      <EarlierVersionsButton plan={plan} />
      {editable && ctx && (
        <>
          <Button
            variant="outlined"
            color="error"
            disabled={busy}
            onClick={() => setConfirm('delete')}
          >
            Delete draft
          </Button>
          <Button
            variant={dirty ? 'contained' : 'outlined'}
            disabled={busy}
            loading={busy && !confirm}
            onClick={() =>
              run(async () => {
                await graduationApi.save(plan._id, {
                  items,
                  terms: ctx.terms.map((t) => t._id),
                  exitExamRequest: exitExamRequest || null,
                  version: plan.version,
                });
                reload();
              }, 'Private draft saved')
            }
          >
            Save draft
          </Button>
          <Button
            variant={dirty ? 'outlined' : 'contained'}
            disabled={busy || dirty}
            onClick={() => setConfirm('submit')}
          >
            Submit to the coordinator
          </Button>
        </>
      )}
    </>
  );

  if (options.loading || options.error)
    return (
      <PageLayout title={title} breadcrumbs={breadcrumbs} showSearch={false} actions={actions}>
        {options.loading ? (
          <LoadingState variant="details" />
        ) : (
          <ErrorState error={options.error} onRetry={options.reload} />
        )}
      </PageLayout>
    );

  const passed = new Set(
    (ctx?.results ?? []).filter((r) => r.status === 'PASSED').map((r) => r.course),
  );
  const failed = new Set(
    (ctx?.results ?? []).filter((r) => r.status === 'FAILED').map((r) => r.course),
  );
  const candidates = (ctx?.courses ?? []).filter((c) => !passed.has(c._id));
  const courseOf = (courseId) => ctx.courses.find((c) => c._id === courseId);
  const requiredLeft = candidates.filter((c) => ctx.requiredCodes.includes(c.code));
  const unplaced = requiredLeft.filter((c) => !items.some((i) => i.course === c._id));
  const failedCandidates = candidates.filter((c) =>
    ctx.results.some((r) => r.course === c._id && r.status === 'FAILED'),
  );
  const hours = (list) => list.reduce((sum, i) => sum + (courseOf(i.course)?.creditHours ?? 0), 0);
  const lastUsed = [...ctx.terms].reverse().find((t) => items.some((i) => i.term === t._id));
  const electives = items.filter((i) => courseOf(i.course)?.type === 'ELECTIVE').length;
  const offered = (courseId, termId) =>
    ctx.offerings.some((o) => o.course === courseId && o.term === termId);
  const add = (courseId, termId) =>
    setItems((current) => [...current, { course: courseId, term: termId }]);
  const approvedExits = ctx.exitRequests.filter(
    (r) => r.status === 'APPROVED' || r._id === exitExamRequest,
  );

  return (
    <PageLayout title={title} breadcrumbs={breadcrumbs} showSearch={false} actions={actions}>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error.message}
          {error.errors?.map((e, i) => (
            <div key={i}>{e.message}</div>
          ))}
        </Alert>
      )}
      <Box
        ref={scope}
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: '300px minmax(0, 1fr)' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
          <InkPanel aria-label="Plan summary">
            <InkNumber
              label="Graduates after"
              value={
                <Box component="span" sx={{ fontSize: 26 }}>
                  {lastUsed ? termName(lastUsed) : 'Not planned yet'}
                </Box>
              }
            />
            <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mb: 1 }}>
              {ctx.student.fullName} · {ctx.student.studentProfile.studentId} · {items.length}{' '}
              courses · {hours(items)} hours planned
            </Typography>
            <CheckLine
              ok={!unplaced.length}
              end={`${requiredLeft.length - unplaced.length} of ${requiredLeft.length}`}
            >
              Remaining required courses placed
            </CheckLine>
            <CheckLine ok={null} end={`${electives} · ${ctx.electiveSlots ?? 4} needed`}>
              Electives in the plan
            </CheckLine>
            {ctx.terms.length !== 3 && (
              <CheckLine ok={false}>
                The next Winter, Spring and Summer terms are not all configured. Exit-exam
                eligibility requires all three.
              </CheckLine>
            )}
            {dirty && (
              <CheckLine ok={false}>
                Unsaved changes. Save before submitting; reloading discards them.
              </CheckLine>
            )}
          </InkPanel>

          <Panel sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
              Not placed yet
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 1 }}>
              {unplaced.length
                ? 'Required courses still to place. Pick one to put it in a term.'
                : 'All named curriculum courses are passed or placed.'}
            </Typography>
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
              {unplaced.map((c) => (
                <ButtonBase
                  key={c._id}
                  disabled={!editable || busy}
                  onClick={(event) => setPlacing({ anchor: event.currentTarget, courseId: c._id })}
                  aria-haspopup="menu"
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 1,
                    px: 1.25,
                    py: 0.875,
                    borderRadius: '12px',
                    fontFamily: 'inherit',
                    fontSize: 13.5,
                    textAlign: 'left',
                    bgcolor: '#FFFFFF',
                    border: failed.has(c._id)
                      ? `1.5px solid ${palette.accent[600]}`
                      : '1.5px solid rgba(17,17,17,.08)',
                    '&:hover': { borderColor: palette.ink[900] },
                  }}
                >
                  <span>{c.name}</span>
                  <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12 }}>
                    {c.code}
                  </Box>
                </ButtonBase>
              ))}

              <Box sx={{ mt: 'auto', pt: 1.25, borderTop: rowRule }}>
                <Box
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Typography sx={{ fontSize: 14, fontWeight: 600 }}>Exit-exam requests</Typography>
                  {editable && (
                    <Button size="small" variant="outlined" onClick={() => setExitOpen(true)}>
                      Request an exit exam
                    </Button>
                  )}
                </Box>
                {ctx.exitRequests.length === 0 && (
                  <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
                    None yet.
                  </Typography>
                )}
                {ctx.exitRequests.map((r) => (
                  <Box
                    key={r._id}
                    sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.75, fontSize: 13 }}
                  >
                    <Box component="span" sx={{ fontFamily: monoFamily }}>
                      {courseOf(r.course)?.code}
                    </Box>
                    <StatusChip status={r.status} size="small" />
                    <Box
                      component="span"
                      title={r.responseNote ?? r.reason}
                      sx={{
                        color: 'text.secondary',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        minWidth: 0,
                      }}
                    >
                      {r.responseNote ?? r.reason}
                    </Box>
                  </Box>
                ))}
                <TextField
                  select
                  fullWidth
                  size="small"
                  disabled={!editable || busy}
                  label="Approved exit-exam request"
                  value={exitExamRequest}
                  onChange={(e) => setExit(e.target.value)}
                  sx={{ mt: 1.5 }}
                >
                  <MenuItem value="">None</MenuItem>
                  {approvedExits.map((r) => (
                    <MenuItem key={r._id} value={r._id}>
                      {courseOf(r.course)?.code} · {labelFor(r.status)}
                    </MenuItem>
                  ))}
                </TextField>
              </Box>
            </Box>
          </Panel>
        </Box>

        <Panel sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, gap: 1.25 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 2,
              flexWrap: 'wrap',
            }}
          >
            <Typography component="h2" sx={{ fontSize: 17, fontWeight: 600 }}>
              Remaining courses, term by term
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              Red outline = repeating a failed course
            </Typography>
          </Box>
          <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: -0.75 }}>
            Complete every required curriculum course and four distinct electives. Earlier planned
            terms may satisfy prerequisite order; courses in progress do not count as passed.
            Planning does not register courses.
          </Typography>
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gap: 1.5,
              gridTemplateColumns: {
                xs: '1fr',
                md: `repeat(${Math.max(1, ctx.terms.length)}, minmax(0, 1fr))`,
              },
              gridTemplateRows: { md: 'minmax(0, 1fr)' },
            }}
          >
            {ctx.terms.map((t) => {
              const termItems = items.filter((i) => i.term === t._id);
              const last = lastUsed?._id === t._id;
              // The current term is the ink column (as on the board); the last one is graduation
              const now = Boolean(t.isCurrent);
              return (
                <TermColumn
                  key={t._id}
                  dark={now}
                  title={termName(t)}
                  chip={
                    <>
                      {now && (
                        <Box
                          component="span"
                          sx={{
                            px: 1.25,
                            py: 0.25,
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: 600,
                            bgcolor: palette.ember[500],
                            color: palette.ink[900],
                          }}
                        >
                          Now
                        </Box>
                      )}
                      {last && <StatusChip status="APPROVED" label="Graduation" size="small" />}
                    </>
                  }
                  sub={`${termItems.length} course${termItems.length === 1 ? '' : 's'} · ${hours(termItems)} hrs`}
                  footer={
                    editable && (
                      <TextField
                        select
                        size="small"
                        value=""
                        disabled={busy}
                        label="Add a course"
                        onChange={(e) => e.target.value && add(e.target.value, t._id)}
                        sx={
                          now
                            ? {
                                '& .MuiInputBase-root': { bgcolor: '#FFFFFF' },
                                '& .MuiInputLabel-root:not(.MuiInputLabel-shrink)': {
                                  color: 'text.secondary',
                                },
                              }
                            : undefined
                        }
                      >
                        {candidates
                          .filter((c) => !items.some((i) => i.course === c._id))
                          .map((c) => (
                            <MenuItem key={c._id} value={c._id}>
                              {c.code} · {c.name} · {c.creditHours} hours · {labelFor(c.type)}
                              {offered(c._id, t._id) ? ' · Published' : ' · No published offering'}
                            </MenuItem>
                          ))}
                      </TextField>
                    )
                  }
                >
                  {termItems.length ? (
                    termItems.map((item) => {
                      const course = courseOf(item.course);
                      return (
                        <PlanCourse
                          key={item.course}
                          dark={now}
                          name={course?.name}
                          code={course?.code ?? item.course}
                          repeat={failed.has(item.course)}
                          onRemove={
                            editable && !busy
                              ? () => setItems(items.filter((i) => i.course !== item.course))
                              : undefined
                          }
                          removeLabel={`Remove ${course?.code ?? 'course'} from ${termName(t)}`}
                        />
                      );
                    })
                  ) : (
                    <Typography sx={{ fontSize: 13, opacity: 0.7 }}>
                      No courses in this term yet.
                    </Typography>
                  )}
                </TermColumn>
              );
            })}
          </Box>
        </Panel>
      </Box>

      <Menu anchorEl={placing?.anchor} open={Boolean(placing)} onClose={() => setPlacing(null)}>
        {ctx.terms.map((t) => (
          <MenuItem
            key={t._id}
            onClick={() => {
              add(placing.courseId, t._id);
              setPlacing(null);
            }}
          >
            Add to {termName(t)}
            {placing && offered(placing.courseId, t._id)
              ? ' · Published'
              : ' · No published offering'}
          </MenuItem>
        ))}
      </Menu>

      <FormDialog
        open={exitOpen}
        title="Request an exit exam"
        submitLabel="Request exit exam"
        loading={busy}
        onClose={() => setExitOpen(false)}
        onSubmit={async () => {
          if (!exitCourse || !reason.trim()) {
            setError({
              message: 'Choose a failed course and say why it cannot be repeated.',
              fieldErrors: reason.trim() ? {} : { reason: 'Enter a reason' },
            });
            return;
          }
          const ok = await run(async () => {
            await graduationApi.requestExit({
              student: plan.student,
              course: exitCourse,
              terms: ctx.terms.map((t) => t._id),
              reason,
            });
            options.reload();
          }, 'Exit-exam request sent');
          if (ok) {
            setExitOpen(false);
            setExitCourse('');
            setReason('');
          }
        }}
        description="For a failed course that cannot be repeated before graduation."
      >
        <TextField
          select
          label="Failed course"
          value={exitCourse}
          onChange={(e) => setExitCourse(e.target.value)}
          helperText={failedCandidates.length ? undefined : 'No failed courses to choose from.'}
        >
          {failedCandidates.map((c) => (
            <MenuItem key={c._id} value={c._id}>
              {c.code} · {c.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Why can this course not be repeated before graduation?"
          multiline
          minRows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={!!error?.fieldErrors?.reason}
          helperText={error?.fieldErrors?.reason}
        />
        {error?.message && exitOpen && <Alert severity="error">{error.message}</Alert>}
      </FormDialog>

      <ConfirmDialog
        open={!!confirm}
        title={confirm === 'delete' ? 'Delete private draft?' : 'Submit graduation plan?'}
        message={
          confirm === 'delete'
            ? 'This draft will be permanently deleted.'
            : 'The saved plan will become read-only pending Coordinator review.'
        }
        confirmLabel={confirm === 'delete' ? 'Delete' : 'Submit'}
        destructive={confirm === 'delete'}
        loading={busy}
        onClose={() => setConfirm(null)}
        onConfirm={() =>
          run(
            async () => {
              if (confirm === 'delete') {
                await graduationApi.remove(plan._id, plan.version);
                navigate('/graduation-plans');
              } else {
                await graduationApi.submit(plan._id, plan.version);
                reload();
              }
            },
            confirm === 'delete' ? 'Draft deleted' : 'Plan submitted',
          )
        }
      />
    </PageLayout>
  );
}
