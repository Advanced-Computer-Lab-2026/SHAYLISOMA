import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import Autocomplete, { createFilterOptions } from '@mui/material/Autocomplete';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useAuth } from '../../../hooks/useAuth';
import { formatDate } from '../../../utils/format';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { graduationApi } from '../api';
import { useDebounce } from '../../../hooks/useDebounce';

// REQ-110
// REQ-111
// REQ-112
export default function GraduationPlansPage() {
  const { user } = useAuth();
  return user.role === 'COORDINATOR' ? <SubmittedPlans /> : <AdvisorPlans />;
}

// REQ-110/111/112
function SubmittedPlans() {
  const [params, setParams] = useSearchParams();
  const search = params.get('search') ?? '';
  const debouncedSearch = useDebounce(search);
  const status = params.get('status') ?? '';
  const advisor = params.get('advisor') ?? '';
  const submittedFrom = params.get('submittedFrom') ?? '';
  const submittedTo = params.get('submittedTo') ?? '';
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);
  const plans = useFetch(
    () =>
      graduationApi.list(
        Object.fromEntries(
          Object.entries({
            search: debouncedSearch.trim(),
            status,
            advisor,
            submittedFrom,
            submittedTo,
            page,
          }).filter(([, value]) => value),
        ),
      ),
    [debouncedSearch, status, advisor, submittedFrom, submittedTo, page],
  );
  const advisors = useFetch(() => graduationApi.advisors(), []);
  const submitted = useFetch(() => graduationApi.list({ status: 'SUBMITTED', limit: 1 }), []);
  const accepted = useFetch(() => graduationApi.list({ status: 'ACCEPTED', limit: 1 }), []);
  const filtered = !!(search || status || advisor || submittedFrom || submittedTo);
  const queryString = params.toString();
  const advisorOptions = advisors.data ?? [];

  function change(name, value) {
    const next = new URLSearchParams(params);
    if (name !== 'page') next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: name !== 'page' });
  }

  if (!plans.loading && !plans.error && plans.meta?.page === page) {
    const lastPage = Math.max(1, Math.ceil(plans.meta.total / plans.meta.limit));
    if (page > lastPage) {
      const next = new URLSearchParams(params);
      if (lastPage === 1) next.delete('page');
      else next.set('page', lastPage);
      return <Navigate replace to={{ pathname: '/graduation-plans', search: next.toString() }} />;
    }
  }

  return (
    <PageLayout
      title="Graduation plans"
      subtitle="Review submitted graduation plans and record decisions."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Graduation plans' }]}
      showSearch={false}
      actions={
        <Button component={Link} to="/exit-exams" variant="outlined">
          Exit-exam requests
        </Button>
      }
    >
      <Panel aria-label="Plan counts" sx={{ mb: 2 }}>
        <Facts
          items={[
            {
              label: 'Awaiting review',
              value: submitted.meta?.total ?? (submitted.loading ? 'Loading…' : 'Unavailable'),
            },
            {
              label: 'Accepted',
              value: accepted.meta?.total ?? (accepted.loading ? 'Loading…' : 'Unavailable'),
            },
          ]}
          columns={2}
        />
        {(submitted.error || accepted.error) && (
          <Button
            size="small"
            onClick={() => {
              submitted.reload();
              accepted.reload();
            }}
          >
            Retry counts
          </Button>
        )}
      </Panel>
      <Panel aria-label="Graduation plan list">
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '2fr 1fr 1.5fr' },
          }}
        >
          <TextField
            label="Search plans"
            placeholder="Student ID, Advisor name or GUC email"
            size="small"
            value={search}
            onChange={(event) => change('search', event.target.value)}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <TextField
            select
            label="Status"
            size="small"
            value={status}
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            onChange={(event) => change('status', event.target.value)}
          >
            <MenuItem value="">All statuses</MenuItem>
            <MenuItem value="SUBMITTED">Submitted</MenuItem>
            <MenuItem value="ACCEPTED">Accepted</MenuItem>
          </TextField>
          <TextField
            select
            label="Advisor"
            size="small"
            value={advisor}
            disabled={advisors.loading || !!advisors.error}
            slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
            onChange={(event) => change('advisor', event.target.value)}
          >
            <MenuItem value="">All Advisors</MenuItem>
            {advisor && !advisorOptions.some((item) => item._id === advisor) && (
              <MenuItem value={advisor}>Selected Advisor</MenuItem>
            )}
            {advisorOptions.map((item) => (
              <MenuItem
                key={item._id}
                value={item._id}
                sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
              >
                {item.fullName} · {item.email}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        {advisors.error && (
          <Alert
            severity="error"
            sx={{ mt: 1 }}
            action={<Button onClick={advisors.reload}>Retry Advisors</Button>}
          >
            {advisors.error.message}
          </Alert>
        )}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 1,
            mt: 1,
            alignItems: 'start',
          }}
        >
          <Box
            component="details"
            open={submittedFrom || submittedTo ? true : undefined}
            sx={{ minWidth: 0, flex: 1 }}
          >
            <Typography component="summary" variant="body2" sx={{ cursor: 'pointer', py: 1 }}>
              More filters
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', pb: 1 }}>
              {[
                ['submittedFrom', 'Submitted from (Cairo)', submittedFrom],
                ['submittedTo', 'Submitted to (Cairo)', submittedTo],
              ].map(([field, label, value]) => (
                <TextField
                  key={field}
                  label={label}
                  type="date"
                  size="small"
                  value={value}
                  slotProps={{ inputLabel: { shrink: true } }}
                  onChange={(event) => change(field, event.target.value)}
                  error={!!plans.error?.fieldErrors?.[field]}
                  helperText={plans.error?.fieldErrors?.[field]}
                />
              ))}
            </Box>
          </Box>
          <Button
            size="small"
            disabled={!filtered}
            onClick={() => setParams({}, { replace: true })}
          >
            Clear filters
          </Button>
        </Box>
        {plans.error ? (
          <ErrorState error={plans.error} onRetry={plans.reload} />
        ) : plans.loading || search !== debouncedSearch ? (
          <LoadingState variant="table" rows={5} />
        ) : plans.data.length ? (
          <>
            <Typography variant="body2" role="status" sx={{ color: 'text.secondary', mt: 1 }}>
              {plans.meta.total} {plans.meta.total === 1 ? 'plan' : 'plans'}
            </Typography>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', mt: 1 }}>
              {plans.data.map((plan) => {
                const pending = plan.status === 'SUBMITTED';
                const name = plan.student?.fullName ?? 'Student unavailable';
                return (
                  <Box
                    component="li"
                    key={plan._id}
                    sx={{
                      display: 'grid',
                      gap: 1,
                      alignItems: 'center',
                      py: 1.5,
                      overflowWrap: 'anywhere',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr) auto',
                        lg: '2fr 1.4fr 1fr 1.2fr 90px',
                      },
                      borderTop: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <NameCode name={name} code={plan.student?.studentProfile?.studentId} />
                    <Typography
                      variant="body2"
                      sx={{ color: 'text.secondary', gridColumn: { xs: '1 / -1', lg: 'auto' } }}
                    >
                      {plan.advisor?.fullName ?? 'Advisor unavailable'}
                    </Typography>
                    <Box
                      sx={{
                        gridColumn: { xs: 2, lg: 'auto' },
                        gridRow: { xs: 1, lg: 'auto' },
                        justifySelf: { xs: 'end', lg: 'start' },
                      }}
                    >
                      <StatusChip status={plan.status} size="small" />
                    </Box>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      Submitted {formatDate(plan.submittedAt)}
                    </Typography>
                    <Button
                      component={Link}
                      variant="outlined"
                      size="small"
                      sx={{ justifySelf: 'end' }}
                      to={'/graduation-plans/' + plan._id + (queryString ? '?' + queryString : '')}
                      aria-label={(pending ? 'Review plan for ' : 'View plan for ') + name}
                    >
                      {pending ? 'Review' : 'View'}
                    </Button>
                  </Box>
                );
              })}
            </Box>
          </>
        ) : (
          <EmptyState
            title={filtered ? 'No matching plans' : 'No submitted or accepted plans'}
            description={
              filtered
                ? 'Try changing or clearing the filters.'
                : 'Plans appear when an Advisor submits them for review.'
            }
          />
        )}
        {!plans.loading && !plans.error && plans.meta?.total > plans.meta?.limit && (
          <Pagination
            aria-label="Graduation plan pages"
            count={Math.ceil(plans.meta.total / plans.meta.limit)}
            page={page}
            onChange={(_, value) => change('page', value)}
          />
        )}
      </Panel>
    </PageLayout>
  );
}

