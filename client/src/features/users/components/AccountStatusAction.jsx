import { useRef, useState } from 'react';
import Button from '@mui/material/Button';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { ROLES } from '../../../constants/enums';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { usersApi } from '../api';

// REQ-10: server role checks also protect both actions.
export default function AccountStatusAction({ account, onUpdated }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);
  if (user?.role !== ROLES.ADMIN || !account) return null;

  const isDeactivating = account.isActive;
  const isOwnAccount = account._id === user._id;
  // REQ-10: hide self-deactivation to match the server protection.
  if (isDeactivating && isOwnAccount) return null;
  const actionLabel = isDeactivating ? 'Deactivate account' : 'Activate account';

  async function submit() {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    try {
      const result = isDeactivating
        ? await usersApi.deactivate(account._id)
        : await usersApi.activate(account._id);
      toast.success(result.message);
      setIsConfirming(false);
      if (isOwnAccount && isDeactivating) {
        // Clear client auth state through the existing logout flow as well as the cookie.
        try {
          await logout();
        } catch {
          // logout clears client auth state in finally, even if the network request fails.
        }
      } else {
        onUpdated?.();
      }
    } catch (error) {
      toast.error(error);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <>
      <Button variant="contained" disabled={isSaving} onClick={() => setIsConfirming(true)}>
        {actionLabel}
      </Button>
      <ConfirmDialog
        open={isConfirming}
        title={`${actionLabel}?`}
        message={
          isDeactivating
            ? `${account.fullName} will be unable to log in or use an existing session. Academic, scheduling, and audit history will be preserved.${isOwnAccount ? ' This is your account; you will be signed out.' : ''}`
            : `${account.fullName} will be able to log in again using their existing credentials.`
        }
        confirmLabel={actionLabel}
        destructive={isDeactivating}
        loading={isSaving}
        onConfirm={submit}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
