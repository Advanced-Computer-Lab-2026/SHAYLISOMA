import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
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
import { glass, radius } from '../../theme/tokens';

function getCheckoutReturn() {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('payment');
  return id && /^[a-f0-9]{24}$/i.test(id)
    ? { id, cancelled: params.get('paymentCancelled') === '1' }
    : null;
}

// REQ-91, REQ-93: hosted Stripe test Checkout; no payment credential inputs in Advisa.
export default function PaymentAction({
  request,
  onPaid,
  bare = false,
  receiptLayout = false,
  manageLayout = false,
  walletShortfall = false,
}) {
  const {
    data: payment,
    loading,
    error,
    reload,
  } = useFetch(() => paymentsApi.latest(request._id), [request._id]);
  const [operation, setOperation] = useState(null);
  const operationInFlight = useRef(false);
  const checkoutNavigation = useRef(false);
  const [checkoutReturn] = useState(getCheckoutReturn);
  const [verifying, setVerifying] = useState(Boolean(checkoutReturn));
  const returnRequest = useRef(null);
  const busy = !!operation || verifying;
  const [failure, setFailure] = useState('');
  const [isStatusUnknown, setIsStatusUnknown] = useState(false);
  const [retryOpen, setRetryOpen] = useState(false);
  const toast = useToast();
  useEffect(() => {
    function restoreAfterCheckout(event) {
      if (!event.persisted || !checkoutNavigation.current) return;
      checkoutNavigation.current = false;
      operationInFlight.current = false;
      setOperation(null);
      setRetryOpen(false);
      reload();
    }
    window.addEventListener('pageshow', restoreAfterCheckout);
    return () => window.removeEventListener('pageshow', restoreAfterCheckout);
  }, [reload]);
  useEffect(() => {
    if (!checkoutReturn || getCheckoutReturn()?.id !== checkoutReturn.id) return;
    const reconcile = checkoutReturn.cancelled ? paymentsApi.cancel : paymentsApi.reconcile;
    // Reuse the in-flight request when effects are replayed in development.
    returnRequest.current ??= reconcile(checkoutReturn.id);
    let mounted = true;
    async function complete() {
      try {
        const result = await returnRequest.current;
        if (!mounted) return;
        const url = new URL(window.location.href);
        url.searchParams.delete('payment');
        url.searchParams.delete('paymentCancelled');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        if (result.data.status === 'PAID') onPaid();
        else reload();
      } catch (error) {
        if (mounted) setFailure(error.message);
      } finally {
        if (mounted) setVerifying(false);
      }
    }
    complete();
    return () => {
      mounted = false;
    };
  }, [checkoutReturn, onPaid, reload]);
  async function refreshPaymentStatus() {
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
    }
  }

  async function checkPaymentStatus() {
    if (verifying || operationInFlight.current) return;
    operationInFlight.current = true;
    setOperation('check');
    try {
      await refreshPaymentStatus();
    } finally {
      operationInFlight.current = false;
      setOperation(null);
    }
  }

  async function perform(action, kind = 'payment') {
    if (verifying || operationInFlight.current) return;
    operationInFlight.current = true;
    setOperation(kind);
    setFailure('');
    let redirecting = false;
    try {
      const result = await action();
      if (result.data.checkoutUrl && result.data.status === 'PENDING') {
        window.location.assign(result.data.checkoutUrl);
        checkoutNavigation.current = true;
        redirecting = true;
        return true;
      }
      if (result.data.status === 'PAID') {
        toast.success('Payment successful. Approved hours and courses are active');
        onPaid();
      } else if (result.data.status === 'FAILED') {
        setFailure('Payment failed. Your approved hours remain inactive');
      }
      reload();
    } catch (error) {
      setFailure(error.message);
      if (error.timedOut || error.status === 0) {
        setFailure('');
        setIsStatusUnknown(true);
        await refreshPaymentStatus();
      } else {
        toast.error(error);
        reload();
      }
    } finally {
      if (!redirecting) {
        operationInFlight.current = false;
        setOperation(null);
      }
    }
  }
  const canPay =
    request.decision === 'APPROVED' &&
    request.settlementOption === 'PAY_NOW' &&
    request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  const verificationNotice = verifying && (
    <Alert severity="info" role="status" icon={<CircularProgress size={16} color="inherit" />}>
      {checkoutReturn.cancelled ? 'Checking your checkout…' : 'Verifying your payment…'}
    </Alert>
  );
  if (receiptLayout && !canPay && (!payment || payment.status === 'PAID')) {
    return (
      <Stack spacing={1}>
        {verificationNotice}
        <Alert severity="info">
          Stripe uses Test Mode. Use test cards only on the Stripe checkout page.
        </Alert>
        {(failure || error) && <Alert severity="error">{failure || error.message}</Alert>}
      </Stack>
    );
  }
  if (!canPay && !payment) return verificationNotice || null;
  const stripeNotice = (
    <Alert severity="info">
      Stripe uses Test Mode. Use test cards only on the Stripe checkout page.
    </Alert>
  );
  return (
    <PaymentSection bare={bare} title="Pay for approved extra hours">
      <Stack spacing={bare ? 1.25 : 2}>
        {verificationNotice}
        {manageLayout ? (
          <Box
            sx={{
              ...glass.tile,
              borderRadius: `${radius.control}px`,
              px: 1.5,
              py: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                Amount to pay
              </Typography>
              <Typography variant="h6">{formatMoney(request.totalCost)}</Typography>
            </Box>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                Method
              </Typography>
              <Typography variant="body2">Wallet or card</Typography>
            </Box>
          </Box>
        ) : (
          <Typography variant="body1">Amount: {formatMoney(request.totalCost)}</Typography>
        )}
        {!manageLayout && stripeNotice}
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
        {manageLayout && payment?.status === 'FAILED' ? (
          <Alert severity="error" icon={false} sx={{ overflowWrap: 'anywhere' }}>
            <Box component="strong" sx={{ mr: 1 }}>
              Last attempt failed
            </Box>
            {labelFor(payment.method)} · {payment.reference}
          </Alert>
        ) : (
          payment && (
            <Typography variant="body2">
              {labelFor(payment.method)} · {labelFor(payment.status)} · {payment.reference}
            </Typography>
          )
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
              disabled={busy || loading || walletShortfall}
              onClick={() => perform(() => paymentsApi.start(request._id, 'WALLET'))}
            >
              Pay with wallet
            </Button>
            <Button
              variant="outlined"
              disabled={busy || loading}
              startIcon={
                operation === 'stripe' ? <CircularProgress size={16} color="inherit" /> : null
              }
              onClick={() =>
                canRetryGatewayAttempt(payment)
                  ? setRetryOpen(true)
                  : perform(() => paymentsApi.start(request._id, 'STRIPE'), 'stripe')
              }
            >
              {operation === 'stripe'
                ? 'Redirecting to Stripe...'
                : canRetryGatewayAttempt(payment)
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
        {manageLayout && stripeNotice}
      </Stack>
      <ConfirmDialog
        open={retryOpen}
        title="Retry this gateway payment?"
        message={
          'Start a new Stripe Test Mode checkout for ' +
          formatMoney(request.totalCost) +
          '. The previous attempt stays in your records.'
        }
        confirmLabel={operation === 'retry' ? 'Preparing new checkout...' : 'Retry payment'}
        loading={busy}
        onClose={() => setRetryOpen(false)}
        onConfirm={async () => {
          const redirecting = await perform(() => paymentsApi.retry(payment._id), 'retry');
          if (!redirecting) setRetryOpen(false);
        }}
      />
    </PaymentSection>
  );
}
