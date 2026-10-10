import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MEMBERSHIP_LOST_EVENT, setUnauthorizedHandler } from '../api/http';
import { clearTabToken, getTabToken } from '../api/tabSession';
import { authApi } from '../features/auth/api';
import { useToast } from '../hooks/useToast';
import { AuthContext } from './authContext';

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // Development: every tab is its own session, so a tab that hasn't logged in starts logged out
  // instead of borrowing the shared cookie (see api/tabSession.js)
  const [status, setStatus] = useState(() =>
    import.meta.env.DEV && !getTabToken() ? 'anonymous' : 'loading',
  );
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
    if (statusRef.current !== 'loading') return undefined; // nothing to restore in this tab
    let active = true;
    authApi
      .me()
      .then((me) => active && applyUser(me))
      .catch(() => {
        if (!active) return;
        clearTabToken(); // a rejected tab session (expired, password changed) is useless now
        applyUser(null);
      });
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
      clearTabToken();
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
      clearTabToken();
      applyUser(null, { byLogout: true });
    }
  }, [applyUser]);

  const refreshUser = useCallback(async () => {
    const me = await authApi.me();
    applyUser(me);
    return me;
  }, [applyUser]);

  // REQ-12: reload the user when the server says this advisor left the advising system
  useEffect(() => {
    const reload = () => refreshUser().catch(() => {});
    window.addEventListener(MEMBERSHIP_LOST_EVENT, reload);
    return () => window.removeEventListener(MEMBERSHIP_LOST_EVENT, reload);
  }, [refreshUser]);

  // REQ-11: an advisor outside the advising system may be added back while logged in; coming
  // back to the tab reloads the user so the advising links appear without a full reload
  const outsideAdvising = user?.role === 'ADVISOR' && !user.advisorProfile?.isInAdvisingSystem;
  useEffect(() => {
    if (!outsideAdvising) return undefined;
    const reload = () => document.visibilityState === 'visible' && refreshUser().catch(() => {});
    window.addEventListener('focus', reload);
    document.addEventListener('visibilitychange', reload);
    return () => {
      window.removeEventListener('focus', reload);
      document.removeEventListener('visibilitychange', reload);
    };
  }, [outsideAdvising, refreshUser]);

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