// REQ-103/106/110
const advisorStatuses = ['DRAFT', 'SUBMITTED', 'ACCEPTED'];

async function loadPlanCounts() {
  const counts = Object.fromEntries(advisorStatuses.map((status) => [status, 0]));
  let page = 1;
  let meta;
  do {
    const result = await graduationApi.list({ page, limit: 100 });
    for (const plan of result.data) {
      if (Object.hasOwn(counts, plan.status)) counts[plan.status]++;
    }
    meta = result.meta;
    page++;
  } while (meta.page * meta.limit < meta.total);
  return { data: counts };
}

function AdvisorPlans() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const plans = useFetch(() => graduationApi.list(page), [page]);
  const counts = useFetch(loadPlanCounts, []);

  return (
    <PageLayout
      title="Graduation plans"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Graduation plans' }]}
      showSearch={false}
      actions={
        <Button variant="contained" onClick={() => setCreating(true)}>
          New graduation plan
        </Button>
      }
    >
      <Panel aria-label="Plan counts" sx={{ mb: 2, p: { xs: 1.5, sm: 2 } }}>
        {counts.error ? (
          <ErrorState error={counts.error} onRetry={counts.reload} />
        ) : counts.loading ? (
          <LoadingState variant="details" rows={1} />
        ) : (
          <Facts
            items={[
              { label: 'Drafts', value: counts.data.DRAFT },
              { label: 'Submitted', value: counts.data.SUBMITTED },
              { label: 'Accepted', value: counts.data.ACCEPTED },
            ]}
            sx={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}
          />
        )}
      </Panel>

      <Panel aria-label="My graduation plans" sx={{ p: { xs: 1.5, sm: 2 } }}>
        {plans.error ? (
          <ErrorState error={plans.error} onRetry={plans.reload} />
        ) : plans.loading ? (
          <LoadingState variant="table" rows={5} />
        ) : plans.data.length ? (
          <>
            <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
              {plans.data.map((plan) => {
                const draft = plan.status === 'DRAFT';
                const name = plan.student?.fullName ?? 'Unavailable student';
                const dateLabel = draft || !plan.submittedAt ? 'Updated' : 'Submitted';
                return (
                  <Box
                    component="li"
                    key={plan._id}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr) auto',
                        md: 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 96px',
                      },
                      alignItems: 'center',
                      gap: 1,
                      py: 1.5,
                      '& + &': { borderTop: 1, borderColor: 'divider' },
                    }}
                  >
                    <NameCode name={name} code={plan.student?.studentProfile?.studentId} />
                    <Box sx={{ justifySelf: { xs: 'end', md: 'start' } }}>
                      <StatusChip status={plan.status} size="small" />
                    </Box>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {dateLabel}{' '}
                      {formatDate(dateLabel === 'Updated' ? plan.updatedAt : plan.submittedAt)}
                    </Typography>
                    <Button
                      component={Link}
                      to={`/graduation-plans/${plan._id}`}
                      size="small"
                      variant="outlined"
                      sx={{ justifySelf: 'end' }}
                      aria-label={`${draft ? 'Continue' : 'View'} graduation plan for ${name}`}
                    >
                      {draft ? 'Continue' : 'View'}
                    </Button>
                  </Box>
                );
              })}
            </Box>
            {plans.meta.total > plans.meta.limit && (
              <Pagination
                aria-label="Graduation plan pages"
                sx={{ mt: 2 }}
                count={Math.ceil(plans.meta.total / plans.meta.limit)}
                page={page}
                onChange={(_, value) => setPage(value)}
              />
            )}
          </>
        ) : (
          <EmptyState
            title="No graduation plans yet"
            description="Choose New graduation plan to start a private draft for an advising student."
          />
        )}
      </Panel>

      {creating && (
        <CreatePlanDialog
          onClose={() => setCreating(false)}
          onCreated={(id) => navigate(`/graduation-plans/${id}`)}
        />
      )}
    </PageLayout>
  );
}

