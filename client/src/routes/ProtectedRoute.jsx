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
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />;
  if (studentTypes && !studentTypes.includes(user.studentProfile?.studentType)) {
    return <ForbiddenPage />;
  }

  return children ?? <Outlet />;
}
