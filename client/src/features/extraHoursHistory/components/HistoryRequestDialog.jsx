import { useCallback, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import DenseTable from '../../../components/layout/DenseTable';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { Facts, NameCode, PanelTitle } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime, formatHours, formatMoney } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';
import WithdrawRequestAction from './WithdrawRequestAction';

const courseColumns = [
  {
    field: 'code',
    headerName: 'Course',
    wrap: true,
    render: (course) => <NameCode name={course.name} code={course.code} />,
  },
  { field: 'creditHours', headerName: 'Credit hours', align: 'right', numeric: true },
  { field: 'requestedHours', headerName: 'Requested hours', align: 'right', numeric: true },
  {
    field: 'pricePerHour',
    headerName: 'Price per hour',
    align: 'right',
    numeric: true,
    render: (course) => formatMoney(course.pricePerHour),
  },
  {
    field: 'subtotal',
    headerName: 'Subtotal',
    align: 'right',
    numeric: true,
    render: (course) => formatMoney(course.subtotal),
  },
];

const historyColumns = [
  {
    field: 'occurredAt',
    headerName: 'Event',
    wrap: true,
    render: (event) => (
      <>
        <Typography sx={{ fontWeight: 600 }}>{labelFor(event.action)}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {formatDateTime(event.occurredAt)}
        </Typography>
      </>
    ),
  },
  {
    field: 'actor',
    headerName: 'Recorded by',
    wrap: true,
    render: (event) => event.actor?.fullName || 'Unavailable',
  },
  {
    field: 'decision',
    headerName: 'Decision and settlement',
    wrap: true,
    render: (event) => (
      <>
        {labelFor(event.decision)}
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {labelFor(event.settlementStatus)}
        </Typography>
      </>
    ),
  },
  {
    field: 'responseNote',
    headerName: 'Response note',
    wrap: true,
    render: (event) => event.responseNote || '—',
  },
];

// REQ-95/96: show the saved request and its recorded events. Withdrawal keeps its existing guard.
export default function HistoryRequestDialog({ id, confirmWithdrawal, onClose, onChanged }) {
  const { data, loading, error, reload } = useFetch(() => extraHoursHistoryApi.get(id), [id]);
  const [autoConfirm, setAutoConfirm] = useState(confirmWithdrawal);
  const [savingWithdrawal, setSavingWithdrawal] = useState(false);
  const { user } = useAuth();
  const eligible =
    user?.role === 'ADVISOR' &&
    data?.advisor?._id === user._id &&
    data?.decision === 'PENDING' &&
    !data.coordinator &&
    !data.decidedAt &&
    !data.settlementOption &&
    data.settlementStatus === 'NOT_APPLICABLE';
  const confirming = eligible && autoConfirm;
  const withdrawalView = confirmWithdrawal || confirming;
  const refresh = useCallback(
    (succeeded) => {
      onChanged();
      if (succeeded && confirmWithdrawal) onClose();
      else {
        if (succeeded) setAutoConfirm(false);
        reload();
      }
    },
    [confirmWithdrawal, onClose, onChanged, reload],
  );

  return (
    <Dialog
      open
      onClose={savingWithdrawal ? undefined : onClose}
      fullWidth
      maxWidth={withdrawalView ? 'xs' : 'md'}
      aria-labelledby="history-request-title"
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
      <DialogTitle id="history-request-title">
        {withdrawalView ? 'Withdraw extra-hours request?' : 'Extra-hours request history'}
      </DialogTitle>
      {(!confirming || loading || error) && (
        <DialogContent dividers>
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data || (withdrawalView && loading) ? (
            <LoadingState variant="details" />
          ) : withdrawalView ? (
            <Typography variant="body2">
              This request is no longer eligible for withdrawal.
            </Typography>
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 2 }}>
              <Box component="section">
                <PanelTitle color="ink">Request information</PanelTitle>
                <Facts
                  items={[
                    {
                      label: 'Student',
                      value: (
                        <NameCode
                          name={data.student?.fullName}
                          code={data.student?.studentProfile?.studentId}
                        />
                      ),
                    },
                    { label: 'Requesting Advisor', value: data.advisor?.fullName },
                    { label: 'Submitted', value: formatDateTime(data.createdAt) },
                    { label: 'Requested extra hours', value: formatHours(data.requestedHours) },
                    { label: 'Total cost', value: formatMoney(data.totalCost), mono: true },
                  ]}
                />
              </Box>
              <Divider />
              <Box component="section" sx={{ minWidth: 0 }}>
                <PanelTitle color="ink">Requested courses and itemized cost</PanelTitle>
                <DenseTable
                  rows={data.courses ?? []}
                  columns={courseColumns}
                  getRowId={(course) => course.course}
                  emptyTitle="No itemized courses recorded"
                />
              </Box>
              <Divider />
              <Box component="section">
                <PanelTitle color="ink">Decision and settlement</PanelTitle>
                <Facts
                  sx={{ '& > :last-child': { gridColumn: '1 / -1', whiteSpace: 'pre-wrap' } }}
                  items={[
                    {
                      label: 'Coordinator decision',
                      value:
                        data.decision === 'WITHDRAWN' ? 'No decision' : labelFor(data.decision),
                    },
                    data.decision === 'WITHDRAWN' && {
                      label: 'Request status',
                      value: labelFor(user?.role === 'COORDINATOR' ? 'CANCELLED' : 'WITHDRAWN'),
                    },
                    { label: 'Settlement status', value: labelFor(data.settlementStatus) },
                    {
                      label: 'Settlement option',
                      value: data.settlementOption
                        ? labelFor(data.settlementOption)
                        : 'Not selected',
                    },
                    { label: 'Coordinator', value: data.coordinator?.fullName },
                    { label: 'Decision date', value: formatDateTime(data.decidedAt) },
                    { label: 'Response note', value: data.responseNote || '—' },
                  ]}
                />
              </Box>
              <Divider />
              <Box component="section" sx={{ minWidth: 0 }}>
                <PanelTitle color="ink">Recorded history</PanelTitle>
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
                  This log shows recorded decisions and withdrawals. It excludes earlier unrecorded
                  events and financial transitions.
                </Typography>
                <DenseTable
                  rows={(data.history ?? []).map((event, index) => ({
                    ...event,
                    _id: String(index),
                  }))}
                  columns={historyColumns}
                  emptyTitle="No recorded history"
                  emptyDescription="Future Coordinator decisions and withdrawals will appear here."
                />
              </Box>
            </Box>
          )}
        </DialogContent>
      )}
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 0.75 }}>
        {!loading && !error && data ? (
          <WithdrawRequestAction
            request={data}
            eligible={eligible}
            confirming={confirming}
            onConfirmingChange={(next) => {
              if (!next && confirmWithdrawal) onClose();
              else setAutoConfirm(next);
            }}
            saving={savingWithdrawal}
            onSavingChange={setSavingWithdrawal}
            onClose={onClose}
            onChanged={refresh}
          />
        ) : (
          <Button variant="outlined" onClick={onClose} disabled={savingWithdrawal}>
            Close
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
