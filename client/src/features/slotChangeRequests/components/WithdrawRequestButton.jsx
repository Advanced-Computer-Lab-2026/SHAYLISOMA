import { useState } from 'react';
import Button from '@mui/material/Button';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { useToast } from '../../../hooks/useToast';
import { slotChangeRequestsApi } from '../api';

// REQ-42: keep the request in history; only the Pending state permits withdrawal.
export default function WithdrawRequestButton({ request, onChanged }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('idle');
  const toast = useToast();
  const isSaving = state === 'saving';

  async function withdraw() {
    if (isSaving) return;
    setState('saving');
    try {
      await slotChangeRequestsApi.withdraw(request._id);
      setState('withdrawn');
      toast.success('Slot-change request withdrawn');
    } catch (error) {
      setState('idle');
      toast.error(error);
    } finally {
      setOpen(false);
      onChanged();
    }
  }

  if (request.status !== REQUEST_STATUSES.PENDING || state === 'withdrawn') return null;
  return (
    <>
      <Button disabled={isSaving} onClick={() => setOpen(true)}>
        Withdraw
      </Button>
      <ConfirmDialog
        open={open}
        title="Withdraw this slot-change request?"
        message="The request will remain in your history as Withdrawn. Your assigned schedule will stay unchanged."
        confirmLabel="Withdraw request"
        loading={isSaving}
        onConfirm={withdraw}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
