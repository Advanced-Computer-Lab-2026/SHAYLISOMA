import { useState } from 'react';
import Button from '@mui/material/Button';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { extraHoursHistoryApi } from '../api';

// REQ-96: visibility is a convenience; the server atomically enforces the same restrictions.
export default function WithdrawRequestAction({ request, onChanged }) {
  const { user } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  if (
    user?.role !== 'ADVISOR' ||
    request?.advisor?._id !== user._id ||
    request?.decision !== 'PENDING' ||
    request.coordinator ||
    request.decidedAt ||
    request.settlementOption ||
    request.settlementStatus !== 'NOT_APPLICABLE'
  )
    return null;

  async function withdraw() {
    setSaving(true);
    try {
      const result = await extraHoursHistoryApi.withdraw(request._id);
      toast.success(result.message);
      setOpen(false);
      onChanged();
    } catch (error) {
      toast.error(error);
      setOpen(false);
      onChanged();
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Button variant="outlined" onClick={() => setOpen(true)}>
        Withdraw request
      </Button>
      <ConfirmDialog
        open={open}
        title="Withdraw extra-hours request?"
        message="This request will be marked Withdrawn and cannot be approved. Its history will be preserved."
        confirmLabel="Withdraw request"
        destructive
        loading={saving}
        onClose={() => setOpen(false)}
        onConfirm={withdraw}
      />
    </>
  );
}
