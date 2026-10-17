import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatCard from '../../../components/common/StatCard';
import PageLayout from '../../../components/layout/PageLayout';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { humanize } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn, Stagger, StaggerItem } from '../../../motion';
import { liquid, tones } from '../../../theme/tokens';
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
  if (!tx.relatedModel) return null;
  const name = RELATED_LABELS[tx.relatedModel] ?? humanize(tx.relatedModel);
  const reference = tx.relatedId ? ` #${String(tx.relatedId).slice(-6).toUpperCase()}` : '';
  return `${name}${reference}`;
};

// REQ-89: balance + history (refund credits and payment debits, with amount, date, related
// request or payment, and the resulting balance)
export default function WalletPage() {
  const [page, setPage] = useState(1);
  const balance = useFetch(() => walletApi.getBalance(), []);
  const history = useFetch(() => walletApi.listTransactions({ page, limit: PAGE_SIZE }), [page]);
  const pageCount = history.meta ? Math.ceil(history.meta.total / PAGE_SIZE) : 0;

  return (
    <PageLayout
      title="My wallet"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My wallet' }]}
      maxWidth={860}
    >
      <Box sx={{ mb: 2.5, maxWidth: { sm: 420 } }}>
        {balance.error ? (
          <Card>
            <ErrorState
              title="We couldn't load your balance"
              error={balance.error}
              onRetry={balance.reload}
            />
          </Card>
        ) : balance.data ? (
          <FadeIn variant="drop">
            <StatCard
              icon={AccountBalanceWalletRounded}
              label="Current balance"
              value={balance.data.balance}
              format={(amount) => formatMoney(Math.round(amount))}
              sub="Refunds are credited here. Available for extra-hours payments."
              tone="ink"
            />
          </FadeIn>
        ) : (
          <LoadingState variant="cards" count={1} />
        )}
      </Box>

      <FadeIn variant="drop" delay={0.15}>
        {history.loading && !history.data && <LoadingState variant="table" rows={4} columns={2} />}
        {(history.data || history.error) && (
          <Card sx={{ overflow: 'hidden', opacity: history.loading && history.data ? 0.6 : 1 }}>
            <Typography
              component="h2"
              sx={{
                fontSize: 17,
                fontWeight: 600,
                letterSpacing: '-0.02em',
                px: 2.5,
                pt: 2.25,
                pb: 1.25,
              }}
            >
              Transactions
            </Typography>

            {history.error && <ErrorState error={history.error} onRetry={history.reload} />}
            {history.data?.length === 0 && (
              <EmptyState
                icon={ReceiptLongRounded}
                title="No transactions yet"
                description="Refunds and wallet payments will appear here."
              />
            )}

            {history.data?.length > 0 && (
              <Stagger>
                {history.data.map((tx, index) => {
                  const isCredit = tx.type === WALLET_TX_TYPES.CREDIT;
                  const related = relatedLabel(tx);
                  const tone = isCredit ? tones.green : tones.red;
                  const Arrow = isCredit ? ArrowDownwardRounded : ArrowUpwardRounded;
                  return (
                    <StaggerItem
                      key={tx._id}
                      index={index}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                        gap: 1.75,
                        alignItems: 'center',
                        px: 2.5,
                        py: 1.75,
                        borderTop: '1px solid rgba(17,17,17,.06)',
                        transition: 'background-color 200ms',
                        '&:hover': { bgcolor: 'rgba(255,255,255,.45)' },
                      }}
                    >
                      {/* Credit or debit: a small glass bead tinted by the direction of the money */}
                      <Box
                        aria-hidden
                        sx={{
                          ...liquid.tile,
                          width: 36,
                          height: 36,
                          borderRadius: '12px',
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: tone.bg,
                          color: tone.fg,
                        }}
                      >
                        <Arrow sx={{ fontSize: 18 }} />
                      </Box>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: 15, fontWeight: 500 }}>{tx.reason}</Typography>
                        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>
                          {formatDateTime(tx.createdAt)}
                          {related ? ` · ${related}` : ''}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography
                          variant="mono"
                          component="p"
                          sx={{
                            fontSize: 15,
                            fontWeight: 600,
                            color: tone.fg,
                          }}
                        >
                          {isCredit ? '+ ' : '− '}
                          {formatMoney(tx.amount)}
                        </Typography>
                        <Typography
                          variant="mono"
                          component="p"
                          sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}
                        >
                          Bal. {formatMoney(tx.balanceAfter)}
                        </Typography>
                      </Box>
                    </StaggerItem>
                  );
                })}
              </Stagger>
            )}
          </Card>
        )}
      </FadeIn>

      {pageCount > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
          <Pagination count={pageCount} page={page} onChange={(_event, next) => setPage(next)} />
        </Box>
      )}
    </PageLayout>
  );
}
