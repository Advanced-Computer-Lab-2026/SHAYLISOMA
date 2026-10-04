import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import { MAJORS } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import TemplateForm from '../components/TemplateForm';
import { templatesApi } from '../api';

// REQ-28, REQ-29
export default function ScheduleTemplatesPage() {
  const [filters, setFilters] = useState({ term: '', major: '', semester: '' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(null);
  const toast = useToast();
  const options = useFetch(() => templatesApi.options(), []);
  const { data, meta, loading, error, reload } = useFetch(
    () => templatesApi.list({ ...filters, page }),
    [filters, page],
  );
  async function edit(template) {
    setBusy(template._id);
    try {
      setEditing((await templatesApi.get(template._id)).data);
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(null);
    }
  }
  async function publish() {
    setBusy(confirm._id);
    try {
      const result = confirm.isPublished
        ? await templatesApi.unpublish(confirm._id)
        : await templatesApi.publish(confirm._id);
      toast.success(result.message);
      setConfirm(null);
      reload();
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(null);
    }
  }
  return (
    <PageLayout
      title="Schedule groups"
      subtitle="Standard schedules for Normal Students, grouped by term, major and semester."
      actions={
        <Button
          variant="contained"
          startIcon={<AddRounded />}
          disabled={options.loading || Boolean(options.error)}
          onClick={() => setCreating(true)}
        >
          Create template
        </Button>
      }
    >
      {options.error && <ErrorState error={options.error} onRetry={options.reload} />}
      <FilterBar
        showSearch={false}
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        resultCount={meta?.total}
        resultLabel="templates"
        filters={[
          {
            name: 'term',
            label: 'Academic term',
            options: (options.data?.terms ?? []).map((t) => ({ value: t._id, label: t.name })),
          },
          { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
          {
            name: 'semester',
            label: 'Semester',
            options: Array.from({ length: 10 }, (_, i) => ({
              value: i + 1,
              label: `Semester ${i + 1}`,
            })),
          },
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
        emptyTitle="No schedule templates yet"
        emptyDescription="Create a template, then publish it before assigning students."
        columns={[
          { field: 'term', headerName: 'Academic term', render: (t) => t.term.name },
          { field: 'major', headerName: 'Major' },
          { field: 'semester', headerName: 'Semester' },
          { field: 'groupNumber', headerName: 'Study group' },
          {
            field: 'isPublished',
            headerName: 'Status',
            render: (t) => <StatusChip status={t.isPublished ? 'PUBLISHED' : 'DRAFT'} />,
          },
          {
            field: 'actions',
            headerName: 'Actions',
            render: (t) => (
              <Stack direction="row" spacing={1}>
                <Button
                  disabled={Boolean(busy)}
                  startIcon={busy === t._id ? <CircularProgress size={16} /> : null}
                  onClick={() => edit(t)}
                >
                  Edit
                </Button>
                <Button disabled={Boolean(busy)} onClick={() => setConfirm(t)}>
                  {t.isPublished ? 'Unpublish' : 'Publish'}
                </Button>
              </Stack>
            ),
          },
        ]}
      />
      {(creating || editing) && (
        <TemplateForm
          key={editing?._id ?? 'new'}
          template={editing}
          terms={options.data?.terms ?? []}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={() => {
            setCreating(false);
            setEditing(null);
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.isPublished ? 'Unpublish this template?' : 'Publish this template?'}
        message={
          confirm?.isPublished
            ? 'New assignments will be blocked. Existing processed student schedules are preserved.'
            : 'The system will check that every selected course has its required meetings and that there are no clashes.'
        }
        confirmLabel={confirm?.isPublished ? 'Unpublish' : 'Publish'}
        loading={Boolean(busy)}
        onConfirm={publish}
        onClose={() => setConfirm(null)}
      />
    </PageLayout>
  );
}
