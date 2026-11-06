import { ROLES, STUDENT_TYPES } from '../../constants/enums';
import { useAuth } from '../../hooks/useAuth';
import ProtectedRoute from '../../routes/ProtectedRoute';

// REQ-95/96: keep actor-dependent checks in a rendered guard, not the static route registry.
export default function ExtraHoursHistoryRoute() {
  const { user } = useAuth();

  return (
    <ProtectedRoute
      roles={[ROLES.STUDENT, ROLES.ADVISOR, ROLES.COORDINATOR]}
      studentTypes={user?.role === ROLES.STUDENT ? [STUDENT_TYPES.ADVISING] : undefined}
    />
  );
}
