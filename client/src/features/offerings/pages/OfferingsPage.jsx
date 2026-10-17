import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import AddRounded from '@mui/icons-material/AddRounded';
import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { offeringsApi } from '../api';
import { academicTermsApi } from '../../academicTerms/api';
import { coursesApi } from '../../courses/api';
import OfferingForm from '../components/OfferingForm';

const PAGE_LIMIT = 100; // the server's maximum page size

// Every course in the catalogue (one request per 100 courses), so each offering finds its name
async function allCourses() {
  const first = await coursesApi.list(1, PAGE_LIMIT);
  const pages = Math.ceil((first.meta?.total ?? 0) / PAGE_LIMIT);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, pages - 1) }, (_, i) => coursesApi.list(i + 2, PAGE_LIMIT)),
  );
  return { ...first, data: [first, ...rest].flatMap((page) => page.data ?? []) };
}

const columns = [
  {
    field: 'course',
    headerName: 'Course',
    wrap: true, // long course names wrap instead of widening the table
    minWidth: 200,
    // The course name leads; its code sits under it, smaller (as in the timetable blocks)
    render: (offering) => (
      <>
        {offering.courseName && (
          <Typography sx={{ display: 'block', fontWeight: 600, fontSize: '0.9375rem' }}>
            {offering.courseName}
          </Typography>
        )}
        <Typography
          variant="mono"
          sx={{
            display: 'block',
            color: offering.courseName ? 'text.secondary' : undefined,
            fontSize: offering.courseName ? '0.75rem' : undefined,
          }}
        >
          {offering.courseCode || '—'}
        </Typography>
      </>
    ),
  },
  {
    field: 'term',
    headerName: 'Academic term',
    render: (offering) => offering.termName || '—',
  },
  {
    field: 'instructors',
    headerName: 'Instructors',
    render: (offering) => offering.instructors?.join(', ') || '—',
  },
  {
    field: 'eligibleGroups',
    headerName: 'Eligible groups',
    render: (offering) =>
      offering.eligibleGroups?.map((g) => `${g.major} S${g.semester}`).join(', ') || '—',
  },
  {
    field: 'isPublished',
    headerName: 'Status',
    // The same chip as the offering's details page
    render: (offering) => (
      <StatusChip
        size="small"
        status={offering.isPublished ? 'PUBLISHED' : 'UNPUBLISHED'}
        label={offering.isPublished ? 'Published' : 'Draft'}
      />
    ),
  },
];

export default function OfferingsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', term: '' });

  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  // useFetch unwraps the API response: it returns { data: result.data, meta: result.meta }
  const { data: terms } = useFetch(() => academicTermsApi.list(), []);
  const { data: courses } = useFetch(allCourses, []);

  const { data, meta, loading, error, reload } = useFetch(
    () => offeringsApi.list({ ...filters, page }),
    [page, filters],
  );

  // Course codes, course names and term names come from the two lists above (no second round of requests)
  const resolvedData = useMemo(() => {
    const coursesById = Object.fromEntries((courses ?? []).map((c) => [c._id, c]));
    const termNames = Object.fromEntries((terms ?? []).map((t) => [t._id, t.name]));
    return (data ?? []).map((offering) => ({
      ...offering,
      courseCode: coursesById[offering.course]?.code || '',
      courseName: coursesById[offering.course]?.name || '',
      termName: termNames[offering.term] || '',
    }));
  }, [data, courses, terms]);

  const handleCreate = async (payload) => {
    setSaving(true);
    try {
      await offeringsApi.create(payload);
      toast.success('Offering created');
      reload();
    } catch (e) {
      toast.error(e);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  const termFilters = [
    {
      name: 'term',
      label: 'Academic term',
      options: (terms ?? []).map((t) => ({ value: t._id, label: t.name })),
    },
  ];

  return (
    <PageLayout
      title="Course offerings"
      subtitle="Manage course delivery for academic terms."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings' }]}
      actions={
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => setIsCreating(true)}>
          Add offering
        </Button>
      }
    >
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1); // a new filter starts from the first page
        }}
        filters={termFilters}
        resultCount={meta?.total}
        resultLabel="offerings"
      />
      <DataTable
        columns={columns}
        rows={resolvedData}
        loading={loading || !courses || !terms}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        onRowClick={(offering) => navigate(`/course-offerings/${offering._id}`)}
        emptyIcon={EventNoteRounded}
        emptyTitle="No offerings found"
        emptyDescription="No course offerings available for the selected term."
      />
      {isCreating && (
        <OfferingForm
          open={isCreating}
          onClose={() => setIsCreating(false)}
          onSubmit={handleCreate}
          loading={saving}
          courses={courses ?? []}
          terms={terms ?? []}
        />
      )}
    </PageLayout>
  );
}
