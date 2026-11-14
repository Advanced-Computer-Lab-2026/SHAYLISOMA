import { Fragment, useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  InkPanel,
  InkRow,
  Metric,
  MetricRow,
  Panel,
  Progress,
} from '../../../components/layout/surfaces';
import { displayFamily } from '../../../theme/tokens';
import FilterBar from '../../../components/common/FilterBar';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDate, formatDateTime, formatRelative } from '../../../utils/format';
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
  const [filters, setFilters] = useState({ search: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => academicTermsApi.list(page, filters.search),
    [page, filters.search],
  );

  const current = data?.find((term) => term.isCurrent);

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
      {current && <CurrentTerm term={current} onEdit={() => setEditingTerm(current)} />}
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        searchPlaceholder="Search terms by season or year"
        resultCount={meta?.total}
        resultLabel="terms"
      />
      <Panel flush aria-label="Academic terms">
        <DenseTable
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
          serverPageSize={meta?.limit ?? 20}
          rowSx={(term) => (term.isCurrent ? { bgcolor: 'rgba(255,194,14,.08)' } : null)}
        />
      </Panel>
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

// The focal row: the current term in black (how far through it we are), then its next deadlines
function CurrentTerm({ term, onEdit }) {
  const start = new Date(term.startDate).getTime();
  const end = new Date(term.endDate).getTime();
  const [now] = useState(() => Date.now());
  const through = end > start ? (now - start) / (end - start) : 0;
  const upcoming = (value) =>
    new Date(value).getTime() > now ? `Due ${formatRelative(value)}` : 'Passed';
  return (
    <MetricRow lead count={4} sx={{ mb: 2 }}>
      <InkPanel>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography sx={{ fontSize: 13, color: '#A6A6A6' }}>Current term</Typography>
          <Button
            size="small"
            variant="outlined"
            sx={{ color: '#FFFFFF' }}
            onClick={onEdit}
            aria-label={`Edit ${term.name}`}
          >
            Edit
          </Button>
        </Box>
        <Typography
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: 24,
            letterSpacing: '-0.03em',
          }}
        >
          {term.name}
        </Typography>
        <Progress dark value={through} sx={{ my: 1.25 }} />
        <InkRow
          label={`${formatDate(term.startDate)} → ${formatDate(term.endDate)}`}
          value={`${Math.round(Math.max(0, Math.min(1, through)) * 100)}% through`}
          tone="gold"
        />
      </InkPanel>
      <Metric
        label="Teaching"
        value={formatDate(term.teachingStartDate)}
        sub={`Until ${formatDate(term.teachingEndDate)}`}
        tile="ink"
      />
      <Metric
        label="Advising deadline"
        value={formatDate(term.advisingDeadline)}
        sub={upcoming(term.advisingDeadline)}
        tile="red"
      />
      <Metric
        label="Swap deadline"
        value={formatDate(term.swapDeadline)}
        sub={upcoming(term.swapDeadline)}
        tile="gold"
      />
    </MetricRow>
  );
}
