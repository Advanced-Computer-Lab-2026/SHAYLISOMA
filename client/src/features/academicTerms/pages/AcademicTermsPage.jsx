import { Fragment, useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { academicTermsApi } from '../api';
import AcademicTermForm from '../components/AcademicTermForm';

const columns = [
  {
    field: 'name',
    headerName: 'Term',
    render: (row) => (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <Typography component="span" sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>
          {row.name}
        </Typography>
        {row.isCurrent && <StatusChip status="ACTIVE" label="Current" size="small" />}
      </Stack>
    ),
  },
  // Two dates per column (labelled lines) so the Actions column fits next to them at 1440px
  ...[
    [
      'dates',
      'Term dates',
      [
        ['startDate', 'Start'],
        ['endDate', 'End'],
      ],
    ],
    [
      'teaching',
      'Teaching',
      [
        ['teachingStartDate', 'Start'],
        ['teachingEndDate', 'End'],
      ],
    ],
    [
      'deadlines',
      'Deadlines',
      [
        ['advisingDeadline', 'Advising'],
        ['swapDeadline', 'Swap'],
      ],
    ],
  ].map(([field, headerName, dates]) => ({
    field,
    headerName,
    render: (row) => (
      <Box
        component="dl"
        sx={{ m: 0, display: 'grid', gridTemplateColumns: '56px max-content', rowGap: 0.25 }}
      >
        {dates.map(([dateField, label]) => (
          <Fragment key={dateField}>
            <Typography component="dt" variant="caption" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography component="dd" variant="mono" sx={{ m: 0, fontSize: 14 }}>
              {formatDateTime(row[dateField])}
            </Typography>
          </Fragment>
        ))}
      </Box>
    ),
  })),
];

// REQ-16
// REQ-17
export default function AcademicTermsPage() {
  const [page, setPage] = useState(1);
  const [isCreating, setIsCreating] = useState(false);
  const [editingTerm, setEditingTerm] = useState(null);
  const [switchingId, setSwitchingId] = useState(null);
  const toast = useToast();
  const { data, meta, loading, error, reload } = useFetch(
    () => academicTermsApi.list(page),
    [page],
  );

  async function makeCurrent(term) {
    setSwitchingId(term._id);
    try {
      const { message } = await academicTermsApi.makeCurrent(term._id);
      toast.success(message);
      reload();
    } catch (err) {
      toast.error(err);
    } finally {
      setSwitchingId(null);
    }
  }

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
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() => setEditingTerm(term)}
                  aria-label={`Edit ${term.name}`}
                >
                  Edit
                </Button>
                {!term.isCurrent && (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => makeCurrent(term)}
                    disabled={Boolean(switchingId)}
                    aria-label={`Make ${term.name} the current term`}
                  >
                    Make current
                  </Button>
                )}
              </Stack>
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
        emptyIcon={CalendarMonthRounded}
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
