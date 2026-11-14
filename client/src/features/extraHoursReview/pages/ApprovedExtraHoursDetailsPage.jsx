import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { extraHoursReviewApi } from '../api';
import RequestCostDetails from '../components/RequestCostDetails';
import PaymentPanel from '../components/PaymentPanel';

// REQ-88, REQ-90, REQ-91, REQ-92, REQ-94
// The full record on the left; the same black payment panel as the list on the right (choose,
// pay or defer, then the receipt or confirmation). Stripe returns here (?payment=).
export default function ApprovedExtraHoursDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => extraHoursReviewApi.mineById(id), [id]);
  return (
    <PageLayout
      title="Approved extra-hours request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Approved extra hours', to: '/approved-extra-hours' },
        { label: 'Request details' },
      ]}
      actions={
        <Button component={RouterLink} to="/approved-extra-hours" variant="outlined">
          Back to approved requests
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
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' },
              gridTemplateRows: { lg: 'minmax(0, 1fr)' },
            }}
          >
            {/* The record scrolls inside its column; the payment panel stays in view */}
            <Box sx={{ minWidth: 0, minHeight: 0, overflowY: { lg: 'auto' } }}>
              <RequestCostDetails request={data} />
            </Box>
            <PaymentPanel request={data} onChanged={reload} />
          </Box>
        )
      )}
    </PageLayout>
  );
}
