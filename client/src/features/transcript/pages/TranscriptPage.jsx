import TranscriptView from '../components/TranscriptView';

// REQ-54 + REQ-55 + REQ-56 + REQ-61: the logged-in Advising Student's own record only
export default function TranscriptPage() {
  return (
    <TranscriptView
      title="Transcript"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Transcript' }]}
    />
  );
}
