import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { coursesApi } from '../api';
import CourseImportDialog from '../components/CourseImportDialog';

const columns = [
  {
    field: 'code',
    headerName: 'Code',
    render: (course) => <Typography variant="mono">{course.code}</Typography>,
  },
  { field: 'name', headerName: 'Course name', wrap: true },
  { field: 'type', headerName: 'Type', render: (course) => labelFor(course.type) },
  { field: 'creditHours', headerName: 'Credit hours', numeric: true },
  { field: 'faculty', headerName: 'Faculty' },
  {
    field: 'majors',
    headerName: 'Majors',
    render: (course) => course.majors.map(labelFor).join(', '),
  },
  { field: 'recommendedSemester', headerName: 'Semester', numeric: true },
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
      <DataTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        onRowClick={(course) => navigate(`/courses/${course._id}`)}
        emptyTitle={filters.search ? 'No courses match your search' : 'No courses yet'}
        emptyDescription={
          filters.search
            ? 'Try a different code or name.'
            : 'Create the first course to start the catalogue.'
        }
      />
    </PageLayout>
  );
}
