import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { humanize, labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber, FadeIn } from '../../../motion';
import { displayFamily, liquid, monoFamily, palette, tones } from '../../../theme/tokens';
import { formatDate, formatDateTime, formatMoney } from '../../../utils/format';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { walletApi } from '../api';

const PAGE_SIZE = 10;
// Approved extra-hours requests are few per student: one page holds them all
const REQUEST_LIMIT = 100;

// "ExtraHoursRequest" -> "Extra-hours request" (the Sprint 2 models a transaction can point to)
const RELATED_LABELS = {
  ExtraHoursRequest: 'Extra-hours request',
  Payment: 'Payment',
  DeferredCharge: 'Deferred charge',
};

const relatedLabel = (tx) => {
  if (!tx.relatedModel) return null;
  const name = RELATED_LABELS[tx.relatedModel] ?? humanize(tx.relatedModel);
  const reference = tx.relatedId ? ` #${String(tx.relatedId).slice(-6).toUpperCase()}` : '';
  return `${name}${reference}`;
};

const TABS = [
  { value: 'activity', label: 'Wallet activity' },
  { value: 'payments', label: 'Extra-hours payments' },
  { value: 'deferred', label: 'Deferred charges' },
];

const mono = { fontFamily: monoFamily, fontSize: 13 };
const muted = 'rgba(255,255,255,.7)';

const activityColumns = [
  {
    field: 'reason',
    headerName: 'Activity',
    wrap: true,
    render: (tx) => {
      const isCredit = tx.type === WALLET_TX_TYPES.CREDIT;
      const tone = isCredit ? tones.green : tones.red;
      const Arrow = isCredit ? ArrowDownwardRounded : ArrowUpwardRounded;
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {/* Credit or debit: a small bead tinted by the direction of the money */}
          <Box
            aria-hidden
            sx={{
              width: 28,
              height: 28,
              flexShrink: 0,
              borderRadius: '9px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: tone.bg,
              color: tone.fg,
            }}
          >
            <Arrow sx={{ fontSize: 16 }} />
          </Box>
          <Box component="span" sx={{ fontWeight: 600 }}>
            {tx.reason}
          </Box>
        </Box>
      );
    },
  },
  {
    field: 'related',
    headerName: 'Reference',
    render: (tx) => (
      <Box component="span" sx={{ ...mono, color: 'text.secondary' }}>
        {relatedLabel(tx) ?? '—'}
      </Box>
    ),
  },
  {
    field: 'createdAt',
    headerName: 'Date',
    render: (tx) => (
      <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
        {formatDateTime(tx.createdAt)}
      </Box>
    ),
  },
  {
    field: 'amount',
    headerName: 'Amount',
    align: 'right',
    numeric: true,
    render: (tx) => {
      const isCredit = tx.type === WALLET_TX_TYPES.CREDIT;
      return (
        <Box
          component="span"
          sx={{ ...mono, fontWeight: 600, color: isCredit ? tones.green.fg : 'accent.700' }}
        >
          {isCredit ? '+ ' : '− '}
          {formatMoney(tx.amount)}
        </Box>
      );
    },
  },
  {
    field: 'balanceAfter',
    headerName: 'Balance',
    align: 'right',
    numeric: true,
    render: (tx) => (
      <Box component="span" sx={mono}>
        {formatMoney(tx.balanceAfter)}
      </Box>
    ),
  },
];

const requestColumns = [
  {
    field: 'courses',
    headerName: 'Courses',
    wrap: true,
    render: (row) => (
      <Box component="span" sx={{ fontWeight: 600 }}>
        {row.courses.map((course) => course.code).join(', ')}
      </Box>
    ),
  },
  { field: 'requestedHours', headerName: 'Extra hours', align: 'right', numeric: true },
  {
    field: 'totalCost',
    headerName: 'Total cost',
    align: 'right',
    render: (row) => (
      <Box component="span" sx={mono}>
        {formatMoney(row.totalCost)}
      </Box>
    ),
  },
  {
    field: 'settlementOption',
    headerName: 'Option',
    render: (row) => (row.settlementOption ? labelFor(row.settlementOption) : 'Not selected'),
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement',
    render: (row) => <StatusChip status={row.settlementStatus} size="small" />,
  },
  {
    field: 'decidedAt',
    headerName: 'Approved',
    render: (row) => (
      <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
        {formatDate(row.decidedAt)}
      </Box>
    ),
  },
];

