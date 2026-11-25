import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FilterBar from '../../../components/common/FilterBar';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import {
  BarSlot,
  NameCode,
  Panel,
  PanelBar,
  Facts,
  PillTabs,
} from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import EmptyState from '../../../components/common/EmptyState';
import FormDialog from '../../../components/common/FormDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useAuth } from '../../../hooks/useAuth';
import { labelFor } from '../../../constants/labels';
import { formatDate } from '../../../utils/format';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { graduationApi } from '../api';
import PlanReview from '../components/PlanReview';

// REQ-110
// REQ-111
// REQ-112
export default function GraduationPlansPage() {
  const { user } = useAuth();
  return user.role === 'COORDINATOR' ? <SubmittedPlans /> : <AdvisorPlans />;
}

// The plan picked in the list (kept in the URL), else the first row
function useSelectedPlan(rows) {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('plan') ?? '';
  const selectedId = (rows.some((row) => row._id === wanted) && wanted) || rows[0]?._id || '';
  const select = (id) => {
    const next = new URLSearchParams(params);
    next.set('plan', id);
    setParams(next, { replace: true });
  };
  return [selectedId, select];
}

// The selected plan beside the list
function PlanPreview({ planId, isCoordinator, onDecided, action }) {
  const plan = useFetch(
    () => (planId ? graduationApi.get(planId) : Promise.resolve({ data: null })),
    [planId],
  );
  if (!planId)
    return (
      <Panel sx={{ alignSelf: 'start' }}>
        <Typography sx={{ color: 'text.secondary' }}>Pick a plan on the left to see it.</Typography>
      </Panel>
    );
  if (plan.error)
    return (
      <Panel>
        <ErrorState error={plan.error} onRetry={plan.reload} />
      </Panel>
    );
  // No plan in hand yet: the first render after a plan is picked comes before the request
  // starts, so `loading` alone cannot be trusted here
  if (!plan.data) return <LoadingState variant="details" rows={5} />;
  return (
    <PlanReview
      key={`${planId}-${plan.data.version}`}
      plan={plan.data}
      isCoordinator={isCoordinator}
      reload={plan.reload}
      onDecided={() => {
        plan.reload();
        onDecided?.();
      }}
      action={action?.(plan.data)}
    />
  );
}

const twoColumns = (left) => ({
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: '1fr', lg: `${left}px minmax(0, 1fr)` },
  gridTemplateRows: { lg: 'minmax(0, 1fr)' },
});

function studentCell(r, showAdvisor) {
  return (
    <NameCode
      name={r.student?.fullName ?? 'Unavailable'}
      code={[
        r.student?.studentProfile?.studentId,
        `v${r.version}`,
        showAdvisor ? r.advisor?.fullName : null,
      ]
        .filter(Boolean)
        .join(' · ')}
    />
  );
}

