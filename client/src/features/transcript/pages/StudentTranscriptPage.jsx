import { useParams } from 'react-router-dom';
import { ROLES } from '../../../constants/enums';
import { useAuth } from '../../../hooks/useAuth';
import TranscriptView from '../components/TranscriptView';

// REQ-54 + REQ-55 + REQ-56 + REQ-61: an advising student's record, for Advisors and Coordinators
export default function StudentTranscriptPage() {
  const { id } = useParams();
  const { user } = useAuth();
  // Back to the student this history belongs to: Advisors come from the advising list,
  // Coordinators and Admins from the student directory.
  const [listLabel, listPath] =
    user?.role === ROLES.ADVISOR
      ? ['Advising students', '/advising-students']
      : ['Students', '/students'];
  return (
    <TranscriptView
      key={id} // a new student starts from "All academic years"
      studentId={id}
      title="Academic history"
      breadcrumbs={(student) => [
        { label: 'Home', to: '/' },
        { label: listLabel, to: listPath },
        { label: student?.fullName ?? 'Student', to: `${listPath}/${id}` },
        { label: 'Academic history' },
      ]}
    />
  );
}