const studentLabel = (student) =>
  [student.fullName, student.studentProfile?.studentId].filter(Boolean).join(' · ');

const filterStudents = createFilterOptions({
  stringify: studentLabel,
  trim: true,
  ignoreCase: true,
});

async function loadAdvisingStudents() {
  const students = new Map();
  let page = 1;
  let meta;
  do {
    const result = await advisorStudentsApi.list({ page, limit: 100, sort: 'fullName' });
    for (const student of result.data) students.set(student._id, student);
    meta = result.meta;
    page++;
  } while (meta.page * meta.limit < meta.total);
  return { data: [...students.values()] };
}

function CreatePlanDialog({ onClose, onCreated }) {
  const [student, setStudent] = useState(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const students = useFetch(loadAdvisingStudents, []);
  const toast = useToast();
  const canCreate = Boolean(
    student?._id &&
    input === studentLabel(student) &&
    !students.loading &&
    !students.error &&
    !busy,
  );

  async function create(event) {
    event.preventDefault();
    if (!canCreate) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await graduationApi.create({ student: student._id, terms: [], items: [] });
      toast.success('Private draft created');
      onCreated(data._id);
    } catch (err) {
      setError(err);
      toast.error(err);
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      aria-labelledby="create-graduation-plan"
      onClose={busy ? undefined : onClose}
      slotProps={{ paper: { component: 'form', onSubmit: create, noValidate: true } }}
    >
      <DialogTitle id="create-graduation-plan">New graduation plan</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 1.5 }}>
        <DialogContentText variant="body2">
          Choose the advising student for this private draft.
        </DialogContentText>
        {students.error ? (
          <ErrorState error={students.error} onRetry={students.reload} />
        ) : (
          <Autocomplete
            id="graduation-plan-student"
            options={students.data ?? []}
            value={student}
            inputValue={input}
            onInputChange={(_, value) => setInput(value)}
            loading={students.loading}
            disabled={busy}
            size="small"
            getOptionKey={(option) => option._id}
            getOptionLabel={studentLabel}
            isOptionEqualToValue={(option, value) => option._id === value._id}
            filterOptions={filterStudents}
            onChange={(_, option) => {
              setStudent(option);
              setError(null);
            }}
            loadingText="Loading advising students…"
            noOptionsText={
              students.data?.length
                ? 'No matching students found'
                : 'No advising students available'
            }
            slotProps={{ listbox: { sx: { maxHeight: 'min(17rem, 40vh)' } } }}
            renderInput={(params) => (
              <TextField
                {...params}
                autoFocus
                label="Advising student"
                placeholder="Search by student name or ID"
                error={!!error?.fieldErrors?.student}
                helperText={error?.fieldErrors?.student}
              />
            )}
          />
        )}
        {error && <Alert severity="error">{error.message}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy} color="inherit">
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={!canCreate} loading={busy}>
          Create draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