// REQ-110/111/112: filters are sent together and pagination resets when they change.
function SubmittedPlans() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    advisor: '',
    submittedFrom: '',
    submittedTo: '',
  });
  const [page, setPage] = useState(1);
  const query = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
  const plans = useFetch(() => graduationApi.list({ ...query, page }), [filters, page]);
  const advisors = useFetch(() => graduationApi.advisors(), []);
  // Only the count, for the Exit exams tab
  const exits = useFetch(() => graduationApi.exits(1), []);
  const [selectedId, select] = useSelectedPlan(plans.data ?? []);
  function change(next) {
    setFilters(next);
    setPage(1);
  }
  return (
    <PageLayout
      title="Graduation plans and exit exams"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Graduation plans' }]}
      showSearch={false}
      actions={
        <>
          <PillTabs
            label="Graduation views"
            value="plans"
            onChange={(tab) => tab === 'exits' && navigate('/exit-exams')}
            items={[
              { value: 'plans', label: 'Plans', count: plans.meta?.total },
              { value: 'exits', label: 'Exit exams', count: exits.meta?.total },
            ]}
          />
          <BarSlot sx={{ width: { xs: '100%', md: 340 } }}>
            <FilterBar
              values={filters}
              onChange={change}
              searchPlaceholder="Student ID, Advisor name or GUC email"
            />
          </BarSlot>
        </>
      }
    >
      {advisors.error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {advisors.error.message}
          <Button onClick={advisors.reload}>Retry Advisors</Button>
        </Alert>
      )}
      <Box className="page-fill" sx={twoColumns(430)}>
        <Panel flush aria-label="Submitted plans" sx={{ minHeight: { xs: 360, lg: 0 } }}>
          <PanelBar>
            <BarSlot>
              <FilterBar
                showSearch={false}
                values={filters}
                onChange={change}
                filters={[
                  {
                    name: 'status',
                    label: 'Status',
                    minWidth: 120,
                    options: ['SUBMITTED', 'ACCEPTED'].map((value) => ({
                      value,
                      label: labelFor(value),
                    })),
                  },
                  {
                    name: 'advisor',
                    label: 'Advisor',
                    minWidth: 120,
                    options: (advisors.data ?? []).map((a) => ({
                      value: a._id,
                      label: `${a.fullName} · ${a.email}`,
                    })),
                  },
                ]}
                actionFilterNames={['submittedFrom', 'submittedTo']}
                actions={['submittedFrom', 'submittedTo'].map((name) => (
                  <TextField
                    key={name}
                    size="small"
                    type="date"
                    label={
                      name === 'submittedFrom' ? 'Submitted from (Cairo)' : 'Submitted to (Cairo)'
                    }
                    value={filters[name]}
                    error={!!plans.error?.fieldErrors?.[name]}
                    helperText={plans.error?.fieldErrors?.[name]}
                    onChange={(e) => change({ ...filters, [name]: e.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ width: 170 }}
                  />
                ))}
              />
            </BarSlot>
          </PanelBar>
          <DenseTable
            rows={plans.data ?? []}
            loading={plans.loading}
            error={plans.error}
            onRetry={plans.reload}
            total={plans.meta?.total}
            page={page}
            onPageChange={setPage}
            serverPageSize={plans.meta?.limit ?? 20}
            onRowClick={(r) => select(r._id)}
            selectedId={selectedId}
            emptyTitle="No submitted plans"
            emptyDescription="Try changing or clearing the filters."
            columns={[
              { field: 'student', headerName: 'Student', render: (r) => studentCell(r, true) },
              {
                field: 'submittedAt',
                headerName: 'Submitted',
                render: (r) => (
                  <Typography variant="mono" sx={{ fontSize: 13, color: 'text.secondary' }}>
                    {formatDate(r.submittedAt)}
                  </Typography>
                ),
              },
              {
                field: 'status',
                headerName: 'Status',
                align: 'right',
                render: (r) => <StatusChip status={r.status} size="small" />,
              },
            ]}
          />
        </Panel>
        <PlanPreview
          planId={selectedId}
          isCoordinator
          onDecided={plans.reload}
          action={(plan) => (
            <Button
              size="small"
              variant="outlined"
              component={Link}
              to={`/graduation-plans/${plan._id}`}
            >
              Open plan
            </Button>
          )}
        />
      </Box>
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
      <Panel aria-label="Plan counts" sx={{ mb: 2 }}>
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

      <Panel aria-label="My graduation plans">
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
                      aria-label={` graduation plan for `}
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

function CreatePlanDialog({ onClose, onCreated }) {
  const [page, setPage] = useState(1);
  const [student, setStudent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const students = useFetch(() => advisorStudentsApi.list({ page }), [page]);
  const toast = useToast();

  async function create() {
    if (students.loading || students.error) return;
    if (!student) {
      setError({ fieldErrors: { student: 'Choose an advising student' } });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { data } = await graduationApi.create({ student, terms: [], items: [] });
      toast.success('Private draft created');
      onCreated(data._id);
    } catch (err) {
      setError(err);
      toast.error(err);
      setBusy(false);
    }
  }

  function changePage(next) {
    setStudent('');
    setPage(next);
  }

  return (
    <FormDialog
      open
      title="New graduation plan"
      description="Choose the advising student for this private draft."
      submitLabel="Create draft"
      loading={busy}
      onSubmit={create}
      onClose={onClose}
    >
      {students.error ? (
        <ErrorState error={students.error} onRetry={students.reload} />
      ) : students.loading ? (
        <LoadingState variant="details" rows={1} />
      ) : students.data.length ? (
        <TextField
          id="graduation-plan-student"
          select
          required
          fullWidth
          label="Advising student"
          value={student}
          disabled={busy}
          error={!!error?.fieldErrors?.student}
          helperText={error?.fieldErrors?.student ?? 'Select a student to create the draft.'}
          onChange={(event) => setStudent(event.target.value)}
        >
          {students.data.map((s) => (
            <MenuItem key={s._id} value={s._id}>
              {s.studentProfile.studentId} · {s.fullName}
            </MenuItem>
          ))}
        </TextField>
      ) : (
        <EmptyState title="No advising students available" />
      )}
      {students.meta?.total > students.meta?.limit && (
        <Pagination
          aria-label="Advising student pages"
          count={Math.ceil(students.meta.total / students.meta.limit)}
          page={page}
          disabled={busy || students.loading}
          onChange={(_, value) => changePage(value)}
        />
      )}
      {error?.message && <Alert severity="error">{error.message}</Alert>}
    </FormDialog>
  );
}
