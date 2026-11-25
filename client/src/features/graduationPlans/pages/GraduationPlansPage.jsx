import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
  PanelTitle,
  PillTabs,
} from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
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

// REQ-103/106/110: preserve the creating Advisor's private draft workspace.
function AdvisorPlans() {
  const [page, setPage] = useState(1);
  const [studentPage, setStudentPage] = useState(1);
  const [student, setStudent] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const plans = useFetch(() => graduationApi.list(page), [page]);
  const students = useFetch(() => advisorStudentsApi.list({ page: studentPage }), [studentPage]);
  const [selectedId, select] = useSelectedPlan(plans.data ?? []);
  async function create() {
    setBusy(true);
    try {
      await graduationApi.create({ student, terms: [], items: [] });
      plans.reload();
      toast.success('Private draft created');
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <PageLayout
      title="Graduation plans"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Graduation plans' }]}
    >
      <Box className="page-fill" sx={twoColumns(430)}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
          <Panel aria-label="New draft">
            <PanelTitle>New private draft</PanelTitle>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: -0.75, mb: 1.25 }}>
              Drafts are private. Save your work, then submit when all academic checks pass.
            </Typography>
            {students.error && (
              <Alert severity="error" sx={{ mb: 1 }}>
                {students.error.message}
              </Alert>
            )}
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField
                select
                size="small"
                label="Advising student"
                value={student}
                onChange={(e) => setStudent(e.target.value)}
                sx={{ flex: 1, minWidth: 0 }}
              >
                {(students.data ?? []).map((s) => (
                  <MenuItem key={s._id} value={s._id}>
                    {s.studentProfile.studentId} · {s.fullName}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="contained"
                disabled={!student || busy}
                loading={busy}
                onClick={create}
              >
                Create draft
              </Button>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.75 }}>
              <Button
                size="small"
                variant="text"
                disabled={studentPage === 1}
                onClick={() => setStudentPage(studentPage - 1)}
              >
                Previous students
              </Button>
              <Button
                size="small"
                variant="text"
                disabled={
                  !students.meta || studentPage * students.meta.limit >= students.meta.total
                }
                onClick={() => setStudentPage(studentPage + 1)}
              >
                More students
              </Button>
            </Box>
          </Panel>
          <Panel flush aria-label="My graduation plans" sx={{ flex: 1, minHeight: 0 }}>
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
              emptyTitle="No graduation plans yet"
              emptyDescription="Pick an advising student above and create a private draft."
              columns={[
                { field: 'student', headerName: 'Student', render: (r) => studentCell(r, false) },
                {
                  field: 'updatedAt',
                  headerName: 'Updated',
                  render: (r) => (
                    <Typography variant="mono" sx={{ fontSize: 13, color: 'text.secondary' }}>
                      {formatDate(r.updatedAt)}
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
        </Box>
        <PlanPreview
          planId={selectedId}
          isCoordinator={false}
          action={(plan) => (
            <Button
              size="small"
              variant={plan.status === 'DRAFT' ? 'contained' : 'outlined'}
              component={Link}
              to={`/graduation-plans/${plan._id}`}
            >
              {plan.status === 'DRAFT' ? 'Edit draft' : 'Open plan'}
            </Button>
          )}
        />
      </Box>
    </PageLayout>
  );
}
