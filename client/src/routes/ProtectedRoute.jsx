import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullPageLoader from '../components/common/FullPageLoader';
import ForbiddenPage from '../features/system/pages/ForbiddenPage';
import { useAuth } from '../hooks/useAuth';

/**
 * Guards pages by login, role and (for students) student type. The server ALSO checks — this only
 * decides what to render.
 *
 *   <Route element={<ProtectedRoute roles={[ROLES.ADMIN, ROLES.COORDINATOR]} />}>…</Route>
 *   <Route element={<ProtectedRoute roles={[ROLES.STUDENT]} studentTypes={[STUDENT_TYPES.ADVISING]} />}>…</Route>
 */
export default function ProtectedRoute({ roles, studentTypes, children }) {
  const { status, user, signedOut } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  // Pressed Log out → the Welcome page, so the next person on this browser never lands on a page
  // that was open for someone else. Session ended by itself → log in, then come back here.
  if (!user && signedOut) return <Navigate to="/" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />;
  if (studentTypes && !studentTypes.includes(user.studentProfile?.studentType)) {
    return <ForbiddenPage />;
  }

  return children ?? <Outlet />;
}
