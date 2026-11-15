import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { InkPanel, InkRow } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber } from '../../../motion';
import { displayFamily, palette } from '../../../theme/tokens';
import { formatDate, formatMoney } from '../../../utils/format';
import DeferredChargeAction from '../../deferredCharges/DeferredChargeAction';
import PaymentAction from '../../payments/PaymentAction';
import SettlementDocumentCard from '../../settlementDocuments/SettlementDocumentCard';
import { walletApi } from '../../wallet/api';
import SettlementOptionAction from './SettlementOptionAction';

const muted = 'rgba(255,255,255,.7)';
const SETTLING = ['AWAITING_PAYMENT_CHOICE', 'PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'];

const termName = (request) =>
  request.term ? `${labelFor(request.term.season)} ${request.term.academicYear ?? ''}`.trim() : '';

function headline(request) {
  const term = termName(request);
  switch (request.settlementStatus) {
    case 'AWAITING_PAYMENT_CHOICE':
      return [
        `To pay${term ? ` for ${term}` : ''}`,
        "Your schedule can't be processed until you choose.",
      ];
    case 'PAID':
      return [`Paid${term ? ` for ${term}` : ''}`, 'Your approved hours and courses are active.'];
    case 'DEFERRED_TO_NEXT_INSTALLMENT':
      return [
        `Deferred${term ? ` for ${term}` : ''}`,
        'The amount stays due with your next university installment.',
      ];
    default:
      return [`Approved${term ? ` for ${term}` : ''}`, labelFor(request.settlementStatus)];
  }
}

/**
 * The black payment panel (docs/approved-designs/ApprovedExtraHours): what this approved request
 * costs, then the real settlement steps (REQ-90 choose, REQ-91/93 pay, REQ-92 defer, REQ-94
 * documents) in a white tile, exactly as on the details page, then the facts that matter.
 */
export default function PaymentPanel({ request, onChanged }) {
  const wallet = useFetch(() => walletApi.getBalance(), [request.settlementStatus]);
  const [label, sentence] = headline(request);
  const awaiting =
    request.decision === 'APPROVED' && request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  const balance = wallet.data ? Number(wallet.data.balance) : null;

  return (
    <InkPanel
      aria-label="Payment"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        maxHeight: { lg: '100%' },
        alignSelf: 'start',
      }}
    >
      <Typography sx={{ fontSize: 12.5, color: muted }}>{label}</Typography>
      <Box
        sx={{
          fontFamily: displayFamily,
          fontWeight: 700,
          fontSize: 40,
          letterSpacing: '-0.04em',
          lineHeight: 1.15,
        }}
      >
        <AnimatedNumber value={Number(request.totalCost) || 0} format={formatMoney} />
      </Box>
      <Typography sx={{ fontSize: 13, color: muted, mb: 1.5 }}>{sentence}</Typography>

      {SETTLING.includes(request.settlementStatus) && (
        // The settlement steps on white, so their buttons and notices read as everywhere else
        <Box
          sx={{
            flex: '0 1 auto',
            minHeight: 0,
            overflowY: 'auto',
            bgcolor: palette.paper,
            color: 'text.primary',
            borderRadius: '16px',
            p: '14px 16px',
            display: 'grid',
            gap: 2,
          }}
        >
          <SettlementOptionAction key={request._id} request={request} onSelected={onChanged} bare />
          <PaymentAction request={request} onPaid={onChanged} bare />
          {awaiting && request.settlementOption === 'NEXT_INSTALLMENT' && (
            <DeferredChargeAction request={request} onConfirmed={onChanged} bare />
          )}
          {['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'].includes(request.settlementStatus) && (
            <SettlementDocumentCard requestId={request._id} bare />
          )}
        </Box>
      )}

      <Box sx={{ mt: 1.5 }}>
        <InkRow
          label="Option"
          value={request.settlementOption ? labelFor(request.settlementOption) : 'Not selected'}
        />
        {balance !== null && (
          <InkRow label="Wallet balance" value={formatMoney(balance)} tone="gold" />
        )}
        {awaiting && request.settlementOption === 'PAY_NOW' && balance !== null && (
          <InkRow
            label="Wallet after paying"
            value={
              balance >= request.totalCost
                ? formatMoney(balance - request.totalCost)
                : `${formatMoney(request.totalCost - balance)} short`
            }
            tone={balance >= request.totalCost ? undefined : 'red'}
          />
        )}
        <InkRow label="Approved" value={formatDate(request.decidedAt)} />
      </Box>
    </InkPanel>
  );
}
