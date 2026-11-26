import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import PaymentSection from '../payments/PaymentSection';
import ErrorState from '../../components/common/ErrorState';
import LoadingState from '../../components/common/LoadingState';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../hooks/useToast';
import { formatDateTime, formatMoney } from '../../utils/format';
import { labelFor } from '../../constants/labels';
import { settlementDocumentsApi } from './api';

// REQ-94: deferred confirmations and paid receipts have distinct headings and fields.
export default function SettlementDocumentCard({ requestId, bare = false }) {
  const { data, loading, error, reload } = useFetch(
    () => settlementDocumentsApi.forRequest(requestId),
    [requestId],
  );
  const [downloading, setDownloading] = useState(false);
  const [failure, setFailure] = useState('');
  const toast = useToast();
  async function download() {
    setDownloading(true);
    setFailure('');
    let url;
    try {
      const blob = await settlementDocumentsApi.download(data);
      url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        (data.kind === 'PAID_RECEIPT' ? 'payment-receipt-' : 'deferred-confirmation-') +
        data._id +
        '.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      setFailure(error.message);
      toast.error(error);
    } finally {
      if (url) window.URL.revokeObjectURL(url);
      setDownloading(false);
    }
  }
  if (loading) return <LoadingState variant="details" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const paid = data.kind === 'PAID_RECEIPT';
  const items = [
    { label: 'Student', value: data.student.fullName },
    { label: 'Student ID', value: data.student.studentId },
    { label: 'Request', value: String(data.request) },
    { label: 'Document reference', value: data.reference },
    { label: paid ? 'Amount paid' : 'Amount due', value: formatMoney(data.amount) },
  ];
  if (paid)
    items.push(
      {
        label: 'Payment method',
        value: data.method === 'STRIPE' ? 'Stripe Test Mode' : labelFor(data.method),
      },
      { label: 'Transaction reference', value: data.transactionReference },
      { label: 'Payment date (Cairo)', value: formatDateTime(data.paidAt) },
    );
  else
    items.push(
      { label: 'University installment', value: data.installment.reference },
      { label: 'Installment due date (Cairo)', value: formatDateTime(data.installment.dueAt) },
      { label: 'Confirmation date (Cairo)', value: formatDateTime(data.confirmedAt) },
    );
  return (
    <PaymentSection bare={bare} title={data.title} items={items}>
      <Stack spacing={bare ? 1.25 : 2} sx={{ mt: bare ? 1 : 2 }}>
        {!paid && (
          <Alert severity="info">
            Amount remains due with the specified university installment.
          </Alert>
        )}
        {failure && <Alert severity="error">{failure}</Alert>}
        <Button
          variant="outlined"
          disabled={downloading}
          onClick={download}
          sx={{ borderColor: 'text.secondary', '&:hover': { borderColor: 'primary.main' } }}
        >
          {downloading
            ? 'Preparing PDF...'
            : paid
              ? 'Download payment receipt'
              : 'Download deferred confirmation'}
        </Button>
      </Stack>
    </PaymentSection>
  );
}
