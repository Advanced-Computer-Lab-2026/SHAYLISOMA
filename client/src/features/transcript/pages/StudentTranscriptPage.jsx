import { useParams } from 'react-router-dom';
import TranscriptView from '../components/TranscriptView';

// REQ-54 + REQ-55 + REQ-56 + REQ-61: an advising student's record, for Advisors and Coordinators
export default function StudentTranscriptPage() {
  const { id } = useParams();
  return (
    <TranscriptView
      studentId={id}
      title="Academic history"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Academic history' }]}
    />
  );
}
