import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { Facts } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDate, formatHours, formatMoney } from '../../../utils/format';
import DeferredChargeAction from '../../deferredCharges/DeferredChargeAction';
import PaymentAction from '../../payments/PaymentAction';
import SettlementDocumentCard from '../../settlementDocuments/SettlementDocumentCard';
import { walletApi } from '../../wallet/api';
import SettlementOptionAction from './SettlementOptionAction';

const SETTLING = ['AWAITING_PAYMENT_CHOICE', 'PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'];

function settlementMessage(status) {
  switch (status) {
    case 'AWAITING_PAYMENT_CHOICE':
      return 'Complete settlement before your approved hours can be activated.';
    case 'PAID':
      return 'Your approved hours and courses are active.';
    case 'DEFERRED_TO_NEXT_INSTALLMENT':
      return 'The amount stays due with your next university installment.';
    default:
      return labelFor(status);
  }
}

// REQ-88: place the existing settlement actions in the student request dialog.
export default function PaymentPanel({ request, onChanged }) {
  const wallet = useFetch(() => walletApi.getBalance(), [request.settlementStatus]);
  const awaiting =
    request.decision === 'APPROVED' && request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  const balance = wallet.data ? Number(wallet.data.balance) : null;
  const payingNow = awaiting && request.settlementOption === 'PAY_NOW';

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
      <Facts
        items={[
          {
            label: 'Academic term',
            value: [labelFor(request.term?.season), request.term?.academicYear]
              .filter(Boolean)
              .join(' '),
          },
          { label: 'Approved extra hours', value: formatHours(request.requestedHours) },
          // The existing payment action includes the amount when Pay Now is selected.
          !payingNow && {
            label: 'Total amount',
            value: formatMoney(request.totalCost),
            mono: true,
          },
          {
            label: 'Option',
            value: request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
          },
          balance !== null && { label: 'Wallet balance', value: formatMoney(balance), mono: true },
          payingNow &&
            balance !== null && {
              label: 'Wallet after paying',
              value:
                balance >= request.totalCost
                  ? formatMoney(balance - request.totalCost)
                  : `${formatMoney(request.totalCost - balance)} short`,
              mono: true,
            },
          { label: 'Approved', value: formatDate(request.decidedAt) },
        ]}
      />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {settlementMessage(request.settlementStatus)}
      </Typography>
      {SETTLING.includes(request.settlementStatus) && (
        <>
          <Divider />
          <SettlementOptionAction key={request._id} request={request} onSelected={onChanged} bare />
          <PaymentAction request={request} onPaid={onChanged} bare />
          {awaiting && request.settlementOption === 'NEXT_INSTALLMENT' && (
            <DeferredChargeAction request={request} onConfirmed={onChanged} bare />
          )}
          {['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(request.settlementStatus) && (
            <SettlementDocumentCard requestId={request._id} bare />
          )}
        </>
      )}
    </Box>
  );
}
