import { useRef, useState } from 'react';
import { ROLES } from '../../../constants/enums';
import { useAuth } from '../../../hooks/useAuth';
import { useToast } from '../../../hooks/useToast';
import { studentsApi } from '../../students/api';
import { usersApi } from '../api';

// REQ-10: server role checks also protect both actions.
// The activate/deactivate logic shared by the header button (user page) and the black
// confirmation card (users list).
export function useAccountStatus(account, onUpdated) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [affected, setAffected] = useState([]);
  const savingRef = useRef(false);

  const isDeactivating = Boolean(account?.isActive);
  const isOwnAccount = Boolean(account) && account._id === user?._id;
  // REQ-10: hide self-deactivation to match the server protection.
  const allowed =
    user?.role === ROLES.ADMIN && Boolean(account) && !(isDeactivating && isOwnAccount);
  const actionLabel = isDeactivating ? 'Deactivate account' : 'Activate account';

  // REQ-10/14: deactivating an advisor unassigns their advising students, so name them first
  async function loadAffected(target = account) {
    setAffected([]);
    if (!target?.isActive || target.role !== ROLES.ADVISOR) return;
    try {
      const result = await studentsApi.list({ assignedAdvisor: target._id, limit: 100 });
      setAffected(result.data ?? []);
    } catch {
      setAffected([]);
    }
  }

  async function submit() {
    if (savingRef.current || !account) return false;
    savingRef.current = true;
    setIsSaving(true);
    try {
      const result = isDeactivating
        ? await usersApi.deactivate(account._id)
        : await usersApi.activate(account._id);
      toast.success(result.message);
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
      return true;
    } catch (error) {
      toast.error(error);
      return false;
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return {
    allowed,
    isDeactivating,
    isOwnAccount,
    actionLabel,
    affected,
    loadAffected,
    isSaving,
    submit,
  };
}
