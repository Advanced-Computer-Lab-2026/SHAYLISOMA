import { useState } from 'react';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import HistoryRail from '../../../components/common/HistoryRail';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  InkNumber,
  InkPanel,
  InkRow,
  NameCode,
  Panel,
  PanelBar,
  PanelTitle,
  PillTabs,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { pillFieldSx } from '../../../theme/fieldProps';
import { monoFamily, palette } from '../../../theme/tokens';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { scheduleHistoryApi } from '../api';

const PAGE_SIZE = 20;
const EXPORT_PAGE_SIZE = 100;
const ACTIONS = [
  { value: 'processed', label: 'Processed' },
  { value: 'reopened', label: 'Reopened' },
];
const WEEK_DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

const actionLabel = (action) => action[0].toUpperCase() + action.slice(1);
const eventTitle = (item) =>
  `${actionLabel(item.action)} schedule · version ${item.scheduleVersion}`;
const csvColumns = [
  ['Student ID', (row) => row.studentId],
  ['Action', (row) => actionLabel(row.action)],
  ['Schedule version', (row) => row.scheduleVersion],
  ['Staff full name', (row) => row.staffFullName],
  ['Staff GUC email', (row) => row.staffEmail],
  ['Staff role', (row) => row.staffRole],
  ['Date and time', (row) => formatDateTime(row.occurredAt)],
  ['Reopening reason', (row) => row.reason ?? ''],
];

const mono = { fontFamily: monoFamily, fontSize: 13 };
const tableColumns = [
  {
    field: 'occurredAt',
    headerName: 'When',
    render: (row) => (
      <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
        {formatShortDateTime(row.occurredAt)}
      </Box>
    ),
  },
  {
    field: 'action',
    headerName: 'What happened',
    render: (row) => (
      <StatusChip status={row.action.toUpperCase()} label={actionLabel(row.action)} size="small" />
    ),
  },
  {
    field: 'studentId',
    headerName: 'Student',
    render: (row) => (
      <Box component="span" sx={mono}>
        {row.studentId}
      </Box>
    ),
  },
  {
    field: 'scheduleVersion',
    headerName: 'Version',
    render: (row) => (
      <Box component="span" sx={mono}>
        v{row.scheduleVersion}
      </Box>
    ),
  },
  {
    field: 'staffFullName',
    headerName: 'By',
    minWidth: 180,
    render: (row) => (
      <NameCode name={row.staffFullName} code={`${row.staffEmail} · ${labelFor(row.staffRole)}`} />
    ),
  },
  {
    field: 'reason',
    headerName: 'Note',
    wrap: true,
    minWidth: 180,
    render: (row) =>
      row.reason ? (
        `"${row.reason}"`
      ) : (
        <Box component="span" sx={{ color: 'text.secondary' }}>
          —
        </Box>
      ),
  },
];

function csvCell(value) {
  const safe = String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/^([=+\-@])/, "'$1");
  return `"${safe.replaceAll('"', '""')}"`;
}

