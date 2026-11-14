import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import DetailsCard from '../../../components/common/DetailsCard';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { financialRecordsApi } from '../api';

const listPath = '/extra-hours-financial-records';
// REQ-101: staff-only route and API; viewing never reconciles or changes a financial record.
export default function FinancialRecordDetailsPage() {
  const { resource, id } = useParams();
  const location = useLocation();
  const { data, loading, error, reload } = useFetch(
    () => financialRecordsApi.details(resource, id),
    [resource, id],
  );
  const back = { financialList: location.state?.financialList };
  return (
    <PageLayout
      title="Financial record details"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Financial records', to: listPath },
        { label: 'Details' },
      ]}
      actions={
        <Button component={RouterLink} to={listPath} state={back} variant="outlined">
          Back to financial records
        </Button>
      }
    >
      {loading ? (
        <LoadingState variant="cards" count={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <EmptyState title="Financial record unavailable" />
      ) : (
        <Stack spacing={2}>
          <DetailsCard
            title={data.kind === 'PAYMENT' ? 'Payment attempt' : 'Deferred charge'}
            items={[
              { label: 'Record ID', value: data._id },
              { label: 'Student', value: data.student.fullName },
              { label: 'Student ID', value: data.student.studentId ?? data.student._id },
              { label: 'Extra-hours request', value: data.request },
              { label: 'Amount', value: String(data.amount) + ' ' + data.currency },
              { label: 'Settlement option', value: labelFor(data.settlementOption) },
              { label: 'Current status', value: <StatusChip status={data.status} /> },
              {
                label: 'Payment method',
                value:
                  data.method === 'STRIPE'
                    ? 'Stripe Test Mode'
                    : data.method
                      ? labelFor(data.method)
                      : null,
              },
              { label: 'Transaction / charge reference', value: data.reference },
              { label: 'Record reference', value: data.recordReference },
              {
                label: labelFor(data.dateKind) + ' (Cairo)',
                value: formatDateTime(data.relevantAt),
              },
              { label: 'Created (Cairo)', value: formatDateTime(data.createdAt) },
              { label: 'Activated (Cairo)', value: formatDateTime(data.activatedAt) },
              { label: 'Recorded activated extra hours', value: data.activatedHours },
            ]}
          />
          {data.kind === 'DEFERRED_CHARGE' && (
            <DetailsCard
              title="Related university installment"
              items={[
                { label: 'Installment reference', value: data.installmentReference },
                { label: 'Due date (Cairo)', value: formatDateTime(data.installmentDueAt) },
              ]}
            >
              <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>
                A deferred charge is not a paid receipt. The displayed status is authoritative.
              </Typography>
            </DetailsCard>
          )}
          <DetailsCard
            title="Recorded events"
            items={(data.events ?? []).map((event) => ({
              label: labelFor(event.type),
              value: formatDateTime(event.at),
            }))}
          >
            {!data.events?.length && <Typography variant="body2">No events recorded.</Typography>}
          </DetailsCard>
        </Stack>
      )}
    </PageLayout>
  );
}