// REQ-89: balance + history (refund credits and payment debits, with amount, date, related
// request or payment, and the resulting balance). One screen (docs/approved-designs/Wallet):
// the balance (black), the payment waiting for you, what is deferred, then the tabbed activity.
export default function WalletPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const tab = TABS.some((entry) => entry.value === params.get('tab'))
    ? params.get('tab')
    : 'activity';
  const [selected, setSelected] = useState(null);
  const balance = useFetch(() => walletApi.getBalance(), []);
  const history = useFetch(() => walletApi.listTransactions({ page, limit: PAGE_SIZE }), [page]);
  // Approved extra-hours requests: the payment waiting, the deferred total and two of the tabs
  const requests = useFetch(() => extraHoursReviewApi.mine({ page: 1, limit: REQUEST_LIMIT }), []);

  const setParam = (key, value) =>
    setParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set(key, String(value));
      if (key === 'tab') updated.delete('page');
      return updated;
    });

  const approved = requests.data ?? [];
  const waiting = approved.find((row) => row.settlementStatus === 'AWAITING_PAYMENT_CHOICE');
  const settled = approved.filter((row) => row.settlementStatus !== 'NOT_APPLICABLE');
  const deferred = approved.filter(
    (row) => row.settlementStatus === 'DEFERRED_TO_NEXT_INSTALLMENT',
  );
  const deferredTotal = deferred.reduce((sum, row) => sum + (Number(row.totalCost) || 0), 0);
  const openRequest = (row) => navigate(`/approved-extra-hours/${row._id}`);

  return (
    <PageLayout
      title="My wallet"
      subtitle="Your available balance and every credit or payment, in one place."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My wallet' }]}
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          mb: 2,
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '340px minmax(0, 1fr) 240px' },
        }}
      >
        {/* The balance: the page's black focal card */}
        {balance.error ? (
          <Panel>
            <ErrorState
              title="We couldn't load your balance"
              error={balance.error}
              onRetry={balance.reload}
            />
          </Panel>
        ) : (
          <FadeIn variant="drop">
            <InkPanel sx={{ height: '100%' }}>
              <Typography sx={{ fontSize: 13, color: muted }}>Available balance</Typography>
              <Box
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 700,
                  fontSize: { xs: 34, sm: 42 },
                  letterSpacing: '-0.04em',
                  lineHeight: 1.15,
                  my: 0.5,
                }}
              >
                {balance.data ? (
                  <AnimatedNumber value={Number(balance.data.balance) || 0} format={formatMoney} />
                ) : (
                  <Skeleton
                    aria-label="Loading balance"
                    sx={{ bgcolor: 'rgba(255,255,255,.12)', width: 200 }}
                  />
                )}
              </Box>
              <Typography sx={{ fontSize: 13, color: muted }}>
                Refunds are credited here. Use your balance for extra-hours payments.
              </Typography>
            </InkPanel>
          </FadeIn>
        )}

        {/* The one main action: a payment waiting for a choice */}
        {waiting ? (
          <Box
            component="section"
            aria-label="Payment waiting for you"
            sx={{
              borderRadius: '24px',
              p: '20px 24px',
              color: '#FFFFFF',
              background: `linear-gradient(135deg, ${palette.accent[500]} 0%, #5B5BE6 60%, #5B2FB8 100%)`,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
              <Typography sx={{ fontSize: 13, color: palette.ember[300] }}>
                Payment waiting for you
              </Typography>
              <Typography
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 22,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.25,
                }}
              >
                {waiting.requestedHours} extra credit{' '}
                {waiting.requestedHours === 1 ? 'hour' : 'hours'} · {formatMoney(waiting.totalCost)}
              </Typography>
              <Typography sx={{ fontSize: 13, opacity: 0.85 }}>
                Approved {formatDate(waiting.decidedAt)}. Choose how to pay so your schedule can be
                processed.
              </Typography>
            </Box>
            <Button
              component={RouterLink}
              to={`/approved-extra-hours/${waiting._id}`}
              variant="contained"
              sx={{
                bgcolor: '#FFFFFF',
                color: 'grey.900',
                '&:hover': { bgcolor: '#FFFFFF' },
              }}
            >
              Choose how to pay
            </Button>
          </Box>
        ) : (
          <Panel sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              Payment waiting for you
            </Typography>
            <Typography
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 22,
                letterSpacing: '-0.03em',
              }}
            >
              {requests.loading ? '…' : 'Nothing to pay'}
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {requests.error
                ? requests.error.message
                : 'Approved extra hours that need a payment choice appear here.'}
            </Typography>
          </Panel>
        )}

        <Panel>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Deferred to next installment
          </Typography>
          <Typography
            sx={{
              fontFamily: displayFamily,
              fontWeight: 700,
              fontSize: 28,
              letterSpacing: '-0.04em',
            }}
          >
            {formatMoney(deferredTotal)}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            {deferred.length
              ? `${deferred.length} ${deferred.length === 1 ? 'request' : 'requests'} deferred`
              : 'Nothing deferred'}
          </Typography>
        </Panel>
      </Box>

      <Panel flush>
        <PanelBar end="Times in Cairo">
          <PillTabs
            label="Wallet views"
            value={tab}
            onChange={(value) => setParam('tab', value)}
            items={TABS.map((entry) => ({
              ...entry,
              count:
                entry.value === 'payments'
                  ? requests.data && settled.length
                  : entry.value === 'deferred'
                    ? requests.data && deferred.length
                    : undefined,
            }))}
          />
        </PanelBar>
        {tab === 'activity' ? (
          <DenseTable
            columns={activityColumns}
            rows={history.data}
            loading={history.loading}
            error={history.error}
            onRetry={history.reload}
            total={history.meta?.total ?? 0}
            page={page}
            serverPageSize={PAGE_SIZE}
            onPageChange={(next) => setParam('page', next)}
            onRowClick={setSelected}
            emptyIcon={ReceiptLongRounded}
            emptyTitle="No transactions yet"
            emptyDescription="Refunds and wallet payments will appear here."
          />
        ) : (
          <DenseTable
            columns={requestColumns}
            rows={tab === 'payments' ? settled : deferred}
            loading={requests.loading}
            error={requests.error}
            onRetry={requests.reload}
            onRowClick={openRequest}
            emptyIcon={ReceiptLongRounded}
            emptyTitle={tab === 'payments' ? 'No extra-hours payments yet' : 'No deferred charges'}
            emptyDescription={
              tab === 'payments'
                ? 'Approved extra-hours requests and how they were settled appear here.'
                : 'Requests you defer to your next installment appear here.'
            }
          />
        )}
      </Panel>

      <Drawer
        anchor="right"
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        slotProps={{
          paper: {
            sx: {
              ...liquid.card,
              width: { xs: '100%', sm: 440 },
              maxWidth: '100%',
              p: 3,
              boxSizing: 'border-box',
            },
          },
        }}
      >
        <Box role="region" aria-labelledby="wallet-transaction-title">
          <Box
            sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}
          >
            <Typography id="wallet-transaction-title" variant="h5" component="h2">
              Transaction details
            </Typography>
            <IconButton aria-label="Close transaction details" onClick={() => setSelected(null)}>
              <CloseRounded />
            </IconButton>
          </Box>
          {selected && (
            <DetailsCard
              columns={1}
              items={[
                { label: 'Reason', value: selected.reason },
                {
                  label: 'Type',
                  value: selected.type === WALLET_TX_TYPES.CREDIT ? 'Credit' : 'Debit',
                },
                { label: 'Amount', value: formatMoney(selected.amount) },
                { label: 'Date', value: formatDateTime(selected.createdAt) },
                { label: 'Balance after transaction', value: formatMoney(selected.balanceAfter) },
                { label: 'Related request or payment', value: relatedLabel(selected) },
              ]}
            />
          )}
        </Box>
      </Drawer>
    </PageLayout>
  );
}