function downloadCsv(rows) {
  const content = [
    csvColumns.map(([header]) => csvCell(header)).join(','),
    ...rows.map((row) => csvColumns.map(([, value]) => csvCell(value(row))).join(',')),
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'schedule-activity-history.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The Saturday that starts this teaching week, as YYYY-MM-DD (the API's date filter format)
function weekStart() {
  const date = new Date();
  date.setDate(date.getDate() - ((date.getDay() + 1) % 7));
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// REQ-123–126: shared by the global history page and selected advising student details.
export default function ScheduleActivityHistory({ studentId }) {
  const isGlobal = !studentId;
  const [filters, setFilters] = useState({ search: '', action: '', fromDate: '', toDate: '' });
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const [fromThisWeek] = useState(weekStart);
  const search = filters.search;
  const query = {
    ...(studentId && { studentId }),
    ...(isGlobal && {
      search,
      action: filters.action,
      fromDate: filters.fromDate,
      toDate: filters.toDate,
    }),
    page,
    limit: PAGE_SIZE,
  };
  const { data, meta, loading, error, reload } = useFetch(
    () => scheduleHistoryApi.list(query),
    [studentId, search, filters.action, filters.fromDate, filters.toDate, page],
  );
  // This week's records (the black card and "Most active"): counted from what the API returns
  const week = useFetch(
    () =>
      isGlobal
        ? scheduleHistoryApi.list({ fromDate: fromThisWeek, limit: EXPORT_PAGE_SIZE, page: 1 })
        : Promise.resolve({ data: null }),
    [isGlobal, fromThisWeek],
  );
  const toast = useToast();

  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }

  async function exportDisplayedHistory() {
    setIsExporting(true);
    try {
      const exportRows = [];
      let exportPage = 1;
      let total = Infinity;
      const exportQuery = {
        search,
        action: filters.action,
        fromDate: filters.fromDate,
        toDate: filters.toDate,
        limit: EXPORT_PAGE_SIZE,
      };
      while (exportRows.length < total) {
        const response = await scheduleHistoryApi.list({ ...exportQuery, page: exportPage });
        exportRows.push(...response.data);
        total = response.meta.total;
        exportPage++;
      }
      downloadCsv(exportRows);
      toast.success(`Exported ${exportRows.length} history entries`);
    } catch (exportError) {
      toast.error(exportError);
    } finally {
      setIsExporting(false);
    }
  }

  if (!isGlobal) {
    const railItems = (data ?? []).map((item) => ({
      title: eventTitle(item),
      meta: `${item.studentId} · ${item.staffFullName} · ${item.staffEmail} · ${item.staffRole} · ${formatDateTime(item.occurredAt)}`,
      detail: item.action === 'reopened' ? `Reason: ${item.reason}` : null,
      tone: item.action === 'reopened' ? 'warning' : 'success',
    }));
    return (
      <Panel>
        <PanelTitle>Schedule activity history</PanelTitle>
        {loading && !data ? (
          <LoadingState variant="details" rows={3} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !railItems.length ? (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No processing or reopening history has been recorded for this student.
          </Typography>
        ) : (
          <HistoryRail items={railItems} />
        )}
        {meta?.total > PAGE_SIZE && (
          <Stack
            direction="row"
            spacing={1}
            sx={{ alignItems: 'center', justifyContent: 'end', mt: 2 }}
          >
            <Button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>
              Previous
            </Button>
            <Typography variant="mono">
              {meta.page} / {Math.ceil(meta.total / meta.limit)}
            </Typography>
            <Button
              disabled={page >= Math.ceil(meta.total / meta.limit)}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </Stack>
        )}
      </Panel>
    );
  }

  const dateField = (name, label) => (
    <TextField
      size="small"
      type="date"
      label={label}
      value={filters[name]}
      onChange={(event) => {
        const nextFilters = { ...filters, [name]: event.target.value };
        if (
          nextFilters.fromDate &&
          nextFilters.toDate &&
          nextFilters.toDate < nextFilters.fromDate
        ) {
          toast.warning(
            name === 'toDate'
              ? 'End date cannot be before the start date. Choose an end date on or after the selected start date.'
              : 'Start date cannot be after the end date. Choose a start date on or before the selected end date.',
          );
          return;
        }
        updateFilters(nextFilters);
      }}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': `${label} date` } }}
      sx={{ ...pillFieldSx, width: 160 }}
    />
  );
  const activeFilters = [
    filters.search && {
      key: 'search',
      label: `Search: ${filters.search}`,
      onDelete: () => updateFilters({ ...filters, search: '' }),
    },
    (filters.fromDate || filters.toDate) && {
      key: 'dateRange',
      label: `Date: ${filters.fromDate || 'Any'} – ${filters.toDate || 'Any'}`,
      onDelete: () => updateFilters({ ...filters, fromDate: '', toDate: '' }),
    },
    filters.action && {
      key: 'action',
      label: `Action: ${ACTIONS.find((action) => action.value === filters.action)?.label ?? filters.action}`,
      onDelete: () => updateFilters({ ...filters, action: '' }),
    },
  ].filter(Boolean);
  const clearAllFilters = () => updateFilters({ search: '', action: '', fromDate: '', toDate: '' });
  const filterDescription =
    activeFilters.length > 0
      ? `CSV includes all ${meta?.total ?? 0} history entries matching the current filters, across pages.`
      : `CSV includes all ${meta?.total ?? 0} history entries, across pages.`;

  return (
    <PageLayout
      title="Schedule history"
      subtitle="Processing and reopening events for advising students."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule history' }]}
      showSearch={false}
      actions={
        <BarSlot>
          <FilterBar
            values={filters}
            onChange={updateFilters}
            actionFilterNames={['action', 'fromDate', 'toDate']}
            searchPlaceholder="Search student ID, staff name or GUC email"
            resultCount={meta?.total}
            resultLabel="history entries"
            actions={
              <>
                {dateField('fromDate', 'From')}
                {dateField('toDate', 'To')}
              </>
            }
          />
        </BarSlot>
      }
    >
      {activeFilters.length > 0 && (
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}
          role="group"
          aria-label="Active history filters"
        >
          {activeFilters.map((filter) => (
            <Chip key={filter.key} label={filter.label} onDelete={filter.onDelete} size="small" />
          ))}
          <Button size="small" onClick={clearAllFilters}>
            Clear all
          </Button>
        </Stack>
      )}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
        }}
      >
        <Panel flush aria-label="Schedule history" sx={{ alignSelf: 'start' }}>
          <PanelBar>
            <PillTabs
              label="Action"
              value={filters.action}
              onChange={(action) => updateFilters({ ...filters, action })}
              items={[{ value: '', label: 'All' }, ...ACTIONS].map((tab) => ({
                ...tab,
                count: tab.value === filters.action ? meta?.total : undefined,
              }))}
            />
          </PanelBar>
          <DenseTable
            columns={tableColumns}
            rows={data}
            loading={loading}
            error={error}
            onRetry={reload}
            total={meta?.total}
            page={meta?.page ?? page}
            serverPageSize={meta?.limit ?? PAGE_SIZE}
            onPageChange={setPage}
            emptyTitle={
              activeFilters.length ? 'No history entries match these filters' : 'No history entries'
            }
            emptyDescription={
              activeFilters.length
                ? 'Clear the filters or adjust the search and date range to see more entries.'
                : 'Processing and reopening actions will appear here when recorded.'
            }
            emptyAction={
              activeFilters.length ? (
                <Button variant="outlined" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0 }}>
          <ThisWeekCard week={week} />
          <MostActiveCard week={week} />
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {filterDescription}
          </Typography>
          <Button
            variant="outlined"
            startIcon={<DownloadRounded />}
            disabled={isExporting || !meta?.total}
            onClick={exportDisplayedHistory}
          >
            {isExporting ? 'Exporting…' : 'Export matching rows as CSV'}
          </Button>
        </Box>
      </Box>
    </PageLayout>
  );
}

