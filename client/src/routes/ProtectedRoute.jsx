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
  // Session ended by itself → come back here after logging in. Pressed Log out → start at Home,
  // so the next person on this browser never lands on a page that was open for someone else.
  if (!user) {
    return <Navigate to="/login" replace state={signedOut ? undefined : { from: location }} />;
  }
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />;
  if (studentTypes && !studentTypes.includes(user.studentProfile?.studentType)) {
    return <ForbiddenPage />;
  }

  return children ?? <Outlet />;
}
