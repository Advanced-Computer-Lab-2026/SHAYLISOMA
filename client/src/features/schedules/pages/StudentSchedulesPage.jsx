import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import { MAJORS, ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { optionsFor, labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { schedulesApi } from '../api';

// REQ-31: this roster is a schedule-view entry point, not the REQ-50 advising editor.
export default function StudentSchedulesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ search: '', major: '', studentType: '' });
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(
    () => schedulesApi.students({ ...filters, page }),
    [filters, page],
  );
  return (
    <PageLayout
      title="Student schedules"
      subtitle={
        user.role === ROLES.ADVISOR
          ? 'Read-only weekly schedules for Advising Students.'
          : 'Read-only weekly schedules for the current academic term.'
      }
    >
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        searchPlaceholder="Search by student ID, name or email"
        resultCount={meta?.total}
        resultLabel="students"
        filters={[
          { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
          ...(user.role !== ROLES.ADVISOR
            ? [{ name: 'studentType', label: 'Student type', options: optionsFor(STUDENT_TYPES) }]
            : []),
        ]}
      />
      <DataTable
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        emptyTitle="No students found"
        emptyDescription="Try clearing the search or filters."
        columns={[
          {
            field: 'fullName',
            headerName: 'Student',
            render: (student) => (
              <>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {student.fullName}
                </Typography>
                <Typography variant="mono" component="p" sx={{ color: 'text.secondary' }}>
                  {student.studentProfile.studentId}
                </Typography>
              </>
            ),
          },
          {
            field: 'studentType',
            headerName: 'Student type',
            render: (s) => labelFor(s.studentProfile.studentType),
          },
          { field: 'major', headerName: 'Major', render: (s) => s.studentProfile.major },
          {
            field: 'semester',
            headerName: 'Semester',
            render: (s) => s.studentProfile.currentSemester,
          },
          {
            field: 'actions',
            headerName: 'Schedule',
            render: (s) => (
              <Button
                variant="outlined"
                size="small"
                onClick={() => navigate(`/student-schedules/${s._id}`)}
              >
                View schedule
              </Button>
            ),
          },
        ]}
      />
    </PageLayout>
  );
}
