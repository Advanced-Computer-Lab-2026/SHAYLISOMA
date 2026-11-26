import { useRef, useState } from 'react';
import Button from '@mui/material/Button';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { useToast } from '../../../hooks/useToast';
import { slotChangeRequestsApi } from '../api';

// REQ-42: keep the request in history; only the Pending state permits withdrawal.
export default function WithdrawRequestButton({ request, onChanged, color }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('idle');
  const toast = useToast();
  const submitting = useRef(false);
  const trigger = useRef(null);
  const isSaving = state === 'saving';

  async function withdraw() {
    if (submitting.current) return;
    submitting.current = true;
    setState('saving');
    try {
      await slotChangeRequestsApi.withdraw(request._id);
      setState('withdrawn');
      toast.success('Slot-change request withdrawn');
    } catch (error) {
      setState('idle');
      toast.error(error);
    } finally {
      submitting.current = false;
      setOpen(false);
      onChanged();
    }
  }

  if (request.status !== REQUEST_STATUSES.PENDING || state === 'withdrawn') return null;
  return (
    <>
      <Button ref={trigger} color={color} disabled={isSaving} onClick={() => setOpen(true)}>
        Withdraw
      </Button>
      <ConfirmDialog
        open={open}
        title="Withdraw this slot-change request?"
        message="The request will remain in your history as Withdrawn. Your assigned schedule will stay unchanged."
        confirmLabel="Withdraw request"
        loading={isSaving}
        onConfirm={withdraw}
        onClose={() => {
          setOpen(false);
          requestAnimationFrame(() => trigger.current?.focus());
        }}
      />
    </>
  );
}
