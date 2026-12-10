import DataTable from '../../../components/common/DataTable';
import PageLayout from '../../../components/layout/PageLayout';
import { peerBridgeApi } from '../api';
import { useFetch } from '../../../hooks/useFetch';

// REQ-17: coordinator view of Normal Students who currently meet the tutor criteria.
export default function EligibleTutorsPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.eligibleStudents, []);
  const columns = [
    { field: 'student.fullName', headerName: 'Student', render: (row) => row.student.fullName },
    {
      field: 'student.studentId',
      headerName: 'Student ID',
      render: (row) => row.student.studentId,
    },
    { field: 'student.major', headerName: 'Major', render: (row) => row.student.major },
    {
      field: 'completedPeriods',
      headerName: 'Completed periods',
      render: (row) => `${row.completedPeriods}`,
    },
    {
      field: 'eligibleCourses',
      headerName: 'Courses meeting criteria',
      render: (row) =>
        row.eligibleCourses.map((course) => `${course.code} (${course.grade})`).join(', '),
    },
  ];

  return (
    <PageLayout
      title="Tutor eligibility"
      subtitle="Normal Students who meet the current academic criteria, based on their latest final course results."
      breadcrumbs={[{ label: 'Tutor eligibility' }]}
    >
      <DataTable
        columns={columns}
        rows={data ?? []}
        loading={loading}
        error={error}
        onRetry={reload}
        emptyTitle="No eligible students yet"
        emptyDescription="Students appear here when they have a qualifying final grade and enough completed academic periods."
      />
    </PageLayout>
  );
}
