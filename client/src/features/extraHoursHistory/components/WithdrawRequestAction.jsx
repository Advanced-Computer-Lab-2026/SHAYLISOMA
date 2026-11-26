import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useToast } from '../../../hooks/useToast';
import { extraHoursHistoryApi } from '../api';

// REQ-96: visibility is a convenience; the server atomically enforces the same restrictions.
export default function WithdrawRequestAction({
  request,
  eligible,
  confirming,
  onConfirmingChange,
  saving,
  onSavingChange,
  onClose,
  onChanged,
}) {
  const toast = useToast();

  async function withdraw() {
    if (!eligible || !confirming || saving) return;
    onSavingChange(true);
    let succeeded = false;
    try {
      const result = await extraHoursHistoryApi.withdraw(request._id);
      toast.success(result.message);
      succeeded = true;
    } catch (error) {
      toast.error(error);
    } finally {
      onSavingChange(false);
      onChanged(succeeded);
    }
  }
  if (eligible && confirming) {
    return (
      <Box sx={{ display: 'grid', gap: 1, width: '100%' }}>
        <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>
          Withdrawing marks this request as Withdrawn and prevents approval. Its history stays
          available.
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={withdraw} loading={saving}>
            Confirm withdrawal
          </Button>
          <Button variant="outlined" onClick={() => onConfirmingChange(false)} disabled={saving}>
            Cancel
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <>
      <Button variant="outlined" onClick={onClose}>
        Close
      </Button>
      {eligible && (
        <Button
          variant="text"
          onClick={() => onConfirmingChange(true)}
          sx={{
            color: 'text.secondary',
            textDecoration: 'underline',
            textUnderlineOffset: '0.15em',
            '&:hover': { bgcolor: 'action.hover' },
          }}
        >
          Withdraw request
        </Button>
      )}
    </>
  );
}
