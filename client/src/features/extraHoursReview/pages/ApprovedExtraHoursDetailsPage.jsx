import { Link as RouterLink, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { extraHoursReviewApi } from '../api';
import RequestCostDetails from '../components/RequestCostDetails';

import Stack from '@mui/material/Stack';
import PaymentAction from '../../payments/PaymentAction';
import SettlementDocumentCard from '../../settlementDocuments/SettlementDocumentCard';
import DeferredChargeAction from '../../deferredCharges/DeferredChargeAction';
import SettlementOptionAction from '../components/SettlementOptionAction';

// REQ-88, REQ-90, REQ-91, REQ-92, REQ-94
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
          <Stack spacing={2}>
            <SettlementOptionAction key={data._id} request={data} onSelected={reload} />
            <PaymentAction request={data} onPaid={reload} />
            {data.decision === 'APPROVED' &&
              data.settlementOption === 'NEXT_INSTALLMENT' &&
              data.settlementStatus === 'AWAITING_PAYMENT_CHOICE' && (
                <DeferredChargeAction request={data} onConfirmed={reload} />
              )}
            {['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(data.settlementStatus) && (
              <SettlementDocumentCard requestId={data._id} />
            )}
            <RequestCostDetails request={data} />
          </Stack>
        )
      )}
    </PageLayout>
  );
}
