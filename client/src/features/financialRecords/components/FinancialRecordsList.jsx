import { useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import {
  collectFinancialRecords,
  financialRecordsCsv,
  downloadFinancialRecords,
} from '../exportFinancialRecords';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { financialRecordsApi } from '../api';
import FinancialRecordFilters from './FinancialRecordFilters';

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.5}>
        <Typography variant="body2">{row.student.fullName ?? 'Unavailable student'}</Typography>
        <Typography variant="mono">{row.student.studentId ?? String(row.student._id)}</Typography>
      </Stack>
    ),
  },
  {
    field: 'kind',
    headerName: 'Record type',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.5}>
        <Typography variant="body2">{labelFor(row.kind)}</Typography>
        {row.method && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {row.method === 'STRIPE' ? 'Stripe Test Mode' : labelFor(row.method)}
          </Typography>
        )}
      </Stack>
    ),
  },
  {
    field: 'request',
    headerName: 'Extra-hours request',
    wrap: true,
    render: (row) => (
      <Typography variant="mono" sx={{ overflowWrap: 'anywhere' }}>
        {String(row.request)}
      </Typography>
    ),
  },
  {
    field: 'amount',
    headerName: 'Amount',
    render: (row) => (
      <Typography variant="mono">
        {row.currency === 'EGP'
          ? formatMoney(row.amount)
          : String(row.amount) + ' ' + (row.currency ?? '(currency unavailable)')}
      </Typography>
    ),
  },
  {
    field: 'settlementOption',
    headerName: 'Settlement option',
    wrap: true,
    render: (row) => labelFor(row.settlementOption),
  },
  {
    field: 'reference',
    headerName: 'Transaction / charge reference',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.5}>
        <Typography variant="mono" sx={{ overflowWrap: 'anywhere' }}>
          {row.reference}
        </Typography>
        {row.recordReference !== row.reference && (
          <Typography variant="caption" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
            {row.recordReference}
          </Typography>
        )}
      </Stack>
    ),
  },
  {
    field: 'relevantAt',
    headerName: 'Date (Cairo)',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.5}>
        <Typography variant="body2">{formatDateTime(row.relevantAt)}</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {labelFor(row.dateKind)}
        </Typography>
      </Stack>
    ),
  },
  {
    field: 'status',
    headerName: 'Current status',
    render: (row) => <StatusChip status={row.status} />,
  },
];

// REQ-97, REQ-98, REQ-99, REQ-100: each stored attempt is one row; no detail navigation or settlement actions.
export default function FinancialRecordsList({ staff = false }) {
  const toast = useToast();
  const exportLock = useRef(false);
  const [isExporting, setIsExporting] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const saved = staff ? location.state?.financialList : null;
  const [page, setPage] = useState(saved?.page ?? 1);
  const [filters, setFilters] = useState(
    saved?.filters ?? {
      search: '',
      settlementOption: '',
      status: '',
      fromDate: '',
      toDate: '',
    },
  );
  const { data, meta, loading, error, reload } = useFetch(
    () => (staff ? financialRecordsApi.list(page, filters) : financialRecordsApi.mine(page)),
    [staff, page, filters],
  );
  // REQ-127: staff API checks roles on every page; a synchronous lock prevents repeated clicks.
  async function exportRecords() {
    if (!staff || exportLock.current) return;
    exportLock.current = true;
    setIsExporting(true);
    try {
      const records = await collectFinancialRecords(filters, financialRecordsApi.list);
      if (!records.length) {
        toast.info('No financial records match the selected criteria.');
        return;
      }
      downloadFinancialRecords(financialRecordsCsv(records, { labelFor, formatDateTime }));
      toast.success('Exported ' + records.length + ' financial records');
    } catch (exportError) {
      toast.error(exportError);
    } finally {
      exportLock.current = false;
      setIsExporting(false);
    }
  }
  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }
  const title = staff ? 'Extra-hours financial records' : 'My extra-hours financial history';
  return (
    <PageLayout
      title={title}
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: title }]}
      actions={
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
          {staff && (
            <Button
              variant="contained"
              onClick={exportRecords}
              loading={isExporting}
              disabled={loading || Boolean(error) || isExporting || !meta?.total}
            >
              Export CSV
            </Button>
          )}
          <Button variant="outlined" onClick={reload} disabled={loading}>
            Refresh
          </Button>
          <Button component={RouterLink} to="/" variant="outlined">
            Back to Home
          </Button>
        </Stack>
      }
    >
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        Each payment attempt is shown separately. Outstanding deferred charges remain due with the
        university installment.
      </Typography>
      {staff && (
        <FinancialRecordFilters
          values={filters}
          onChange={updateFilters}
          resultCount={meta?.total}
          error={error}
        />
      )}
      <DataTable
        columns={columns}
        rows={data}
        onRowClick={
          staff
            ? (row) =>
                navigate(
                  '/extra-hours-financial-records/' +
                    (row.kind === 'PAYMENT' ? 'payments' : 'deferred-charges') +
                    '/' +
                    row._id,
                  { state: { financialList: { page, filters } } },
                )
            : undefined
        }
        getRowId={(row) => row.kind + ':' + row._id}
        loading={loading}
        error={error}
        onRetry={reload}
        total={meta?.total}
        page={page}
        onPageChange={setPage}
        emptyTitle={staff ? 'No extra-hours financial records' : 'No extra-hours financial history'}
        emptyDescription={
          staff
            ? 'No records match the current criteria. Clear search and filters to see all records.'
            : 'Records appear after a payment attempt or a confirmed installment deferral.'
        }
      />
    </PageLayout>
  );
}
