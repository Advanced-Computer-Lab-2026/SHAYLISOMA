import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import {
  Alert,
  Button,
  Card,
  CardContent,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { labelFor } from '../../../constants/labels';
import { graduationApi } from '../api';
import { useShake } from '../../../motion';
import { useAuth } from '../../../hooks/useAuth';
import PlanReview, { PlanHistory } from '../components/PlanReview';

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
  return (
    <PageLayout
      title={studentView ? 'My graduation plan' : 'Graduation plan'}
      breadcrumbs={[
        {
          label: studentView ? 'My graduation plans' : 'Graduation plans',
          to: studentView ? '/my-graduation-plans' : '/graduation-plans',
        },
        { label: 'Plan' },
      ]}
    >
      {state.loading ? (
        <LoadingState variant="details" />
      ) : state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : studentView || user.role === 'COORDINATOR' || state.data.status !== 'DRAFT' ? (
        <PlanReview
          key={`${id}-${state.data.version}`}
          plan={state.data}
          isCoordinator={user.role === 'COORDINATOR'}
          reload={state.reload}
        />
      ) : (
        <Stack spacing={2}>
          <PlanHistory plan={state.data} />
          <Editor key={`${id}-${state.data.version}`} plan={state.data} reload={state.reload} />
        </Stack>
      )}
    </PageLayout>
  );
}

