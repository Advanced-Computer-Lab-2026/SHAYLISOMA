import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import ReceiptLongRounded from '@mui/icons-material/ReceiptLongRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { WALLET_TX_TYPES } from '../../../constants/enums';
import { humanize } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { displayFamily, liquid, palette, tones } from '../../../theme/tokens';
import { formatDateTime, formatMoney } from '../../../utils/format';
import { walletApi } from '../api';

const PAGE_SIZE = 10;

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
  const [params, setParams] = useSearchParams();
  const requestedPage = Number(params.get('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const [selected, setSelected] = useState(null);
  const balance = useFetch(() => walletApi.getBalance(), []);
  const history = useFetch(() => walletApi.listTransactions({ page, limit: PAGE_SIZE }), [page]);
  const pageCount = history.meta ? Math.ceil(history.meta.total / PAGE_SIZE) : 0;

  return (
    <PageLayout
      title="My wallet"
      subtitle="Your available balance and every credit or payment, in one place."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My wallet' }]}
      maxWidth={1040}
    >
      <Box sx={{ mb: 2 }}>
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
            <Card
              sx={{
                ...liquid.card,
                p: 3,
                background: alpha(palette.ink[900], 0.92),
                color: palette.paper,
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 2,
                justifyContent: 'space-between',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box
                  sx={{
                    display: 'grid',
                    placeItems: 'center',
                    width: 48,
                    height: 48,
                    borderRadius: 4,
                    bgcolor: palette.ember[500],
                    color: palette.ink[900],
                  }}
                >
                  <AccountBalanceWalletRounded />
                </Box>
                <Box>
                  <Typography sx={{ fontSize: 13, color: palette.ink[300] }}>
                    Available balance
                  </Typography>
                  <Typography
                    sx={{
                      fontFamily: displayFamily,
                      fontWeight: 600,
                      fontSize: { xs: 28, sm: 36 },
                      lineHeight: 1.2,
                    }}
                  >
                    {formatMoney(balance.data.balance)}
                  </Typography>
                </Box>
              </Box>
              <Typography sx={{ maxWidth: 280, fontSize: 13, color: palette.ink[300] }}>
                Refunds are credited here. Use your balance for extra-hours payments.
              </Typography>
            </Card>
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
                p: 3,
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
              <Box aria-label="Transaction history">
                {history.data.map((tx) => {
                  const isCredit = tx.type === WALLET_TX_TYPES.CREDIT;
                  const tone = isCredit ? tones.green : tones.red;
                  const Arrow = isCredit ? ArrowDownwardRounded : ArrowUpwardRounded;
                  return (
                    <ButtonBase
                      component="div"
                      role="button"
                      key={tx._id}
                      onClick={() => setSelected(tx)}
                      aria-label={`View transaction: ${tx.reason}, ${isCredit ? 'credit' : 'debit'} ${formatMoney(tx.amount)}`}
                      sx={{
                        width: '100%',
                        textAlign: 'left',
                        display: 'grid',
                        gridTemplateColumns: 'auto minmax(0, 1fr) auto',
                        gap: { xs: 1, sm: 2 },
                        alignItems: 'center',
                        px: { xs: 2, sm: 3 },
                        py: 1,
                        borderTop: 1,
                        borderColor: 'divider',
                        '&:hover, &.Mui-focusVisible': { bgcolor: alpha(palette.paper, 0.7) },
                      }}
                    >
                      {/* Credit or debit: a small glass bead tinted by the direction of the money */}
                      <Box
                        aria-hidden
                        sx={{
                          ...liquid.tile,
                          width: 32,
                          height: 32,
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
                        <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
                          {tx.reason}
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }}>
                          {formatDateTime(tx.createdAt)}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right' }}>
                        <Typography
                          variant="mono"
                          component="p"
                          sx={{
                            fontSize: { xs: 13, sm: 15 },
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
                    </ButtonBase>
                  );
                })}
              </Box>
            )}
          </Card>
        )}
      </FadeIn>

      {pageCount > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
          <Pagination
            count={pageCount}
            page={page}
            onChange={(_event, next) =>
              setParams((current) => {
                const updated = new URLSearchParams(current);
                updated.set('page', String(next));
                return updated;
              })
            }
          />
        </Box>
      )}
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
