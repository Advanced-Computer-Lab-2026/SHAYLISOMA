import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatMoney } from '../../../utils/format';
import { extraHoursHistoryApi } from '../api';

// REQ-120
export default function AdvisorReversalRequests() {
  const { data, loading, error, reload } = useFetch(extraHoursHistoryApi.reversalOptions, []);
  const toast = useToast();
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (isSubmitting || !reason.trim()) return;
    setIsSubmitting(true);
    setFailure('');
    try {
      await extraHoursHistoryApi.requestReversal(selected, reason.trim());
      setSelected(null);
      setReason('');
      toast.success('Reversal request submitted');
      reload();
    } catch (err) {
      setFailure(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <DetailsCard title="Request a charge reversal" items={[]}>
      <Stack spacing={2}>
        {loading ? (
          <LoadingState variant="details" />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data?.length ? (
          <Typography variant="body2">
            No paid or deferred requests for your assigned students.
          </Typography>
        ) : (
          data.map((request) => (
            <Stack
              key={request._id}
              direction="row"
              spacing={2}
              sx={{ alignItems: 'center', flexWrap: 'wrap' }}
            >
              <Typography variant="body2">
                {request.student?.fullName} · {formatMoney(request.totalCost)} ·{' '}
                {request.settlementStatus === 'PAID' ? 'Paid' : 'Deferred'}
              </Typography>
              {request.reversalRequest?.status === 'PENDING' ? (
                <Typography variant="body2">Awaiting staff review</Typography>
              ) : (
                <Button
                  disabled={isSubmitting}
                  onClick={() => {
                    setSelected(request._id);
                    setReason('');
                    setFailure('');
                  }}
                >
                  Request reversal
                </Button>
              )}
            </Stack>
          ))
        )}
        {selected && (
          <Stack component="form" spacing={2} onSubmit={submit}>
            {failure && <Alert severity="error">{failure}</Alert>}
            <TextField
              required
              multiline
              label="Reason for reversal"
              value={reason}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              disabled={isSubmitting}
              onChange={(event) => setReason(event.target.value)}
            />
            <Stack direction="row" spacing={1}>
              <Button onClick={() => setSelected(null)} disabled={isSubmitting}>
                Back
              </Button>
              <Button
                type="submit"
                variant="contained"
                loading={isSubmitting}
                disabled={!reason.trim()}
              >
                Submit request
              </Button>
            </Stack>
          </Stack>
        )}
      </Stack>
    </DetailsCard>
  );
}