function Editor({ plan, reload }) {
  const [scope, shake] = useShake();
  const options = useFetch(() => graduationApi.options(plan.student), [plan.student]);
  const [items, setItems] = useState(plan.items);
  const [exitExamRequest, setExit] = useState(plan.exitExamRequest ?? '');
  const [course, setCourse] = useState('');
  const [term, setTerm] = useState('');
  const [reason, setReason] = useState('');
  const [exitCourse, setExitCourse] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();
  const ctx = options.data;
  const editable = plan.status === 'DRAFT';
  const passed = new Set(
    (ctx?.results ?? []).filter((r) => r.status === 'PASSED').map((r) => r.course),
  );
  const candidates = (ctx?.courses ?? []).filter((c) => !passed.has(c._id));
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
    } catch (e) {
      shake();
      setError(e);
      toast.error(e);
    } finally {
      setBusy(false);
    }
  }
  if (options.loading) return <LoadingState variant="details" />;
  if (options.error) return <ErrorState error={options.error} onRetry={options.reload} />;
  const termLabel = (id) => {
    const t = ctx.terms.find((t) => t._id === id);
    return t ? `${labelFor(t.season)} ${t.academicYear}` : id;
  };
  return (
    <Stack ref={scope} spacing={2}>
      <Typography variant="h6">
        {ctx.student.fullName} · {ctx.student.studentProfile.studentId} · {labelFor(plan.status)} ·
        version {plan.version}
      </Typography>
      {ctx.terms.length !== 3 && (
        <Alert severity="warning">
          The next Winter, Spring and Summer terms are not all configured. Use existing terms only.
          Exit-exam eligibility requires all three to establish that no repeat is available.
        </Alert>
      )}
      <Alert severity="info">
        Complete every required curriculum course and four distinct electives. Earlier planned terms
        may satisfy prerequisite order; courses in progress do not count as passed. Planning does
        not register courses.
      </Alert>
      {error && (
        <Alert severity="error">
          {error.message}
          {error.errors?.map((e, i) => (
            <div key={i}>{e.message}</div>
          ))}
        </Alert>
      )}
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">Remaining courses and terms</Typography>
            <Typography variant="body2">
              {candidates
                .filter((c) => ctx.requiredCodes.includes(c.code))
                .map((c) => c.code)
                .join(', ') || 'All named curriculum courses are passed.'}
            </Typography>
            {editable && (
              <Stack direction="row" spacing={2} sx={{ flexWrap: 'wrap', gap: 1 }}>
                <TextField
                  select
                  label="Course"
                  value={course}
                  onChange={(e) => setCourse(e.target.value)}
                  helperText="Select a term, then click Add course before saving."
                  sx={{ minWidth: 300 }}
                >
                  <MenuItem value="">Choose a course</MenuItem>
                  {candidates
                    .filter((c) => !items.some((i) => i.course === c._id))
                    .map((c) => (
                      <MenuItem key={c._id} value={c._id}>
                        {c.code} · {c.name} · {c.creditHours} hours · {labelFor(c.type)}
                      </MenuItem>
                    ))}
                </TextField>
                <TextField
                  select
                  label="Term"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  sx={{ minWidth: 220 }}
                >
                  {ctx.terms.map((t) => (
                    <MenuItem key={t._id} value={t._id}>
                      {termLabel(t._id)}
                      {ctx.offerings.some((o) => o.course === course && o.term === t._id)
                        ? ' · Published'
                        : ' · No published offering'}
                    </MenuItem>
                  ))}
                </TextField>
                <Button
                  disabled={!course || !term || busy}
                  onClick={() => {
                    setItems((current) => [...current, { course, term }]);
                    setCourse('');
                  }}
                >
                  Add course
                </Button>
              </Stack>
            )}
            {items.map((item) => (
              <Stack key={item.course} direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Typography>
                  {ctx.courses.find((c) => c._id === item.course)?.code ?? item.course} ·{' '}
                  {termLabel(item.term)}
                </Typography>
                {editable && (
                  <Button
                    disabled={busy}
                    onClick={() => setItems(items.filter((i) => i.course !== item.course))}
                  >
                    Remove
                  </Button>
                )}
              </Stack>
            ))}
            {ctx.terms.map((t) => (
              <Typography key={t._id} variant="body2">
                {termLabel(t._id)}:{' '}
                {items
                  .filter((i) => i.term === t._id)
                  .reduce(
                    (sum, i) =>
                      sum + (ctx.courses.find((c) => c._id === i.course)?.creditHours ?? 0),
                    0,
                  )}{' '}
                hours
              </Typography>
            ))}
            <TextField
              select
              disabled={!editable || busy}
              label="Approved exit-exam request"
              value={exitExamRequest}
              onChange={(e) => setExit(e.target.value)}
            >
              <MenuItem value="">None</MenuItem>
              {ctx.exitRequests
                .filter((r) => r.status === 'APPROVED' || r._id === exitExamRequest)
                .map((r) => (
                  <MenuItem key={r._id} value={r._id}>
                    {ctx.courses.find((c) => c._id === r.course)?.code} · {labelFor(r.status)}
                  </MenuItem>
                ))}
            </TextField>
            {editable && (
              <Stack direction="row" spacing={2}>
                <Button
                  variant="contained"
                  disabled={busy || !!course}
                  loading={busy}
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
                <Button disabled={busy || dirty} onClick={() => setConfirm('submit')}>
                  Submit saved plan
                </Button>
                <Button disabled={busy} onClick={() => setConfirm('delete')}>
                  Delete draft
                </Button>
              </Stack>
            )}
            {dirty && (
              <Typography variant="body2">
                Save changes before submitting. Reloading discards unsaved changes.
              </Typography>
            )}
            {editable && course && (
              <Typography variant="body2">
                This course has not been added. Select a term and click Add course, or clear the
                course selection before saving.
              </Typography>
            )}
          </Stack>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">Exit-exam requests</Typography>
            {ctx.exitRequests.map((r) => (
              <Typography key={r._id}>
                {ctx.courses.find((c) => c._id === r.course)?.code} · {labelFor(r.status)} ·{' '}
                {r.responseNote ?? r.reason}
              </Typography>
            ))}
            {editable && (
              <>
                <TextField
                  select
                  label="Failed course"
                  value={exitCourse}
                  onChange={(e) => setExitCourse(e.target.value)}
                >
                  {candidates
                    .filter((c) =>
                      ctx.results.some((r) => r.course === c._id && r.status === 'FAILED'),
                    )
                    .map((c) => (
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
                <Button
                  disabled={busy || !exitCourse || !reason.trim()}
                  loading={busy}
                  onClick={() =>
                    run(async () => {
                      await graduationApi.requestExit({
                        student: plan.student,
                        course: exitCourse,
                        terms: ctx.terms.map((t) => t._id),
                        reason,
                      });
                      options.reload();
                    }, 'Exit-exam request sent')
                  }
                >
                  Request exit exam
                </Button>
              </>
            )}
          </Stack>
        </CardContent>
      </Card>
      <Button component={Link} to="/graduation-plans">
        Back to graduation plans
      </Button>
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
    </Stack>
  );
}
