import { useState } from 'react';
import { Link } from 'react-router';
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { advisorStudentsApi } from '../../advisorStudents/api';
import { graduationApi } from '../api';

// REQ-103/106: only the creating Advisor's plans are returned by the server.
export default function GraduationPlansPage() {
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
          columns={[
            {
              field: 'student',
              headerName: 'Student',
              render: (r) => r.student?.fullName ?? r.student,
            },
            {
              field: 'status',
              headerName: 'Status',
              render: (r) => <StatusChip status={r.status} />,
            },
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
          ]}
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
