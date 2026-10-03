import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setUnauthorizedHandler } from '../api/http';
import { authApi } from '../features/auth/api';
import { useToast } from '../hooks/useToast';
import { AuthContext } from './authContext';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  // true after the user pressed Log out (vs. a session that ended by itself)
  const [signedOut, setSignedOut] = useState(false);
  const statusRef = useRef(status);
  const toast = useToast();

  const applyUser = useCallback((nextUser, { byLogout = false } = {}) => {
    const nextStatus = nextUser ? 'authenticated' : 'anonymous';
    statusRef.current = nextStatus;
    setUser(nextUser);
    setStatus(nextStatus);
    setSignedOut(byLogout);
  }, []);

  // Restore the session from the httpOnly cookie on first load
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((me) => active && applyUser(me))
      .catch(() => active && applyUser(null));
    return () => {
      active = false;
    };
  }, [applyUser]);

  // Any 401 from the API (expired session, deactivated account) signs the user out everywhere
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (statusRef.current === 'authenticated') {
        toast.info('Your session has ended. Please log in again.');
      }
      applyUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, [applyUser, toast]);

  const login = useCallback(
    async (email, password) => {
      const loggedIn = await authApi.login(email, password);
      applyUser(loggedIn);
      return loggedIn;
    },
    [applyUser],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      applyUser(null, { byLogout: true });
    }
  }, [applyUser]);

  const refreshUser = useCallback(async () => {
    const me = await authApi.me();
    applyUser(me);
    return me;
  }, [applyUser]);

  const value = useMemo(
    () => ({
      user,
      status,
      signedOut,
      isAuthenticated: status === 'authenticated',
      login,
      logout,
      refreshUser,
    }),
    [user, status, signedOut, login, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
