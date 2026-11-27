import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PaymentSection from '../payments/PaymentSection';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import ErrorState from '../../components/common/ErrorState';
import LoadingState from '../../components/common/LoadingState';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../hooks/useToast';
import { formatDateTime, formatMoney } from '../../utils/format';
import { deferredChargesApi } from './api';

// REQ-92: authoritative installment preview; never accepts a student-entered billing reference.
export default function DeferredChargeAction({
  request,
  onConfirmed,
  bare = false,
  manageLayout = false,
}) {
  const { data, loading, error, reload } = useFetch(
    () => deferredChargesApi.preview(request._id),
    [request._id],
  );
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const toast = useToast();
  async function confirm() {
    setSaving(true);
    setFailure('');
    try {
      const result = await deferredChargesApi.confirm(request._id, data);
      toast.success(result.message);
      setOpen(false);
      onConfirmed();
    } catch (error) {
      setFailure(error.message);
      setOpen(false);
      toast.error(error);
      reload();
    } finally {
      setSaving(false);
    }
  }
  if (loading) {
    return manageLayout ? (
      <Alert
        severity="info"
        icon={<CircularProgress color="inherit" size={18} aria-hidden />}
        role="status"
        sx={{ alignItems: 'center' }}
      >
        Checking for an eligible installment…
      </Alert>
    ) : (
      <LoadingState variant="details" />
    );
  }
  if (manageLayout && error) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={reload}>
            Try again
          </Button>
        }
        sx={{ alignItems: 'center' }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          We couldn't load this
        </Typography>
        {error.message ?? 'Please try again in a moment.'}
      </Alert>
    );
  }
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  return (
    <PaymentSection
      bare={bare}
      factColumns={manageLayout ? 3 : 1}
      title="Confirm next-installment deferral"
      items={[
        { label: 'University installment reference', value: data.installment.reference },
        { label: 'Installment due date (Cairo)', value: formatDateTime(data.installment.dueAt) },
        { label: 'Amount to defer', value: formatMoney(data.amount) },
      ]}
    >
      <Stack spacing={bare ? 1.25 : 2} sx={{ mt: bare ? 1 : 2 }}>
        <Alert severity="info">
          This creates an outstanding charge on the displayed installment and activates your
          approved extra hours. Your wallet will not be charged.
        </Alert>
        {failure && <Alert severity="error">{failure}</Alert>}
        <Button variant="contained" disabled={saving} onClick={() => setOpen(true)}>
          Confirm deferral
        </Button>
      </Stack>
      <ConfirmDialog
        open={open}
        title="Add this charge to your next installment?"
        message={
          formatMoney(data.amount) +
          ' will be added to installment ' +
          data.installment.reference +
          ', due ' +
          formatDateTime(data.installment.dueAt) +
          ' (Cairo). This is a deferred charge, not a payment.'
        }
        confirmLabel="Confirm deferral"
        loading={saving}
        onConfirm={confirm}
        onClose={() => setOpen(false)}
      />
    </PaymentSection>
  );
}
