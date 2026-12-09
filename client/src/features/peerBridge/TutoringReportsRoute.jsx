import { ROLES } from '../../constants/enums';
import { useAuth } from '../../hooks/useAuth';
import TutoringManagementPage from './pages/TutoringManagementPage';
import TutoringReportsPage from './pages/TutoringReportsPage';

export default function TutoringReportsRoute() {
  const { user } = useAuth();
  return user?.role === ROLES.COORDINATOR ? <TutoringManagementPage /> : <TutoringReportsPage />;
}
