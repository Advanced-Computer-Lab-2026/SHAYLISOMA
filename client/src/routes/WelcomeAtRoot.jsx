import { Navigate, useLocation } from 'react-router-dom';
import FullPageLoader from '../components/common/FullPageLoader';
import WelcomePage from '../features/welcome/pages/WelcomePage';
import { useAuth } from '../hooks/useAuth';

/**
 * "/" is Home for logged-in users and the public Welcome page for everyone else. Every other page
 * is unchanged: it still requires a login (ProtectedRoute, inside `children`).
 * Pressing Log out keeps going to /login, so the next person can sign straight in.
 */
export default function WelcomeAtRoot({ children }) {
  const { status, user, signedOut } = useAuth();
  const { pathname } = useLocation();

  if (pathname !== '/') return children;
  if (status === 'loading') return <FullPageLoader />;
  if (!user && signedOut) return <Navigate to="/login" replace />;
  if (!user) return <WelcomePage />;
  return children;
}
