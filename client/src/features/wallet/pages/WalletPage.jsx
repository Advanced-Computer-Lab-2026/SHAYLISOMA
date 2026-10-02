import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Pagination from '@mui/material/Pagination';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import PageLayout from '../../../components/layout/PageLayout';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { humanize } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber, FadeIn, Stagger, StaggerItem } from '../../../motion';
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
      <FadeIn variant="word" sx={{ px: 0.5, mb: 2.5 }}>
        <Typography variant="overline" component="p" sx={{ color: 'text.disabled' }}>
          Current balance
        </Typography>
        {balance.error ? (
          <ErrorState
            title="We couldn't load your balance"
            error={balance.error}
            onRetry={balance.reload}
          />
        ) : balance.data ? (
          <Typography
            component="p"
            sx={{ fontSize: 44, fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.1 }}
          >
            <AnimatedNumber
              value={balance.data.balance}
              format={(amount) => formatMoney(Math.round(amount))}
            />
          </Typography>
        ) : (
          <Skeleton width={220} height={56} />
        )}
        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
          Refunds are credited here. Available for extra-hours payments.
        </Typography>
      </FadeIn>

      <FadeIn variant="word" delay={0.15}>
        <Card sx={{ overflow: 'hidden', opacity: history.loading && history.data ? 0.6 : 1 }}>
          <Typography variant="h6" component="h2" sx={{ px: 2.5, pt: 2, pb: 1.25 }}>
            Transactions
          </Typography>

          {history.loading && !history.data && (
            <Box sx={{ px: 2.5, pb: 2 }}>
              {[0, 1, 2].map((row) => (
                <Skeleton key={row} height={52} />
              ))}
            </Box>
          )}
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
                return (
                  <StaggerItem
                    key={tx._id}
                    index={index}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr) auto',
                      gap: 2,
                      alignItems: 'center',
                      px: 2.5,
                      py: 1.5,
                      borderTop: '1px solid rgba(0,0,0,.05)',
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 500 }}>{tx.reason}</Typography>
                      <Typography sx={{ fontSize: 12, color: 'text.disabled' }}>
                        {formatDateTime(tx.createdAt)}
                        {related ? ` · ${related}` : ''}
                      </Typography>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography
                        variant="mono"
                        component="p"
                        sx={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: isCredit ? 'success.main' : '#C4140B',
                        }}
                      >
                        {isCredit ? '+ ' : '− '}
                        {formatMoney(tx.amount)}
                      </Typography>
                      <Typography
                        variant="mono"
                        component="p"
                        sx={{ fontSize: 11, color: 'text.disabled' }}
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
      </FadeIn>

      {pageCount > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
          <Pagination count={pageCount} page={page} onChange={(_event, next) => setPage(next)} />
        </Box>
      )}
    </PageLayout>
  );
}
