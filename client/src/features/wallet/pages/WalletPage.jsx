import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatCard from '../../../components/common/StatCard';
import PageLayout from '../../../components/layout/PageLayout';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { humanize, labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { walletApi } from '../api';

const PAGE_SIZE = 20;

// "ExtraHoursRequest" -> "Extra-hours request" (the Sprint 2 models a transaction can point to)
const RELATED_LABELS = {
  ExtraHoursRequest: 'Extra-hours request',
  Payment: 'Payment',
  DeferredCharge: 'Deferred charge',
};

const relatedLabel = (tx) => {
  if (!tx.relatedModel) return '—';
  const name = RELATED_LABELS[tx.relatedModel] ?? humanize(tx.relatedModel);
  const reference = tx.relatedId ? String(tx.relatedId).slice(-6).toUpperCase() : null;
  return (
    <>
      {name}
      {reference && (
        <Typography
          variant="mono"
          component="span"
          sx={{ display: 'block', fontSize: 11, color: 'text.secondary' }}
        >
          #{reference}
        </Typography>
      )}
    </>
  );
};

const columns = [
  {
    field: 'createdAt',
    headerName: 'Date',
    render: (tx) => <Typography variant="mono">{formatDateTime(tx.createdAt)}</Typography>,
  },
  { field: 'reason', headerName: 'Description', wrap: true, minWidth: 220 },
  { field: 'relatedModel', headerName: 'Related to', render: relatedLabel },
  { field: 'type', headerName: 'Type', render: (tx) => labelFor(tx.type) },
  {
    field: 'amount',
    headerName: 'Amount',
    align: 'right',
    numeric: true,
    render: (tx) => {
      const isCredit = tx.type === WALLET_TX_TYPES.CREDIT;
      return (
        <Typography
          variant="mono"
          sx={{ fontWeight: 600, color: isCredit ? 'success.main' : 'error.main' }}
        >
          {isCredit ? '+ ' : '− '}
          {formatMoney(tx.amount)}
        </Typography>
      );
    },
  },
  {
    field: 'balanceAfter',
    headerName: 'Balance after',
    align: 'right',
    numeric: true,
    render: (tx) => <Typography variant="mono">{formatMoney(tx.balanceAfter)}</Typography>,
  },
];

// REQ-89
export default function WalletPage() {
  const [page, setPage] = useState(1);
  const balance = useFetch(() => walletApi.getBalance(), []);
  const history = useFetch(() => walletApi.listTransactions({ page, limit: PAGE_SIZE }), [page]);

  return (
    <PageLayout
      title="My wallet"
      subtitle="Refunds are credited here and wallet payments are taken from here."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My wallet' }]}
    >
      <Box sx={{ maxWidth: 360, mb: 4 }}>
        {balance.loading && <LoadingState variant="cards" count={1} />}
        {balance.error && (
          <Card>
            <ErrorState
              title="We couldn't load your balance"
              error={balance.error}
              onRetry={balance.reload}
            />
          </Card>
        )}
        {balance.data && (
          <StatCard
            icon={AccountBalanceWalletRounded}
            tone="ink"
            label="Current balance"
            value={balance.data.balance}
            format={(amount) => formatMoney(Math.round(amount))}
            sub="Available for extra-hours payments"
          />
        )}
      </Box>

      <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
        Transaction history
      </Typography>
      <DataTable
        columns={columns}
        rows={history.data}
        loading={history.loading}
        error={history.error}
        onRetry={history.reload}
        total={history.meta?.total}
        page={page}
        onPageChange={setPage}
        pageSize={PAGE_SIZE}
        emptyIcon={ReceiptLongRounded}
        emptyTitle="No transactions yet"
        emptyDescription="Refunds and wallet payments will appear here."
      />
    </PageLayout>
  );
}
