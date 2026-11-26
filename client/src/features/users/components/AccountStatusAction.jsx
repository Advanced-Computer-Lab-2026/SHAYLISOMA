import { useState } from 'react';
import Button from '@mui/material/Button';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useAccountStatus } from './useAccountStatus';

// REQ-10: server role checks also protect both actions.
export default function AccountStatusAction({ account, onUpdated }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const {
    allowed,
    isDeactivating,
    isOwnAccount,
    actionLabel,
    affected,
    loadAffected,
    isSaving,
    submit,
  } = useAccountStatus(account, onUpdated);
  if (!allowed) return null;

  // REQ-10/14: deactivating an advisor unassigns their advising students, so name them first
  function openConfirm() {
    setIsConfirming(true);
    loadAffected();
  }

  const affectedText = affected.length
    ? ` ${affected.length} advising ${affected.length === 1 ? 'student' : 'students'} will become unassigned (${affected
        .map((student) => student.fullName)
        .join(', ')}); their history is kept, and you can assign a new advisor from Students.`
    : '';

  return (
    <>
      {/* Deactivating is destructive (red outline); activating is the page's main action */}
      <Button
        variant={isDeactivating ? 'outlined' : 'contained'}
        color={isDeactivating ? 'error' : 'primary'}
        disabled={isSaving}
        onClick={openConfirm}
      >
        {actionLabel}
      </Button>
      <ConfirmDialog
        open={isConfirming}
        title={`${actionLabel}?`}
        message={
          isDeactivating
            ? `${account.fullName} will be unable to log in or use an existing session. Academic, scheduling, and audit history will be preserved.${affectedText}${isOwnAccount ? ' This is your account; you will be signed out.' : ''}`
            : `${account.fullName} will be able to log in again using their existing credentials.`
        }
        confirmLabel={actionLabel}
        destructive={isDeactivating}
        loading={isSaving}
        onConfirm={async () => {
          if (await submit()) setIsConfirming(false);
        }}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
