import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PaymentSection from './PaymentSection';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../hooks/useToast';
import { labelFor } from '../../constants/labels';
import { formatMoney } from '../../utils/format';
import { paymentsApi } from './api';
import { canRetryGatewayAttempt } from './retryPayment';
import ConfirmDialog from '../../components/common/ConfirmDialog';

// REQ-91, REQ-93: hosted Stripe test Checkout; no payment credential inputs in Advisa.
export default function PaymentAction({ request, onPaid, bare = false }) {
  const {
    data: payment,
    loading,
    error,
    reload,
  } = useFetch(() => paymentsApi.latest(request._id), [request._id]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [isStatusUnknown, setIsStatusUnknown] = useState(false);
  const [retryOpen, setRetryOpen] = useState(false);
  const toast = useToast();
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('payment');
    if (!id || !/^[a-f0-9]{24}$/i.test(id)) return;
    const operation =
      params.get('paymentCancelled') === '1' ? paymentsApi.cancel : paymentsApi.reconcile;
    let mounted = true;
    async function complete() {
      try {
        const result = await operation(id);
        if (!mounted) return;
        const url = new URL(window.location.href);
        url.searchParams.delete('payment');
        url.searchParams.delete('paymentCancelled');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        if (result.data.status === 'PAID') onPaid();
        reload();
      } catch (error) {
        if (mounted) setFailure(error.message);
      }
    }
    complete();
    return () => {
      mounted = false;
    };
  }, [onPaid, reload]);
  async function checkPaymentStatus() {
    setBusy(true);
    try {
      const { data: latest } = await paymentsApi.latest(request._id);
      if (latest?.status === 'PAID') {
        toast.success('Payment successful. Approved hours and courses are active');
        onPaid();
        setIsStatusUnknown(false);
      } else if (latest?.status === 'FAILED' || latest?.status === 'CANCELLED') {
        setIsStatusUnknown(false);
      }
      reload();
    } catch {
      // Keep the status check available while the server is unreachable.
    } finally {
      setBusy(false);
    }
  }

  async function perform(action) {
    setBusy(true);
    setFailure('');
    try {
      const result = await action();
      if (result.data.status === 'PAID') {
        toast.success('Payment successful. Approved hours and courses are active');
        onPaid();
      } else if (result.data.status === 'FAILED') {
        setFailure('Payment failed. Your approved hours remain inactive');
      }
      reload();
      if (result.data.checkoutUrl && result.data.status === 'PENDING')
        window.location.assign(result.data.checkoutUrl);
    } catch (error) {
      setFailure(error.message);
      if (error.timedOut || error.status === 0) {
        setFailure('');
        setIsStatusUnknown(true);
        await checkPaymentStatus();
      } else {
        toast.error(error);
        reload();
      }
    } finally {
      setBusy(false);
    }
  }
  const canPay =
    request.decision === 'APPROVED' &&
    request.settlementOption === 'PAY_NOW' &&
    request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  if (!canPay && !payment) return null;
  return (
    <PaymentSection bare={bare} title="Pay for approved extra hours">
      <Stack spacing={bare ? 1.25 : 2}>
        <Typography variant="body1">Amount: {formatMoney(request.totalCost)}</Typography>
        <Alert severity="info">
          Stripe uses Test Mode. Use test cards only on the Stripe checkout page.
        </Alert>
        {(failure || error) && <Alert severity="error">{failure || error.message}</Alert>}
        {isStatusUnknown && (
          <Alert
            severity="info"
            action={
              <Button disabled={busy} onClick={checkPaymentStatus}>
                Check status
              </Button>
            }
          >
            The payment result is still being checked. Check its status before paying again.
          </Alert>
        )}
        {payment && (
          <Typography variant="body2">
            {labelFor(payment.method)} · {labelFor(payment.status)} · {payment.reference}
          </Typography>
        )}
        {payment?.status === 'PAID_ACTIVATION_PENDING' && (
          <Alert severity="warning">
            Payment was received. Activation is awaiting reconciliation. Do not pay again.
          </Alert>
        )}
        {canPay && !payment?.active && !isStatusUnknown && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              variant="contained"
              disabled={busy || loading}
              onClick={() => perform(() => paymentsApi.start(request._id, 'WALLET'))}
            >
              Pay with wallet
            </Button>
            <Button
              variant="outlined"
              disabled={busy || loading}
              onClick={() =>
                canRetryGatewayAttempt(payment)
                  ? setRetryOpen(true)
                  : perform(() => paymentsApi.start(request._id, 'STRIPE'))
              }
            >
              {canRetryGatewayAttempt(payment)
                ? 'Retry Stripe Test Mode payment'
                : 'Pay with Stripe Test Mode'}
            </Button>
          </Stack>
        )}
        {payment?.active && payment.status !== 'PAID' && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => perform(() => paymentsApi.reconcile(payment._id))}
            >
              Check existing payment
            </Button>
            {payment.status === 'PENDING' && (
              <Button
                disabled={busy}
                onClick={() => perform(() => paymentsApi.cancel(payment._id))}
              >
                Cancel checkout
              </Button>
            )}
          </Stack>
        )}
      </Stack>
      <ConfirmDialog
        open={retryOpen}
        title="Retry this gateway payment?"
        message={
          'Start a new Stripe Test Mode checkout for ' +
          formatMoney(request.totalCost) +
          '. The previous attempt stays in your records.'
        }
        confirmLabel="Retry payment"
        loading={busy}
        onClose={() => setRetryOpen(false)}
        onConfirm={async () => {
          await perform(() => paymentsApi.retry(payment._id));
          setRetryOpen(false);
        }}
      />
    </PaymentSection>
  );
}
