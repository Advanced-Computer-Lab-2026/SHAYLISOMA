import { Navigate } from 'react-router-dom';

// REQ-86: preserve old bookmarks while using one Coordinator request list.
export default function ExtraHoursReviewPage() {
  return <Navigate to="/extra-hours-requests" replace />;
}
