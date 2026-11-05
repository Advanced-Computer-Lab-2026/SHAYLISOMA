import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatMoney } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { settlementApi } from '../api';

// REQ-90/91/92: payment is a separate confirmation; no change occurs while choosing a button.
export default function SettlementActions({ id, onSettled }) {
  const { data, loading, error, reload } = useFetch(() => settlementApi.get(id), [id]);
  const [search, setSearch] = useSearchParams();
  const checkout = search.get('checkout');
  const [choice, setChoice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const toast = useToast();

  useEffect(() => {
    if (checkout !== 'success') return;
    let cancelled = false;
    async function verify() {
      try {
        await settlementApi.confirm(id);
        if (!cancelled) {
          setSearch({}, { replace: true });
          reload();
          onSettled();
        }
      } catch (error) {
        if (!cancelled) setFailure(error.message);
      }
    }
    verify();
    return () => {
      cancelled = true;
    };
  }, [id, checkout, reload, onSettled, setSearch]);

  async function perform() {
    setBusy(true);
    setFailure('');
    try {
      const result =
        choice === 'CHECK'
          ? await settlementApi.confirm(id)
          : choice === 'DEFER'
            ? await settlementApi.defer(id)
            : await settlementApi.pay(id, choice);
      if (result.data.url) {
        window.location.assign(result.data.url);
        return;
      }
      toast.success(
        choice === 'DEFER'
          ? 'Added to your next installment. Approved extra hours are active.'
          : 'Payment confirmed. Approved extra hours are active.',
      );
      setChoice(null);
      reload();
      onSettled();
    } catch (error) {
      setFailure(error.message);
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingState variant="details" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const settled = ['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(data.request.settlementStatus);
  const reserved = Boolean(data.payment);
  return (
    <Card sx={{ p: 3, mt: 2 }}>
      <Stack spacing={2}>
        <Typography variant="h6">Settle approved extra hours</Typography>
        <Typography>Amount due: {formatMoney(data.request.totalCost)}</Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Wallet balance: {formatMoney(data.balance)}
        </Typography>
        {failure && <Alert severity="error">{failure}</Alert>}
        {checkout === 'cancelled' && !settled && (
          <Alert severity="info">
            Checkout was cancelled. No hours have been activated. You can resume the checkout.
          </Alert>
        )}
        {settled ? (
          <Alert severity="success">
            {labelFor(data.request.settlementStatus)}. Approved hours and courses are active.
            {data.deferredCharge && (
              <Typography component="p" sx={{ mt: 1 }}>
                {formatMoney(data.deferredCharge.amount)} outstanding for your next university
                installment. Your wallet has not been charged.
              </Typography>
            )}
          </Alert>
        ) : (
          <>
            <Typography sx={{ color: 'text.secondary' }}>
              Pay now using one method, or confirm adding the amount to your next university
              installment. Card details are entered only in Stripe test checkout.
            </Typography>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant="contained"
                disabled={busy || reserved || data.balance < data.request.totalCost}
                onClick={() => setChoice('WALLET')}
              >
                Pay now with wallet
              </Button>
              <Button variant="outlined" disabled={busy} onClick={() => setChoice('STRIPE')}>
                {reserved ? 'Resume Stripe test checkout' : 'Pay now with Stripe (test)'}
              </Button>
              <Button
                variant="outlined"
                disabled={busy || reserved}
                onClick={() => setChoice('DEFER')}
              >
                Add to next installment
              </Button>
              {reserved && (
                <Button disabled={busy} onClick={() => setChoice('CHECK')}>
                  Check payment status
                </Button>
              )}
            </Stack>
            {data.balance < data.request.totalCost && (
              <Typography sx={{ color: 'text.secondary' }}>
                Your wallet cannot cover the full amount.
              </Typography>
            )}
          </>
        )}
      </Stack>
      <ConfirmDialog
        open={Boolean(choice)}
        title={
          choice === 'DEFER'
            ? 'Add to next university installment?'
            : choice === 'CHECK'
              ? 'Verify gateway payment?'
              : 'Confirm payment choice?'
        }
        message={
          choice === 'DEFER'
            ? 'Confirm an outstanding charge of ' +
              formatMoney(data.request.totalCost) +
              ' for your next university installment? Approved hours and courses will activate immediately. Your wallet and card will not be charged.'
            : choice === 'WALLET'
              ? 'Deduct ' +
                formatMoney(data.request.totalCost) +
                ' from your wallet and activate the approved hours and courses?'
              : choice === 'CHECK'
                ? 'The server will verify payment directly with Stripe.'
                : 'Continue to Stripe test checkout for ' +
                  formatMoney(data.request.totalCost) +
                  '?'
        }
        confirmLabel={
          choice === 'DEFER'
            ? 'Confirm installment'
            : choice === 'WALLET'
              ? 'Pay and activate'
              : 'Continue'
        }
        loading={busy}
        onConfirm={perform}
        onClose={() => setChoice(null)}
      />
    </Card>
  );
}
