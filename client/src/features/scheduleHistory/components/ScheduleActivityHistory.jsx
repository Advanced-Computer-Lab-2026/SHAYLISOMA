import { useState } from 'react';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import HistoryRail from '../../../components/common/HistoryRail';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { scheduleHistoryApi } from '../api';

const PAGE_SIZE = 20;
const EXPORT_PAGE_SIZE = 100;
const ACTIONS = [
  { value: 'processed', label: 'Processed' },
  { value: 'reopened', label: 'Reopened' },
];

const actionLabel = (action) => action[0].toUpperCase() + action.slice(1);
const eventTitle = (item) => `${actionLabel(item.action)} schedule · version ${item.scheduleVersion}`;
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

const tableColumns = [
  {
    field: 'studentId',
    headerName: 'Student ID',
    render: (row) => <Typography variant="mono">{row.studentId}</Typography>,
  },
  {
    field: 'action',
    headerName: 'Action',
    render: (row) => (
      <Chip
        size="small"
        label={actionLabel(row.action)}
        color={row.action === 'reopened' ? 'warning' : 'success'}
      />
    ),
  },
  {
    field: 'scheduleVersion',
    headerName: 'Version',
    render: (row) => <Typography variant="mono">v{row.scheduleVersion}</Typography>,
  },
  {
    field: 'staffFullName',
    headerName: 'Staff member',
    minWidth: 210,
    render: (row) => (
      <Box>
        <Typography>{row.staffFullName}</Typography>
        <Typography variant="mono" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {row.staffEmail}
        </Typography>
      </Box>
    ),
  },
  { field: 'staffRole', headerName: 'Role' },
  {
    field: 'occurredAt',
    headerName: 'Date and time',
    render: (row) => <Typography variant="mono">{formatDateTime(row.occurredAt)}</Typography>,
  },
  { field: 'reason', headerName: 'Reopening reason', wrap: true, minWidth: 200 },
];

function csvCell(value) {
  const safe = String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/^([=+\-@])/, "'$1");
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

// REQ-123–126: shared by the global history page and selected advising student details.
export default function ScheduleActivityHistory({ studentId }) {
  const isGlobal = !studentId;
  const [filters, setFilters] = useState({ search: '', action: '', fromDate: '', toDate: '' });
  const [page, setPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const search = filters.search;
  const query = {
    ...(studentId && { studentId }),
    ...(isGlobal && { search, action: filters.action, fromDate: filters.fromDate, toDate: filters.toDate }),
    page,
    limit: PAGE_SIZE,
  };
  const { data, meta, loading, error, reload } = useFetch(
    () => scheduleHistoryApi.list(query),
    [studentId, search, filters.action, filters.fromDate, filters.toDate, page],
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
      <Card sx={{ p: { xs: 2, sm: 3 } }}>
        <Typography variant="h6" sx={{ mb: 2 }}>Schedule activity history</Typography>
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
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'end', mt: 2 }}>
            <Button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Previous</Button>
            <Typography variant="mono">{meta.page} / {Math.ceil(meta.total / meta.limit)}</Typography>
            <Button
              disabled={page >= Math.ceil(meta.total / meta.limit)}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </Button>
          </Stack>
        )}
      </Card>
    );
  }

  return (
    <Stack spacing={2}>
      <FilterBar
        values={filters}
        onChange={updateFilters}
        actionFilterNames={['fromDate', 'toDate']}
        searchPlaceholder="Search student ID, staff name or GUC email"
        filters={[{ name: 'action', label: 'Action', options: ACTIONS }]}
        resultCount={meta?.total}
        resultLabel="history entries"
        actions={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField
              size="small"
              type="date"
              label="From"
              value={filters.fromDate}
              onChange={(event) => updateFilters({ ...filters, fromDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'From date' } }}
            />
            <TextField
              size="small"
              type="date"
              label="To"
              value={filters.toDate}
              onChange={(event) => updateFilters({ ...filters, toDate: event.target.value })}
              slotProps={{ inputLabel: { shrink: true }, htmlInput: { 'aria-label': 'To date' } }}
            />
            <Button
              variant="outlined"
              startIcon={<DownloadRounded />}
              disabled={isExporting || !meta?.total}
              onClick={exportDisplayedHistory}
            >
              {isExporting ? 'Exporting…' : 'Export CSV'}
            </Button>
          </Stack>
        }
      />
      <DataTable
        columns={tableColumns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        total={meta?.total}
        page={meta?.page ?? page}
        pageSize={meta?.limit ?? PAGE_SIZE}
        onPageChange={setPage}
        emptyTitle="No history entries"
        emptyDescription="Processing and reopening actions will appear here when recorded."
      />
    </Stack>
  );
}
