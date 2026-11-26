import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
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
import { useToast } from '../../../hooks/useToast';
import { useFetch } from '../../../hooks/useFetch';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { financialRecordsApi } from '../api';

const listPath = '/extra-hours-financial-records';

// REQ-102
function ReversalAction({ record, resource, onReversed }) {
  const toast = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failure, setFailure] = useState('');
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const isRefund = record.kind === 'PAYMENT' && record.status === 'PAID';
  const isCancellation = record.kind === 'DEFERRED_CHARGE' && record.status === 'OUTSTANDING';

  const pending = record.reversalRequest?.status === 'PENDING';
  if (!isRefund && !isCancellation && !record.reversalRequest) return null;

  const reverseTitle = isRefund ? 'Refund to wallet' : 'Cancel deferred charge';
  const isDeclining = action === 'decline';
  const title = isDeclining ? 'Decline reversal request' : reverseTitle;

  function closePreview() {
    if (isSubmitting) return;
    setAction(null);
    setFailure('');
    setReason('');
  }

  async function submitReversal() {
    setIsSubmitting(true);
    setFailure('');
    try {
      if (isDeclining)
        await financialRecordsApi.declineReversal(
          resource,
          record._id,
          reason.trim(),
          record.reversalRequest._id,
        );
      else
        await financialRecordsApi.reverse(
          resource,
          record._id,
          reason.trim(),
          pending ? record.reversalRequest._id : undefined,
        );
      setAction(null);
      toast.success(isDeclining ? 'Reversal request declined' : 'Charge reversed');
      onReversed();
    } catch (error) {
      setFailure(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DetailsCard
      title="Reverse charge"
      items={
        record.reversalRequest
          ? [
              { label: 'Reversal request', value: labelFor(record.reversalRequest.status) },
              { label: 'Advisor reason', value: record.reversalRequest.reason },
              { label: 'Staff response', value: record.reversalRequest.resolutionReason },
            ]
          : []
      }
    >
      {(isRefund || isCancellation) && (
        <Button
          variant="outlined"
          onClick={() => setAction('reverse')}
          sx={{ borderColor: 'text.secondary', '&:hover': { borderColor: 'primary.main' } }}
        >
          {reverseTitle}
        </Button>
      )}
      {pending && <Button onClick={() => setAction('decline')}>Decline request</Button>}
      <Dialog open={Boolean(action)} onClose={closePreview} aria-labelledby="reversal-action-title">
        <DialogTitle id="reversal-action-title">{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            {failure && <Alert severity="error">{failure}</Alert>}
            {!isDeclining && (
              <>
                <DialogContentText>
                  {isRefund
                    ? 'The original payment would be credited to the student wallet once.'
                    : 'The charge would be removed from the next installment without a wallet credit.'}
                </DialogContentText>
                <DialogContentText>
                  The reversal would revoke the associated extra hours and remove verified unapplied
                  course additions. Cases involving assigned slots or a processed schedule would go
                  to manual review.
                </DialogContentText>
              </>
            )}
            <TextField
              required
              fullWidth
              multiline
              label={isDeclining ? 'Reason for declining' : 'Reason for reversal'}
              disabled={isSubmitting}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closePreview} disabled={isSubmitting}>
            Back
          </Button>
          <Button
            variant="contained"
            onClick={submitReversal}
            loading={isSubmitting}
            disabled={!reason.trim()}
          >
            {title}
          </Button>
        </DialogActions>
      </Dialog>
    </DetailsCard>
  );
}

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
          <ReversalAction key={data._id} record={data} resource={resource} onReversed={reload} />
          <DetailsCard
            title="Recorded events"
            items={(data.events ?? []).map((event) => ({
              label: labelFor(event.type),
              value: [formatDateTime(event.at), event.reason].filter(Boolean).join(' · '),
            }))}
          >
            {!data.events?.length && <Typography variant="body2">No events recorded.</Typography>}
          </DetailsCard>
        </Stack>
      )}
    </PageLayout>
  );
}
