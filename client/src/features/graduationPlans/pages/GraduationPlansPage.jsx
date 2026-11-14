import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import FilterBar from '../../../components/common/FilterBar';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useAuth } from '../../../hooks/useAuth';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { graduationApi } from '../api';

// REQ-110
// REQ-111
// REQ-112
export default function GraduationPlansPage() {
  const { user } = useAuth();
  return user.role === 'COORDINATOR' ? <SubmittedPlans /> : <AdvisorPlans />;
}

// REQ-110/111/112: filters are sent together and pagination resets when they change.
function SubmittedPlans() {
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
  function change(next) {
    setFilters(next);
    setPage(1);
  }
  return (
    <PageLayout
      title="Graduation plans"
      subtitle="Review submitted plans. Private Advisor drafts are excluded."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Graduation plans' }]}
    >
      <Stack spacing={2}>
        {advisors.error && (
          <Alert severity="error">
            {advisors.error.message}
            <Button onClick={advisors.reload}>Retry Advisors</Button>
          </Alert>
        )}
        <FilterBar
          values={filters}
          onChange={change}
          searchPlaceholder="Student ID, Advisor name or GUC email"
          resultCount={plans.error ? undefined : plans.meta?.total}
          resultLabel="plans"
          filters={[
            {
              name: 'status',
              label: 'Status',
              options: ['SUBMITTED', 'ACCEPTED'].map((value) => ({
                value,
                label: labelFor(value),
              })),
            },
            {
              name: 'advisor',
              label: 'Advisor',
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
              label={name === 'submittedFrom' ? 'Submitted from (Cairo)' : 'Submitted to (Cairo)'}
              value={filters[name]}
              error={!!plans.error?.fieldErrors?.[name]}
              helperText={plans.error?.fieldErrors?.[name]}
              onChange={(e) => change({ ...filters, [name]: e.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ))}
        />
        <DataTable
          rows={plans.data ?? []}
          loading={plans.loading}
          error={plans.error}
          onRetry={plans.reload}
          total={plans.meta?.total}
          page={page}
          onPageChange={setPage}
          emptyTitle="No submitted plans"
          emptyDescription="Try changing or clearing the filters."
          columns={planColumns(true)}
        />
      </Stack>
    </PageLayout>
  );
}

function planColumns(isCoordinator = false) {
  return [
    {
      field: 'student',
      headerName: 'Student',
      render: (r) => (
        <Stack>
          <Typography>{r.student?.fullName ?? 'Unavailable'}</Typography>
          <Typography variant="mono">{r.student?.studentProfile?.studentId}</Typography>
        </Stack>
      ),
    },
    ...(isCoordinator
      ? [
          {
            field: 'advisor',
            headerName: 'Advisor',
            render: (r) => (
              <Stack>
                <Typography>{r.advisor?.fullName ?? 'Unavailable'}</Typography>
                <Typography variant="body2">{r.advisor?.email}</Typography>
              </Stack>
            ),
          },
        ]
      : []),
    { field: 'status', headerName: 'Status', render: (r) => <StatusChip status={r.status} /> },
    { field: 'submittedAt', headerName: 'Submitted', render: (r) => formatDateTime(r.submittedAt) },
    { field: 'version', headerName: 'Version' },
    {
      field: 'actions',
      headerName: 'Plan',
      render: (r) => (
        <Button component={Link} to={`/graduation-plans/${r._id}`}>
          Open
        </Button>
      ),
    },
  ];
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
      <Stack spacing={2}>
        <Alert severity="info">
          Drafts are private. Save your work, then submit when all academic checks pass.
        </Alert>
        {students.error && <Alert severity="error">{students.error.message}</Alert>}
        <Stack direction="row" spacing={2}>
          <TextField
            select
            label="Advising student"
            value={student}
            onChange={(e) => setStudent(e.target.value)}
            sx={{ minWidth: 280 }}
          >
            {(students.data ?? []).map((s) => (
              <MenuItem key={s._id} value={s._id}>
                {s.studentProfile.studentId} · {s.fullName}
              </MenuItem>
            ))}
          </TextField>
          <Button disabled={studentPage === 1} onClick={() => setStudentPage(studentPage - 1)}>
            Previous students
          </Button>
          <Button
            disabled={!students.meta || studentPage * students.meta.limit >= students.meta.total}
            onClick={() => setStudentPage(studentPage + 1)}
          >
            More students
          </Button>
          <Button variant="contained" disabled={!student || busy} loading={busy} onClick={create}>
            Create draft
          </Button>
        </Stack>
        <DataTable
          rows={plans.data ?? []}
          loading={plans.loading}
          error={plans.error}
          columns={planColumns()}
        />
        <Stack direction="row">
          <Button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <Button
            disabled={!plans.meta || page * plans.meta.limit >= plans.meta.total}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </Stack>
      </Stack>
    </PageLayout>
  );
}
