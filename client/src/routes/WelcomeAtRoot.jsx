import { useLocation } from 'react-router-dom';
import FullPageLoader from '../components/common/FullPageLoader';
import WelcomePage from '../features/welcome/pages/WelcomePage';
import { useAuth } from '../hooks/useAuth';

/**
 * "/" is Home for logged-in users and the public Welcome page for everyone else, so opening the
 * site (or pressing Log out) lands on the Welcome page. Every other page is unchanged: it still
 * requires a login (ProtectedRoute, inside `children`).
 */
export default function WelcomeAtRoot({ children }) {
  const { status, user } = useAuth();
  const { pathname } = useLocation();

  if (pathname !== '/') return children;
  if (status === 'loading') return <FullPageLoader />;
  if (!user) return <WelcomePage />;
  return children;
}
