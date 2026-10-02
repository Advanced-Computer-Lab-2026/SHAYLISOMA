import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { academicTermsApi } from '../api';
import AcademicTermForm from '../components/AcademicTermForm';

const columns = [
  { field: 'name', headerName: 'Term' },
  ...[
    ['startDate', 'Term start'],
    ['endDate', 'Term end'],
    ['teachingStartDate', 'Teaching start'],
    ['teachingEndDate', 'Teaching end'],
    ['advisingDeadline', 'Advising deadline'],
    ['swapDeadline', 'Swap deadline'],
  ].map(([field, headerName]) => ({
    field,
    headerName,
    render: (row) => <Typography variant="mono">{formatDateTime(row[field])}</Typography>,
  })),
];

// REQ-16
// REQ-17
export default function AcademicTermsPage() {
  const [page, setPage] = useState(1);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTerm, setEditingTerm] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(
    () => academicTermsApi.list(page),
    [page],
  );
  return (
    <PageLayout
      title="Academic terms"
      subtitle="Term dates and deadlines, shown in Cairo time."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Academic terms' }]}
      actions={
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => setIsCreating(true)}>
          Create term
        </Button>
      }
    >
      <DataTable
        columns={[
          ...columns,
          {
            field: 'actions',
            headerName: 'Actions',
            render: (term) => (
              <Button onClick={() => setEditingTerm(term)} aria-label={`Edit ${term.name}`}>
                Edit
              </Button>
            ),
          },
        ]}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        emptyTitle="No academic terms yet"
        emptyDescription="Create a term to define its dates and deadlines."
      />
      {(isCreating || editingTerm) && (
        <AcademicTermForm
          key={editingTerm?._id ?? 'create'}
          term={editingTerm}
          onClose={() => {
            setIsCreating(false);
            setEditingTerm(null);
          }}
          onSaved={() => {
            setIsCreating(false);
            setEditingTerm(null);
            if (isCreating) setPage(1);
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}
