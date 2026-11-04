import { Navigate, useParams } from 'react-router-dom';

// REQ-87: old decision links lead to the existing details and integrated decision action.
export default function ExtraHoursDecisionPage() {
  const { id } = useParams();
  return <Navigate to={'/extra-hours-requests/' + id} replace />;
}
