import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import FilterBar from '../../../components/common/FilterBar';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { coursesApi } from '../api';
import CourseImportDialog from '../components/CourseImportDialog';

const columns = [
  {
    field: 'name',
    headerName: 'Course',
    wrap: true,
    render: (course) => <NameCode name={course.name} code={course.code} />,
  },
  { field: 'type', headerName: 'Type', render: (course) => labelFor(course.type) },
  { field: 'creditHours', headerName: 'Credit hours', numeric: true, align: 'right' },
  { field: 'faculty', headerName: 'Faculty' },
  {
    field: 'majors',
    headerName: 'Majors',
    render: (course) => course.majors.map(labelFor).join(', '),
  },
  { field: 'recommendedSemester', headerName: 'Semester', numeric: true, align: 'right' },
  {
    field: 'offeringSeasons',
    headerName: 'Seasons',
    render: (course) => course.offeringSeasons.map(labelFor).join(', '),
  },
];

// REQ-19
// REQ-128
export default function CourseCatalogPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [isImporting, setIsImporting] = useState(false);
  const [filters, setFilters] = useState({ search: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => coursesApi.list(page, 20, filters.search),
    [page, filters.search],
  );
  return (
    <PageLayout
      title="Course catalogue"
      subtitle="Select a course to view its details and prerequisites."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course catalogue' }]}
      showSearch={false}
      actions={
        <>
          <Button variant="outlined" onClick={() => setIsImporting(true)}>
            Import CSV
          </Button>
          <Button
            component={RouterLink}
            to="/courses/new"
            variant="contained"
            startIcon={<AddRounded />}
          >
            Create course
          </Button>
        </>
      }
    >
      {isImporting && (
        <CourseImportDialog
          onClose={() => setIsImporting(false)}
          onImported={() => {
            setIsImporting(false);
            setPage(1);
            reload();
          }}
        />
      )}
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        searchPlaceholder="Search courses by code or name"
        resultCount={meta?.total}
        resultLabel="courses"
      />
      <Panel flush aria-label="Courses">
        <DenseTable
          columns={columns}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          onPageChange={setPage}
          serverPageSize={meta?.limit ?? 20}
          onRowClick={(course) => navigate(`/courses/${course._id}`)}
          emptyTitle={filters.search ? 'No courses match your search' : 'No courses yet'}
          emptyDescription={
            filters.search
              ? 'Try a different code or name.'
              : 'Create the first course to start the catalogue.'
          }
        />
      </Panel>
    </PageLayout>
  );
}
