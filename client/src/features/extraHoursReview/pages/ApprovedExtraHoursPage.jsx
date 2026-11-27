import { useCallback, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import CloseRounded from '@mui/icons-material/CloseRounded';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDate, formatMoney } from '../../../utils/format';
import { glass } from '../../../theme/tokens';
import { extraHoursReviewApi } from '../api';
import PaymentPanel from '../components/PaymentPanel';
import RequestCostDetails from '../components/RequestCostDetails';

const WAITING = 'AWAITING_PAYMENT_CHOICE';

function settlementAction(request) {
  switch (request.settlementStatus) {
    case WAITING:
      return request.settlementOption ? 'Manage payment' : 'Choose payment option';
    case 'PAID':
      return 'View payment';
    case 'DEFERRED_TO_NEXT_INSTALLMENT':
      return 'View deferral';
    default:
      return null;
  }
}

const columns = [
  {
    field: 'term',
    headerName: 'Academic term',
    render: (row) => [labelFor(row.term?.season), row.term?.academicYear].filter(Boolean).join(' '),
  },
  {
    field: 'courses',
    headerName: 'Approved courses',
    wrap: true,
    minWidth: 145,
    render: ({ courses = [] }) =>
      courses.length === 1 ? (
        <NameCode name={courses[0].name} code={courses[0].code} />
      ) : (
        <NameCode
          name={`${courses.length} courses`}
          code={courses.map((course) => course.code).join(', ')}
        />
      ),
  },
  { field: 'requestedHours', headerName: 'Extra hours', align: 'right', numeric: true },
  {
    field: 'totalCost',
    headerName: 'Total cost',
    align: 'right',
    numeric: true,
    render: (row) => (
      <Box component="strong" sx={{ fontWeight: 600 }}>
        {formatMoney(row.totalCost)}
      </Box>
    ),
  },
  {
    field: 'decidedAt',
    headerName: 'Approved',
    numeric: true,
    render: (row) => formatDate(row.decidedAt),
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement status',
    wrap: true,
    render: (row) => labelFor(row.settlementStatus),
  },
];

function ApprovedRequestDialog({ id, mode, onClose, onChanged }) {
  const [params] = useSearchParams();
  const [receiptActions, setReceiptActions] = useState(null);
  const details = useFetch(() => extraHoursReviewApi.mineById(id), [id]);
  const reloadDetails = details.reload;
  const refresh = useCallback(() => {
    reloadDetails();
    onChanged();
  }, [reloadDetails, onChanged]);
  const request = details.data;
  const action = request && settlementAction(request);
  const isSettlement = mode === 'settlement';
  const isPaid = isSettlement && request?.settlementStatus === 'PAID';
  const isDeferred = isSettlement && request?.settlementStatus === 'DEFERRED_TO_NEXT_INSTALLMENT';
  const isManaging = isSettlement && request?.settlementStatus === WAITING;
  const hasSplitLayout = isPaid || isDeferred || isManaging;
  const isCheckoutReturn = isSettlement && /^[a-f0-9]{24}$/i.test(params.get('payment') ?? '');

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth={hasSplitLayout ? 'md' : 'sm'}
      aria-labelledby="approved-request-title"
      slotProps={{
        paper: {
          sx: {
            m: { xs: 1, sm: 4 },
            width: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
            maxHeight: { xs: 'calc(100% - 16px)', sm: 'calc(100% - 64px)' },
          },
        },
      }}
    >
      <DialogTitle
        id="approved-request-title"
        component={hasSplitLayout ? 'div' : 'h2'}
        sx={hasSplitLayout ? { pb: 2 } : undefined}
      >
        {hasSplitLayout ? (
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}
          >
            <Box>
              <Typography component="h2" variant="inherit" sx={{ m: 0 }}>
                {isPaid ? 'Payment details' : action}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Extra credit hours · {labelFor(request.term?.season)} {request.term?.academicYear}
              </Typography>
            </Box>
            <IconButton aria-label="Close payment details" onClick={onClose} size="small">
              <CloseRounded fontSize="small" />
            </IconButton>
          </Box>
        ) : isSettlement ? (
          action || 'Settlement details'
        ) : (
          'Approved request details'
        )}
      </DialogTitle>
      <DialogContent
        dividers
        sx={hasSplitLayout ? { p: 0, borderTop: glass.card.border } : undefined}
      >
        {details.error ? (
          <ErrorState error={details.error} onRetry={reloadDetails} />
        ) : !request ? (
          isCheckoutReturn ? (
            <Alert
              severity="info"
              role="status"
              icon={<CircularProgress size={16} color="inherit" />}
            >
              {params.get('paymentCancelled') === '1'
                ? 'Checking your checkout…'
                : 'Verifying your payment…'}
            </Alert>
          ) : (
            <LoadingState variant="details" rows={4} />
          )
        ) : isSettlement ? (
          <PaymentPanel request={request} onChanged={refresh} receiptActions={receiptActions} />
        ) : (
          <RequestCostDetails request={request} />
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 0.75 }}>
        {(isPaid || isDeferred) && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mr: 'auto' }}>
            {isPaid
              ? 'Keep this receipt for your records.'
              : 'Keep this confirmation for your records.'}
          </Typography>
        )}
        {isManaging && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mr: 'auto' }}>
            Your payment is processed securely.
          </Typography>
        )}
        <Button variant="outlined" onClick={onClose}>
          {isSettlement && request?.settlementStatus === WAITING ? 'Cancel' : 'Close'}
        </Button>
        {(isPaid || isDeferred) && <Box ref={setReceiptActions} />}
      </DialogActions>
    </Dialog>
  );
}

