import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import PaymentSection from '../../payments/PaymentSection';
import { labelFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { extraHoursReviewApi } from '../api';

// REQ-90: saving a choice leaves payment and installment confirmation to REQ-91/92.
export default function SettlementOptionAction({ request, onSelected, bare = false }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();
  async function select(option) {
    setSaving(true);
    setError('');
    try {
      const result = await extraHoursReviewApi.selectSettlementOption(request._id, option);
      toast.success(result.message);
      onSelected();
    } catch (failure) {
      setError(failure.fieldErrors?.settlementOption || failure.message);
      toast.error(failure);
    } finally {
      setSaving(false);
    }
  }
  if (request.decision !== 'APPROVED' || request.settlementStatus !== 'AWAITING_PAYMENT_CHOICE')
    return null;
  return (
    <PaymentSection bare={bare} title="Choose a settlement option">
      <Stack spacing={bare ? 1.25 : 2}>
        <Alert severity="info">
          Save your preferred option. Payment or installment confirmation is still required; your
          extra hours remain inactive.
        </Alert>
        {error && <Alert severity="error">{error}</Alert>}
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          {['PAY_NOW', 'NEXT_INSTALLMENT'].map((option) => (
            <Button
              key={option}
              variant={request.settlementOption === option ? 'contained' : 'outlined'}
              aria-pressed={request.settlementOption === option}
              disabled={saving || request.settlementOption === option}
              onClick={() => select(option)}
            >
              {labelFor(option)}
            </Button>
          ))}
        </Stack>
      </Stack>
    </PaymentSection>
  );
}