// The page's black card: this week's processing, day by day (from the records the API returns)
function ThisWeekCard({ week }) {
  const rows = week.data ?? [];
  const complete = rows.length >= (week.meta?.total ?? 0);
  const processed = rows.filter((row) => row.action === 'processed');
  const reopened = rows.filter((row) => row.action === 'reopened').length;
  const byDay = WEEK_DAYS.map(
    (_, index) =>
      processed.filter((row) => (new Date(row.occurredAt).getDay() + 1) % 7 === index).length,
  );
  const most = Math.max(...byDay);
  const busiest = most ? WEEK_DAYS[byDay.indexOf(most)] : null;
  return (
    <InkPanel>
      {week.error ? (
        <Typography sx={{ fontSize: 13 }}>We couldn't load this week's activity.</Typography>
      ) : (
        <>
          <InkNumber
            label="This week"
            value={week.loading && !week.data ? '—' : processed.length}
            suffix="schedules processed"
          />
          {complete && rows.length > 0 && (
            <>
              <Box
                role="img"
                aria-label={WEEK_DAYS.map((day, i) => `${day} ${byDay[i]}`).join(', ')}
                sx={{ display: 'flex', alignItems: 'flex-end', gap: 0.75, height: 44, mt: 1.5 }}
              >
                {byDay.slice(0, 6).map((count, index) => (
                  <Box
                    key={WEEK_DAYS[index]}
                    title={`${WEEK_DAYS[index]}: ${count}`}
                    sx={{
                      flex: 1,
                      height: `${Math.max(18, most ? (count / most) * 100 : 0)}%`,
                      borderRadius: 99,
                      bgcolor:
                        count && count === most ? palette.ember[500] : 'rgba(255,255,255,.22)',
                    }}
                  />
                ))}
              </Box>
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.72)', mt: 0.75, mb: 1 }}>
                Sat to Thu{busiest ? ` · busiest on ${busiest}` : ''}
              </Typography>
            </>
          )}
          <InkRow label="Reopened" value={week.data ? reopened : '—'} tone="gold" />
          {!complete && (
            <Typography sx={{ fontSize: 12, color: 'rgba(255,255,255,.6)', mt: 0.5 }}>
              Counts cover the latest {rows.length} of {week.meta?.total} records this week.
            </Typography>
          )}
        </>
      )}
    </InkPanel>
  );
}

// Who acted most this week
function MostActiveCard({ week }) {
  const counts = new Map();
  for (const row of week.data ?? []) {
    counts.set(row.staffFullName, (counts.get(row.staffFullName) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  return (
    <Panel>
      <PanelTitle color="gold">Most active this week</PanelTitle>
      {!top.length ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          {week.loading ? 'Loading…' : 'No processing or reopening yet this week.'}
        </Typography>
      ) : (
        top.map(([name, count], index) => (
          <Box
            key={name}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 1.5,
              py: 1,
              borderTop: index ? rowRule : 0,
              fontSize: 14,
            }}
          >
            <span>{name}</span>
            <b>
              {count}
              {index === 0 ? (count === 1 ? ' action' : ' actions') : ''}
            </b>
          </Box>
        ))
      )}
    </Panel>
  );
}
