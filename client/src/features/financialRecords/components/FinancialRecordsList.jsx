import { useRef, useState } from 'react';
import { Link as RouterLink, useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import StatusChip from '../../../components/common/StatusChip';
import { InkPanel, NameCode, Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { displayFamily, monoFamily, palette, radius, sessionTone } from '../../../theme/tokens';
import {
  collectFinancialRecords,
  financialRecordsCsv,
  downloadFinancialRecords,
} from '../exportFinancialRecords';
import { formatDateTime, formatMoney, formatShortDateTime } from '../../../utils/format';
import { financialRecordsApi } from '../api';
import FinancialRecordFilters from './FinancialRecordFilters';

const mono = { fontFamily: monoFamily, fontSize: 13 };
const secondary = { fontSize: 12, color: 'text.secondary' };
const amountText = (row) =>
  row.currency === 'EGP'
    ? formatMoney(row.amount)
    : String(row.amount) + ' ' + (row.currency ?? '(currency unavailable)');
const methodText = (row) =>
  row.method === 'STRIPE' ? 'Stripe Test Mode' : row.method ? labelFor(row.method) : null;

const columns = [
  {
    field: 'relevantAt',
    headerName: 'Date (Cairo)',
    render: (row) => (
      <Box>
        <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
          {formatShortDateTime(row.relevantAt)}
        </Box>
        <Box sx={secondary}>{labelFor(row.dateKind)}</Box>
      </Box>
    ),
  },
  {
    field: 'student',
    headerName: 'Student',
    render: (row) => (
      <NameCode
        name={row.student.fullName ?? 'Unavailable student'}
        code={row.student.studentId ?? String(row.student._id)}
      />
    ),
  },
  {
    field: 'request',
    headerName: 'Extra-hours request',
    render: (row) => (
      <Box
        component="span"
        title={String(row.request)}
        sx={{
          ...mono,
          display: 'inline-block',
          maxWidth: 150,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          verticalAlign: 'bottom',
        }}
      >
        {String(row.request)}
      </Box>
    ),
  },
  {
    field: 'kind',
    headerName: 'Kind',
    render: (row) => (
      <Box>
        {labelFor(row.kind)}
        <Box sx={secondary}>
          {labelFor(row.settlementOption)}
          {methodText(row) && ` · ${methodText(row)}`}
        </Box>
      </Box>
    ),
  },
  {
    field: 'reference',
    headerName: 'Reference',
    render: (row) => (
      <Box sx={{ maxWidth: 190 }}>
        <Box sx={{ ...mono, overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.reference}>
          {row.reference}
        </Box>
        {row.recordReference !== row.reference && (
          <Box
            sx={{ ...secondary, overflow: 'hidden', textOverflow: 'ellipsis' }}
            title={row.recordReference}
          >
            {row.recordReference}
          </Box>
        )}
      </Box>
    ),
  },
  {
    field: 'status',
    headerName: 'Status',
    render: (row) => <StatusChip status={row.status} size="small" />,
  },
  {
    field: 'amount',
    headerName: 'Amount',
    align: 'right',
    render: (row) => (
      <Box component="span" sx={mono}>
        {amountText(row)}
      </Box>
    ),
  },
];

const staffColumns = columns.map((column) => {
  switch (column.field) {
    case 'request':
      return { ...column, headerName: 'Request ID' };
    case 'reference':
      return { ...column, headerName: 'Transaction / Deferred-charge reference', wrap: true };
    case 'kind':
      return {
        ...column,
        headerName: 'Settlement option',
        render: (row) => (
          <Box>
            <Box
              component="span"
              sx={{
                px: 0.75,
                py: 0.25,
                bgcolor: 'accent.50',
                color: 'accent.700',
                borderRadius: `${radius.block}px`,
                fontWeight: 600,
              }}
            >
              {labelFor(row.settlementOption)}
            </Box>
            <Box sx={{ ...secondary, mt: 0.25 }}>{methodText(row) ?? labelFor(row.kind)}</Box>
          </Box>
        ),
      };
    default:
      return column;
  }
});

// Every record behind the totals: the staff list through the same checked collector as the CSV
// export (same criteria), or the student's own pages
async function loadAll(staff, filters) {
  if (staff) return { data: await collectFinancialRecords(filters, financialRecordsApi.list) };
  const rows = [];
  let page = 1;
  let result;
  do {
    result = await financialRecordsApi.mine(page++);
    rows.push(...(result.data ?? []));
  } while (rows.length < (result.meta?.total ?? 0) && result.data?.length > 0);
  return { data: rows };
}

const isEgp = (row) => row.currency === 'EGP';
const sum = (rows) => rows.reduce((total, row) => total + (Number(row.amount) || 0), 0);

function totalsOf(rows) {
  const egp = rows.filter(isEgp);
  const paid = egp.filter((r) => r.kind === 'PAYMENT' && r.status === 'PAID');
  const pending = egp.filter((r) => ['PENDING', 'PAID_ACTIVATION_PENDING'].includes(r.status));
  const deferred = egp.filter((r) => r.kind === 'DEFERRED_CHARGE' && r.status === 'OUTSTANDING');
  const failed = rows.filter((r) => ['FAILED', 'CANCELLED'].includes(r.status));
  return {
    all: sum(egp),
    paid: sum(paid),
    pending: { amount: sum(pending), count: pending.length },
    deferred: {
      amount: sum(deferred),
      students: new Set(deferred.map((r) => String(r.student._id))).size,
    },
    failed: { amount: sum(failed.filter(isEgp)), count: failed.length },
  };
}

// REQ-97, REQ-98, REQ-99, REQ-100: each stored attempt is one row; settlement actions live elsewhere.
export default function FinancialRecordsList({ staff = false, children }) {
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
  const everything = useFetch(() => loadAll(staff, filters), [staff, filters]);
  const totals = everything.data ? totalsOf(everything.data) : null;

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
  function refresh() {
    reload();
    everything.reload();
  }
  const title = staff ? 'Extra-hours financial records' : 'My extra-hours financial history';
  const scope =
    staff && Object.values(filters).some(Boolean) ? 'matching the filters' : 'all records';
  const CollectedPanel = staff ? Panel : InkPanel;
  const collectedCaption = staff ? 'text.secondary' : 'rgba(255,255,255,.72)';

  return (
    <PageLayout
      title={title}
      subtitle="Each payment attempt is shown separately. Outstanding deferred charges remain due with the university installment."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: title }]}
      showSearch={!staff}
      actions={
        <>
          {staff && (
            <>
              <Button component={RouterLink} to="/" variant="outlined" startIcon={<HomeOutlined />}>
                Back to Home
              </Button>
              <Button
                variant="outlined"
                onClick={refresh}
                disabled={loading}
                startIcon={<RefreshRounded />}
              >
                Refresh
              </Button>
            </>
          )}
          {staff && (
            <Button
              variant="contained"
              startIcon={<DownloadRounded />}
              onClick={exportRecords}
              loading={isExporting}
              disabled={loading || Boolean(error) || isExporting || !meta?.total}
            >
              Export
            </Button>
          )}
          {!staff && (
            <>
              <Button variant="outlined" onClick={refresh} disabled={loading}>
                Refresh
              </Button>
              <Button component={RouterLink} to="/" variant="outlined">
                Back to Home
              </Button>
            </>
          )}
        </>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          mb: 2,
          gridTemplateColumns: {
            xs: '1fr',
            sm: '1fr 1fr',
            [staff ? 'md' : 'lg']: '1.35fr 1fr 1fr 1fr',
          },
        }}
      >
        <CollectedPanel>
          <TotalLabel color={staff ? 'success.main' : undefined} textColor={collectedCaption}>
            Collected · {scope}
          </TotalLabel>
          <Typography
            sx={{
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: staff ? 30 : 36,
              letterSpacing: '-0.04em',
              lineHeight: 1.2,
            }}
          >
            {totals ? formatMoney(totals.paid) : everything.error ? '—' : '…'}
          </Typography>
          {totals && totals.all > 0 && (
            <>
              {staff ? (
                <Box
                  role="progressbar"
                  aria-label="Share collected"
                  aria-valuenow={Math.round((totals.paid / totals.all) * 100)}
                  sx={{
                    bgcolor: 'divider',
                    borderRadius: 99,
                    height: 8,
                    mt: 1.25,
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      width: `${(totals.paid / totals.all) * 100}%`,
                      height: '100%',
                      bgcolor: 'success.main',
                      borderRadius: 99,
                    }}
                  />
                </Box>
              ) : (
                <Box
                  role="img"
                  aria-label="Paid, awaiting payment and deferred shares"
                  sx={{ display: 'flex', gap: '4px', height: 8, mt: 1.25 }}
                >
                  {[
                    [totals.paid, palette.successSolid],
                    [totals.pending.amount, palette.ember[500]],
                    [totals.deferred.amount, sessionTone('TUTORIAL').bg],
                  ]
                    .filter(([amount]) => amount > 0)
                    .map(([amount, color]) => (
                      <Box key={color} sx={{ flex: amount, bgcolor: color, borderRadius: 99 }} />
                    ))}
                </Box>
              )}
              <Typography sx={{ fontSize: 13, color: collectedCaption, mt: 1 }}>
                of {formatMoney(totals.all)} in these records
              </Typography>
            </>
          )}
          {everything.error && (
            <Typography sx={{ fontSize: 13, color: collectedCaption, mt: 0.5 }}>
              Totals couldn't be loaded.{' '}
              <Box
                component="button"
                type="button"
                onClick={everything.reload}
                sx={{ all: 'unset', cursor: 'pointer', color: palette.ember[500], fontWeight: 600 }}
              >
                Try again
              </Box>
            </Typography>
          )}
        </CollectedPanel>
        <TotalCard
          color={staff ? 'secondary.main' : undefined}
          label="Deferred to the next installment"
          value={totals ? formatMoney(totals.deferred.amount) : '—'}
          sub={
            totals &&
            `${totals.deferred.students} ${totals.deferred.students === 1 ? 'student' : 'students'} · outstanding`
          }
          action={
            staff && (
              <Button
                size="small"
                variant="text"
                sx={{ px: 0, color: 'accent.700' }}
                onClick={() => updateFilters({ ...filters, settlementOption: 'NEXT_INSTALLMENT' })}
              >
                See deferred charges
              </Button>
            )
          }
        />
        <TotalCard
          color={staff ? 'warning.main' : undefined}
          label="Awaiting payment"
          value={totals ? formatMoney(totals.pending.amount) : '—'}
          sub={totals && `${totals.pending.count} pending or activating`}
        />
        <TotalCard
          color={staff ? 'error.main' : undefined}
          label="Failed or cancelled"
          value={
            totals
              ? `${totals.failed.count} ${totals.failed.count === 1 ? 'attempt' : 'attempts'}`
              : '—'
          }
          sub={totals && formatMoney(totals.failed.amount)}
          action={
            staff && (
              <Button
                size="small"
                variant="text"
                sx={{ px: 0, color: 'accent.700' }}
                onClick={() => updateFilters({ ...filters, status: 'FAILED' })}
              >
                See failed
              </Button>
            )
          }
        />
      </Box>

      <Panel
        flush
        aria-label="Financial records"
        sx={
          staff
            ? {
                '& table': { minWidth: 760, fontSize: 14 },
                '& thead th': {
                  py: 1.25,
                  fontSize: 11,
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase',
                  whiteSpace: 'normal',
                },
                '& tbody td': { py: 1, height: 48 },
              }
            : undefined
        }
      >
        {staff && (
          <FinancialRecordFilters values={filters} onChange={updateFilters} error={error} />
        )}
        <DenseTable
          columns={staff ? staffColumns : columns}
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
          serverPageSize={meta?.limit ?? 20}
          onPageChange={setPage}
          emptyTitle={
            staff ? 'No extra-hours financial records' : 'No extra-hours financial history'
          }
          emptyDescription={
            staff
              ? 'No records match the current criteria. Clear search and filters to see all records.'
              : 'Records appear after a payment attempt or a confirmed installment deferral.'
          }
        />
      </Panel>
      {children}
    </PageLayout>
  );
}

/** A glass total: label, a big Sora figure, one line under it, and an optional action. */
function TotalLabel({ children, color, textColor = 'text.secondary' }) {
  return (
    <Typography
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        fontSize: color ? 12 : 13,
        color: textColor,
        ...(color && { textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }),
      }}
    >
      {color && (
        <Box
          component="span"
          aria-hidden
          sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }}
        />
      )}
      {children}
    </Typography>
  );
}

function TotalCard({ label, value, sub, action, color }) {
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
      <TotalLabel color={color}>{label}</TotalLabel>
      <Typography
        sx={{ fontFamily: displayFamily, fontWeight: 700, fontSize: 26, letterSpacing: '-0.03em' }}
      >
        {value}
      </Typography>
      {sub && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{sub}</Typography>}
      {action && <Box sx={{ mt: 1 }}>{action}</Box>}
    </Panel>
  );
}
