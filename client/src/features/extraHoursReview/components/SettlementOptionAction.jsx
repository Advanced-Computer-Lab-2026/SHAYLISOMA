import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { glass, radius } from '../../../theme/tokens';
import PaymentSection from '../../payments/PaymentSection';
import { labelFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { extraHoursReviewApi } from '../api';

// REQ-90: saving a choice leaves payment and installment confirmation to REQ-91/92.
export default function SettlementOptionAction({
  request,
  onSelected,
  bare = false,
  manageLayout = false,
}) {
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
  const options = (
    <Stack
      direction={manageLayout ? 'row' : { xs: 'column', sm: 'row' }}
      spacing={manageLayout ? 0 : 1}
      sx={
        manageLayout
          ? {
              ...glass.tile,
              alignSelf: 'flex-start',
              p: 0.25,
              borderRadius: `${radius.pill}px`,
              flexWrap: 'wrap',
            }
          : undefined
      }
    >
      {['PAY_NOW', 'NEXT_INSTALLMENT'].map((option) => {
        const selected = request.settlementOption === option;
        return (
          <Button
            key={option}
            size={manageLayout ? 'small' : undefined}
            variant={manageLayout ? 'text' : selected ? 'contained' : 'outlined'}
            aria-pressed={selected}
            disabled={saving || selected}
            onClick={() => select(option)}
            sx={
              manageLayout && selected
                ? {
                    '&.Mui-disabled': { bgcolor: 'common.white', color: 'text.primary' },
                  }
                : undefined
            }
          >
            {labelFor(option)}
          </Button>
        );
      })}
    </Stack>
  );
  return (
    <PaymentSection
      bare={bare}
      title={manageLayout ? 'Settlement option' : 'Choose a settlement option'}
    >
      <Stack spacing={bare ? 1.25 : 2}>
        {manageLayout && options}
        <Alert severity="info">
          Save your preferred option. Payment or installment confirmation is still required; your
          extra hours remain inactive.
        </Alert>
        {error && <Alert severity="error">{error}</Alert>}
        {!manageLayout && options}
      </Stack>
    </PaymentSection>
  );
}
