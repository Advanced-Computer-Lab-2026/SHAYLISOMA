import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { peerBridgeApi } from '../api';
import TutorContributionTable from '../components/TutorContributionTable';

// REQ-26
export default function MyContributionsPage({ embedded = false }) {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.myTutoringContributions, []);
  const content = loading ? <LoadingState variant="cards" count={1} /> : error ? <ErrorState error={error} onRetry={reload} /> : (
    <Stack spacing={2}>
      {!data.sessionsCompleted && <Alert severity="info">Completed sessions will appear here after they are marked completed.</Alert>}
      <Card><CardContent><Typography variant="h6" gutterBottom>Contribution summary</Typography><Box sx={{ overflowX: 'auto' }}><TutorContributionTable rows={[data]} /></Box></CardContent></Card>
    </Stack>
  );

  if (embedded) return content;

  return (
    <PageLayout title="My contributions" subtitle="Your tutoring activity and feedback received." maxWidth={900}>
      {content}
    </PageLayout>
  );
}
