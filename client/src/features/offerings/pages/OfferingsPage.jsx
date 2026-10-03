import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import AddRounded from '@mui/icons-material/AddRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import { useFetch } from '../../../hooks/useFetch';
import { offeringsApi } from '../api';
import { academicTermsApi } from '../../academicTerms/api';
import { coursesApi } from '../../courses/api';
import OfferingForm from '../components/OfferingForm';

// The server's maximum page size: the seeded catalogue has 77 courses (labels + the course dropdown)
const WHOLE_CATALOGUE = 100;

const columns = [
  {
    field: 'course',
    headerName: 'Course',
    render: (offering) => <Typography variant="mono">{offering.courseCode || '—'}</Typography>,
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
    render: (offering) => offering.eligibleGroups?.map(g => `${g.major} S${g.semester}`).join(', ') || '—',
  },
  {
    field: 'isPublished',
    headerName: 'Status',
    render: (offering) => (
      <div style={{ fontSize: 12 }}>
        {offering.isPublished ? 'Published' : 'Draft'}
      </div>
    ),
  },
];

export default function OfferingsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', term: '' });
  const [resolvedData, setResolvedData] = useState([]);

  const [isCreating, setIsCreating] = useState(false);
  const [saving, setSaving] = useState(false);

  // useFetch unwraps the API response: it returns { data: result.data, meta: result.meta }
  const { data: terms } = useFetch(() => academicTermsApi.list(), []);
  const { data: courses } = useFetch(() => coursesApi.list(1, WHOLE_CATALOGUE), []);

  const { data, meta, loading, error, reload } = useFetch(
    () => offeringsApi.list({ ...filters, page }),
    [page, filters]
  );

  useEffect(() => {
    if (!data) return;

    async function resolve() {
      try {
        // Fetch all courses to build a map (matching the known-good Stage 2 logic)
        const coursesRes = await coursesApi.list(1, WHOLE_CATALOGUE);
        const courseMap = {};
        coursesRes.data?.forEach(c => {
          courseMap[c._id] = c.code;
        });

        // Fetch terms to build a map
        const termsRes = await academicTermsApi.list();
        const termMap = {};
        termsRes.data?.forEach(t => {
          termMap[t._id] = t.name;
        });

        const resolved = data.map(offering => ({
          ...offering,
          courseCode: courseMap[offering.course] || '',
          termName: termMap[offering.term] || '',
        }));

        setResolvedData(resolved);
      } catch (e) {
        console.error('Failed to resolve offering labels', e);
        setResolvedData(data);
      }
    }

    resolve();
  }, [data]);

  const handleCreate = async (payload) => {
    setSaving(true);
    try {
      await offeringsApi.create(payload);
      reload();
    } finally {
      setSaving(false);
    }
  };

  const termFilters = [
    {
      name: 'term',
      label: 'Academic term',
      options: (terms ?? []).map(t => ({ value: t._id, label: t.name })),
    },
  ];

  return (
    <PageLayout
      title="Course offerings"
      subtitle="Manage course delivery for academic terms."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course offerings' }]}
      actions={<Button variant="contained" startIcon={<AddRounded />} onClick={() => setIsCreating(true)}>Add offering</Button>}
    >
      <FilterBar
        values={filters}
        onChange={setFilters}
        filters={termFilters}
        resultCount={meta?.total}
        resultLabel="offerings"
      />
      <DataTable
        columns={columns}
        rows={resolvedData}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        onRowClick={(offering) => navigate(`/course-offerings/${offering._id}`)}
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
