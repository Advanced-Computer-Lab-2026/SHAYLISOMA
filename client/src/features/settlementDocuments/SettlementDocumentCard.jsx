import { useState } from 'react';
import { createPortal } from 'react-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import PaymentSection from '../payments/PaymentSection';
import ErrorState from '../../components/common/ErrorState';
import LoadingState from '../../components/common/LoadingState';
import { useFetch } from '../../hooks/useFetch';
import { useToast } from '../../hooks/useToast';
import { formatDateTime, formatMoney } from '../../utils/format';
import { labelFor } from '../../constants/labels';
import { glass, radius } from '../../theme/tokens';
import { settlementDocumentsApi } from './api';

// REQ-94: deferred confirmations and paid receipts have distinct headings and fields.
export default function SettlementDocumentCard({
  requestId,
  bare = false,
  receiptLayout = false,
  downloadTarget,
  installmentTarget,
}) {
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
  if (receiptLayout) {
    const [student, studentId, request, reference, amount, detail, timing, date] = items;
    const fields = paid
      ? [
          student,
          studentId,
          amount,
          detail,
          { ...date, wide: true },
          { ...request, wide: true, mono: true },
          { ...reference, wide: true, mono: true },
          { ...timing, wide: true, mono: true },
        ]
      : [
          { ...student, label: 'Student name' },
          studentId,
          amount,
          timing,
          { ...date, wide: true },
          { ...detail, wide: true, mono: true },
          { ...request, label: 'Request ID', wide: true, mono: true },
          { ...reference, wide: true, mono: true },
        ];
    const downloadButton = (
      <Button
        variant={paid ? 'outlined' : 'contained'}
        startIcon={<DownloadRounded />}
        disabled={downloading}
        onClick={download}
      >
        {downloading
          ? 'Preparing PDF...'
          : paid
            ? 'Download receipt'
            : 'Download deferred confirmation'}
      </Button>
    );
    return (
      <Box component="section" aria-label={data.title}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            gap: 1,
            mb: 1.25,
          }}
        >
          <Typography component="h3" variant="h6">
            {data.title}
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {paid ? `Paid via ${detail.value}` : 'Next installment'}
          </Typography>
        </Box>
        {!paid &&
          installmentTarget &&
          createPortal(
            <Box sx={{ ...glass.tile, borderRadius: `${radius.tile}px`, p: 1.5, mb: 1.5 }}>
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                Due with installment
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {timing.value}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Cairo time
              </Typography>
            </Box>,
            installmentTarget,
          )}
        <Box
          component="dl"
          sx={{
            ...glass.tile,
            borderRadius: `${radius.tile}px`,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            overflow: 'hidden',
            m: 0,
          }}
        >
          {fields.map(({ label, value, wide, mono }, index) => (
            <Box
              key={label}
              sx={{
                gridColumn: wide ? '1 / -1' : undefined,
                px: 1.75,
                py: 1,
                borderBottom: index < fields.length - 1 ? 1 : 0,
                borderRight: !wide && index % 2 === 0 ? 1 : 0,
                borderColor: 'divider',
                overflowWrap: 'anywhere',
              }}
            >
              <Typography component="dt" variant="overline" sx={{ color: 'text.secondary' }}>
                {label}
              </Typography>
              <Typography
                component="dd"
                variant={mono ? 'mono' : 'body2'}
                sx={{ m: 0, fontWeight: mono ? 500 : 600 }}
              >
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
        {!paid && (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            Amount remains due with the specified university installment.
          </Alert>
        )}
        {failure && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {failure}
          </Alert>
        )}
        {downloadTarget ? createPortal(downloadButton, downloadTarget) : downloadButton}
      </Box>
    );
  }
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
