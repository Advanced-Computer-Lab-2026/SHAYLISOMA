import { Navigate, useParams } from 'react-router-dom';

// REQ-13: links to one email (e.g. from Home) open it in the inbox's reading pane, next to the
// list. The open email lives in the inbox URL (?email=), so Back and refresh keep it.
export default function AdvisorEmailDetailsPage() {
  const { id } = useParams();
  return <Navigate to={`/inbox?email=${encodeURIComponent(id)}`} replace />;
}
