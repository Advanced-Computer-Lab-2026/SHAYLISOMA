import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import StatusChip from '../../../components/common/StatusChip';
import Typography from '@mui/material/Typography';
import { Facts } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDate, formatHours, formatMoney } from '../../../utils/format';
import { glass } from '../../../theme/tokens';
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
export default function PaymentPanel({ request, onChanged, receiptActions }) {
  const [installmentSummary, setInstallmentSummary] = useState(null);
  const wallet = useFetch(() => walletApi.getBalance(), [request.settlementStatus]);
  const awaiting =
    request.decision === 'APPROVED' && request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  const balance = wallet.data ? Number(wallet.data.balance) : null;
  const payingNow = awaiting && request.settlementOption === 'PAY_NOW';
  const walletShortfall = payingNow && balance !== null && balance < request.totalCost;
  const paid = request.settlementStatus === 'PAID';
  const deferred = request.settlementStatus === 'DEFERRED_TO_NEXT_INSTALLMENT';

  if (paid || deferred || awaiting) {
    const summary = [
      [
        'Academic term',
        [labelFor(request.term?.season), request.term?.academicYear].filter(Boolean).join(' '),
      ],
      ['Approved extra hours', formatHours(request.requestedHours)],
      [
        'Payment option',
        request.settlementOption ? labelFor(request.settlementOption) : 'Not selected',
      ],
      ['Approved on', formatDate(request.decidedAt)],
      ...(balance !== null ? [['Wallet balance', formatMoney(balance)]] : []),
      ...(payingNow && balance !== null
        ? [
            [
              'Wallet after paying',
              walletShortfall
                ? `${formatMoney(request.totalCost - balance)} short`
                : formatMoney(balance - request.totalCost),
              walletShortfall,
            ],
          ]
        : []),
    ];
    return (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 2fr)' },
        }}
      >
        <Box
          sx={{
            p: 3,
            borderRight: { sm: glass.card.border },
            borderBottom: { xs: glass.card.border, sm: 0 },
          }}
        >
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            {awaiting ? 'Amount due' : 'Total amount'}
          </Typography>
          <Typography variant="h3" sx={{ mb: 1 }}>
            {formatMoney(request.totalCost)}
          </Typography>
          <StatusChip
            status={request.settlementStatus}
            label={awaiting ? 'Payment required' : undefined}
            size="small"
          />
          <Box component="dl" sx={{ m: 0, my: 2, borderTop: 1, borderColor: 'divider' }}>
            {summary.map(([label, value, shortfall]) => (
              <Box
                key={label}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 1,
                  py: 1,
                  borderBottom: 1,
                  borderColor: 'divider',
                }}
              >
                <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                  {label}
                </Typography>
                <Typography
                  component="dd"
                  variant="body2"
                  sx={{
                    m: 0,
                    textAlign: 'right',
                    fontWeight: 600,
                    ...(shortfall && { color: 'error.main' }),
                  }}
                >
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
          {deferred && <Box ref={setInstallmentSummary} />}
          <Alert severity={paid ? 'success' : deferred ? 'info' : 'warning'}>
            {settlementMessage(request.settlementStatus)}
          </Alert>
        </Box>
        <Box sx={{ display: 'grid', alignContent: 'start', gap: 1.5, minWidth: 0, p: 3 }}>
          {paid || deferred ? (
            <>
              <SettlementDocumentCard
                requestId={request._id}
                receiptLayout
                downloadTarget={receiptActions}
                installmentTarget={installmentSummary}
              />
              <PaymentAction request={request} onPaid={onChanged} bare receiptLayout={paid} />
            </>
          ) : (
            <>
              <SettlementOptionAction
                key={request._id}
                request={request}
                onSelected={onChanged}
                bare
                manageLayout
              />
              <PaymentAction
                request={request}
                onPaid={onChanged}
                bare
                manageLayout
                walletShortfall={walletShortfall}
              />
              {request.settlementOption === 'NEXT_INSTALLMENT' && (
                <DeferredChargeAction request={request} onConfirmed={onChanged} bare manageLayout />
              )}
            </>
          )}
        </Box>
      </Box>
    );
  }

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
