import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../../components/common/ErrorState';
import LoadingState from '../../../../components/common/LoadingState';
import { useFetch } from '../../../../hooks/useFetch';
import { schedulesApi } from '../../api';
import AdvisingFacts from './AdvisingFacts';

/**
 * REQ-59: an advising student's advising reason, system-calculated credit-hour allowance,
 * schedule status and bachelor-project eligibility. Read only (Advisor, Coordinator, Administrator).
 */
export default function AdvisingSummaryCard({ studentId }) {
  const { data, loading, error, reload } = useFetch(
    () => schedulesApi.advisingSummary(studentId),
    [studentId],
  );

  if (loading && !data) {
    return (
      <Card sx={{ p: 2.5 }}>
        <LoadingState variant="cards" count={4} />
      </Card>
    );
  }
  if (error) {
    return (
      <Card>
        <ErrorState title="We couldn't load the advising summary" error={error} onRetry={reload} />
      </Card>
    );
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
          Advising summary
        </Typography>
        <AdvisingFacts summary={data} />
      </CardContent>
    </Card>
  );
}
