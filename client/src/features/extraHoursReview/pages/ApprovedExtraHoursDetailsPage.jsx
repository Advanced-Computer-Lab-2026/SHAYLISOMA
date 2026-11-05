import SettlementActions from '../../extraHoursSettlement/components/SettlementActions';
import { Link as RouterLink, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { extraHoursReviewApi } from '../api';
import RequestCostDetails from '../components/RequestCostDetails';

// REQ-88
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
          <>
            <RequestCostDetails request={data} />
            <SettlementActions id={id} onSettled={reload} />
          </>
        )
      )}
    </PageLayout>
  );
}
