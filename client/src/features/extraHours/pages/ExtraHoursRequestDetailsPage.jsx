import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { extraHoursApi } from '../api';
import { ApproveImpactCard, DecisionPanel, RequestSummary } from '../components/RequestReview';

// REQ-84, REQ-87: the saved details (eligibility and cost snapshot) and the Coordinator decision,
// laid out like the request list's review side (docs/approved-designs/ExtraHoursReview).
export default function ExtraHoursRequestDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => extraHoursApi.get(id), [id]);
  return (
    <PageLayout
      title="Extra-hours request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Extra-hours requests', to: '/extra-hours-requests' },
        { label: 'Request details' },
      ]}
      actions={
        <Button component={RouterLink} to="/extra-hours-requests" variant="outlined">
          Back to requests
        </Button>
      }
    >
      {loading ? (
        <LoadingState variant="details" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        data && (
          <Box
            className="page-fill"
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', lg: '380px minmax(0, 1fr)' },
            }}
          >
            <ApproveImpactCard request={data} />
            <Box
              sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}
            >
              <RequestSummary request={data} />
              <DecisionPanel
                key={`${data._id}-${data.decision}`}
                request={data}
                onDecided={reload}
                sx={{ flex: '1 1 auto', minHeight: 0 }}
              />
            </Box>
          </Box>
        )
      )}
    </PageLayout>
  );
}
