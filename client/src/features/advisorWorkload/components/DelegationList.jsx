import { useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import { Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { formatShortDateTime } from '../../../utils/format';
import { advisorWorkloadApi } from '../api';
import { whiteSurface } from './workforceUi';

const tones = { ACTIVE: 'OPEN', COMPLETED: 'COMPLETED', EXPIRED: 'EXPIRED', REVOKED: 'CANCELLED' };
const labels = { ACTIVE: 'Active', COMPLETED: 'Completed', EXPIRED: 'Expired', REVOKED: 'Revoked' };
const priorities = { URGENT: 'Urgent', HIGH: 'High', NORMAL: 'Normal' };

// EF-45, EF-46
export default function DelegationList({
  personal = false,
  revision = 0,
  onChanged,
  activeOnly = false,
  focusId,
}) {
  const { data, loading, error, reload } = useFetch(
    () => advisorWorkloadApi.delegations(personal),
    [personal, revision],
  );
  const [saving, setSaving] = useState(null);
  const [actionError, setActionError] = useState(null);

  const [revokeId, setRevokeId] = useState(null);
  const [reason, setReason] = useState('');
  const visible = (data ?? []).filter((row) => !activeOnly || row.status === 'ACTIVE');

  async function revoke(id) {
    setSaving(id);
    setActionError(null);
    try {
      await advisorWorkloadApi.revoke(id, reason.trim());
      setRevokeId(null);
      onChanged?.();
      reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setSaving(null);
    }
  }

  return (
    <Panel sx={whiteSurface} id={personal ? undefined : 'active-delegations'}>
      <PanelTitle>{personal ? 'Active temporary coverage' : 'Active delegations'}</PanelTitle>
      {actionError && <Alert severity="error">{actionError}</Alert>}
      {loading ? (
        <LoadingState variant="details" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !visible.length ? (
        personal ? (
          <EmptyState title="No delegated work" />
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No delegations yet.
          </Typography>
        )
      ) : (
        <Stack component="ul" spacing={1.5} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {visible.map((row) => (
            <Box
              component="li"
              key={row._id}
              sx={{
                borderBottom: 1,
                bgcolor: focusId === row._id ? 'action.hover' : undefined,
                borderColor: 'divider',
                pb: 1.5,
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: 1,
              }}
            >
              <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {
                    {
                      GRADUATION_DRAFT: 'Private graduation draft',
                      SCHEDULE_PREPARATION: 'Schedule preparation',
                      SLOT_CHANGE: 'Slot change',
                    }[row.kind]
                  }
                  {row.student?.fullName && ' / ' + row.student.fullName}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  Original advisor: {row.originalAdvisor?.fullName ?? 'Unassigned'}
                  {(!personal || !row.canOpenCase) &&
                    ` / Receiving advisor: ${row.recipient?.fullName ?? 'Unavailable'}`}
                  {' / '}
                  {priorities[row.priority] ?? row.priority} priority
                </Typography>
                <Typography variant="body2">
                  Expires {formatShortDateTime(row.expiresAt)} (Cairo) / {row.reason}
                </Typography>
              </Box>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                <StatusChip status={tones[row.status]} label={labels[row.status]} />
                {row.status === 'ACTIVE' &&
                  (personal ? (
                    row.canOpenCase && (
                      <Button
                        variant="contained"
                        component={Link}
                        to={
                          row.kind === 'GRADUATION_DRAFT'
                            ? '/graduation-plans/' + row.source + '?from=delegated'
                            : row.kind === 'SCHEDULE_PREPARATION'
                              ? '/delegated-work/schedules/' + row._id
                              : '/advising-slot-change-requests/' + row.source + '?from=delegated'
                        }
                      >
                        Open delegated case
                      </Button>
                    )
                  ) : (
                    <Button
                      variant="outlined"
                      color="error"
                      onClick={() => {
                        setRevokeId(row._id);
                        setReason('');
                      }}
                      loading={saving === row._id}
                      disabled={Boolean(saving)}
                    >
                      Revoke
                    </Button>
                  ))}
              </Stack>
            </Box>
          ))}
        </Stack>
      )}
      <Dialog
        open={Boolean(revokeId)}
        onClose={saving ? undefined : () => setRevokeId(null)}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: whiteSurface } }}
      >
        <DialogTitle>Revoke delegation?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Access ends immediately and unfinished work returns to the original advisor.
          </Typography>
          {actionError && <Alert severity="error">{actionError}</Alert>}
          <TextField
            required
            label="Revocation reason"
            fullWidth
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 300 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button disabled={Boolean(saving)} onClick={() => setRevokeId(null)}>
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            loading={Boolean(saving)}
            disabled={reason.trim().length < 3}
            onClick={() => revoke(revokeId)}
          >
            Revoke delegation
          </Button>
        </DialogActions>
      </Dialog>
    </Panel>
  );
}