// REQ-88: list and details remain scoped to the signed-in Advising Student by the existing API.
export default function ApprovedExtraHoursPage() {
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null);
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  // Hosted checkout returns to the request route. Mount the existing payment component there
  // so it can reconcile or cancel the returned attempt with the original query parameters.
  const [linkedMode] = useState(() => (searchParams.has('payment') ? 'settlement' : 'details'));
  const linkedId = id ?? searchParams.get('request');
  const active = dialog ?? (linkedId ? { id: linkedId, mode: linkedMode } : null);
  const { data, meta, loading, error, reload } = useFetch(
    () => extraHoursReviewApi.mine({ page }),
    [page],
  );

  function closeDialog() {
    setDialog(null);
    if (id) {
      navigate('/approved-extra-hours', { replace: true });
    } else if (linkedId) {
      const next = new URLSearchParams(searchParams);
      next.delete('request');
      setSearchParams(next, { replace: true });
    }
  }

  const actions = {
    field: 'actions',
    headerName: 'Actions',
    render: (request) => {
      const action = settlementAction(request);
      return (
        <Box
          sx={{ display: 'flex', flexWrap: { xs: 'wrap', lg: 'nowrap' }, gap: 0.75, minWidth: 155 }}
        >
          <Button
            size="small"
            variant="outlined"
            onClick={() => setDialog({ id: request._id, mode: 'details' })}
          >
            View details
          </Button>
          {action && (
            <Button
              size="small"
              variant={request.settlementStatus === WAITING ? 'contained' : 'outlined'}
              onClick={() => setDialog({ id: request._id, mode: 'settlement' })}
            >
              {action}
            </Button>
          )}
        </Box>
      );
    },
  };

  return (
    <PageLayout
      title="Approved extra hours"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Approved extra hours' }]}
      actions={
        <Button component={RouterLink} to="/" variant="outlined">
          Back to Home
        </Button>
      }
    >
      <Panel
        flush
        aria-label="Approved requests"
        sx={{
          '& :is(th, td)': { px: 1.5, py: 1.5 },
          '& thead th': {
            color: 'text.secondary',
            fontSize: '0.875rem',
            fontWeight: 600,
            letterSpacing: '0.025em',
            textTransform: 'uppercase',
            whiteSpace: 'normal',
          },
        }}
      >
        <DenseTable
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          total={meta?.total}
          page={page}
          serverPageSize={meta?.limit ?? 20}
          onPageChange={setPage}
          emptyTitle="No approved extra-hours requests"
          emptyDescription="Your requests will appear here after Coordinator approval."
          columns={[...columns, actions]}
        />
      </Panel>
      {active && (
        <ApprovedRequestDialog
          key={active.id}
          id={active.id}
          mode={active.mode}
          onClose={closeDialog}
          onChanged={reload}
        />
      )}
    </PageLayout>
  );
}
