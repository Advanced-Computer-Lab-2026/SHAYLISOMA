import { useState } from 'react';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import AddRounded from '@mui/icons-material/AddRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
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
import StackedRows from '../../schedules/components/StackedRows';
import TemplateForm from '../components/TemplateForm';
import { templatesApi } from '../api';

// REQ-30: the tightest slot limits how many more students the group can take.
const seatsLabel = ({ remainingSeats }) =>
  remainingSeats === null || remainingSeats === undefined
    ? 'No slots yet'
    : remainingSeats > 0
      ? `${remainingSeats} free seats`
      : 'Full';

// Free seats as a glass pill: green while there's room, red when full, grey before any slots
const SeatsChip = ({ template }) => (
  <StatusChip
    size="small"
    status={
      template.remainingSeats === null || template.remainingSeats === undefined
        ? 'DRAFT'
        : template.remainingSeats > 0
          ? 'ACTIVE'
          : 'INACTIVE'
    }
    label={seatsLabel(template)}
  />
);

// REQ-28, REQ-29
export default function ScheduleTemplatesPage() {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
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
  const actions = (t) => (
    <Stack direction="row" spacing={1} sx={{ justifyContent: { sm: 'flex-end' } }}>
      <Button
        variant="outlined"
        size="small"
        disabled={Boolean(busy)}
        startIcon={busy === t._id ? <CircularProgress size={16} /> : null}
        onClick={() => edit(t)}
      >
        Edit
      </Button>
      <Button size="small" disabled={Boolean(busy)} onClick={() => setConfirm(t)}>
        {t.isPublished ? 'Unpublish' : 'Publish'}
      </Button>
    </Stack>
  );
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
      {phone && data?.length && !error ? (
        // Phones: one stacked row per group so no column hides off-screen.
        <Stack spacing={2} sx={{ opacity: loading ? 0.6 : 1 }}>
          <StackedRows
            label="Schedule groups"
            rows={data}
            renderRow={(t) => (
              <>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Typography variant="body1">{tutorialLabel(t)}</Typography>
                  <StatusChip status={t.isPublished ? 'PUBLISHED' : 'DRAFT'} size="small" />
                </Stack>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {t.major} · Semester {t.semester} · {t.term.name}
                </Typography>
                <SeatsChip template={t} />
                {actions(t)}
              </>
            )}
          />
          {meta?.total > meta?.limit && (
            <Pagination
              count={Math.ceil(meta.total / meta.limit)}
              page={page}
              onChange={(_event, next) => setPage(next)}
              sx={{ '& ul': { justifyContent: 'center' } }}
            />
          )}
        </Stack>
      ) : (
        // 20 groups a page (server paging): compact rows keep the page near one screen
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            '& > .table-fill': { flex: 1 },
            '& .MuiTableCell-body': { py: 0.75 },
          }}
        >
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
              {
                field: 'cohort',
                headerName: 'Cohort',
                render: (t) => `${t.major} · Semester ${t.semester}`,
              },
              {
                field: 'groupNumber',
                headerName: 'Group and tutorial',
                render: (t) => (
                  <Box
                    component="span"
                    sx={{
                      display: 'inline-block',
                      px: 1.25,
                      py: 0.375,
                      borderRadius: 999,
                      bgcolor: 'grey.900',
                      color: 'common.white',
                      fontSize: '0.8125rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {tutorialLabel(t)}
                  </Box>
                ),
              },
              {
                field: 'remainingSeats',
                headerName: 'Free seats',
                render: (t) => <SeatsChip template={t} />,
              },
              {
                field: 'isPublished',
                headerName: 'Status',
                render: (t) => (
                  <StatusChip status={t.isPublished ? 'PUBLISHED' : 'DRAFT'} size="small" />
                ),
              },
              { field: 'actions', headerName: 'Actions', align: 'right', render: actions },
            ]}
          />
        </Box>
      )}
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
