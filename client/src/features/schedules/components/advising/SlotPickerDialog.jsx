// Owner: Person 8 — REQ-75: a chosen course's groups for one component, with remaining seats.
// Picking a group assigns it (REQ-76) or replaces the current one (REQ-77) straight away.
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../../components/common/ErrorState';
import LoadingState from '../../../../components/common/LoadingState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { useFetch } from '../../../../hooks/useFetch';
import { schedulesApi } from '../../api';
import { meetingsLabel } from './slotOptions';

const seatsText = (group) =>
  group.held
    ? 'The student holds a seat'
    : `${group.remainingCapacity} of ${group.capacity} seats left`;

export default function SlotPickerDialog({ open, studentId, course, type, busy, onPick, onClose }) {
  const { data, loading, error, reload } = useFetch(
    () => (open ? schedulesApi.advisingCourseSlots(studentId, course._id) : { data: null }),
    [open, studentId, course?._id],
  );
  const component = data?.components?.find((entry) => entry.type === type);

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        {course?.code} · {labelFor(type)} groups
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          Choose the group for {course?.name}. Full groups and groups that overlap the student’s
          other classes can’t be chosen.
        </Typography>
        {loading && !data ? (
          <LoadingState variant="table" rows={3} columns={2} />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !component?.groups.length ? (
          <Alert severity="warning">
            {course?.code} has no published {labelFor(type).toLowerCase()} groups this term.
          </Alert>
        ) : (
          <List disablePadding sx={{ display: 'grid', gap: 1 }}>
            {component.groups.map((group) => {
              const blocked = group.full || Boolean(group.clashesWith);
              return (
                <ListItemButton
                  key={group._id}
                  disabled={busy || blocked || group.held}
                  onClick={() => onPick(group)}
                  sx={{
                    borderRadius: 2,
                    border: 1,
                    borderColor: 'divider',
                    alignItems: 'flex-start',
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                      useFlexGap
                    >
                      <Typography sx={{ fontWeight: 600 }}>
                        {labelFor(type)} {group.groupNumber}
                      </Typography>
                      {group.held && <StatusChip status="APPROVED" label="Assigned" size="small" />}
                      {group.full && <StatusChip status="REJECTED" label="Full" size="small" />}
                      {group.clashesWith && (
                        <StatusChip status="PENDING" label="Clash" size="small" />
                      )}
                    </Stack>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {meetingsLabel(group)}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {seatsText(group)}
                    </Typography>
                    {group.clashesWith && (
                      <Typography variant="body2" sx={{ color: 'warning.main' }}>
                        Overlaps {group.clashesWith}
                      </Typography>
                    )}
                  </Box>
                </ListItemButton>
              );
            })}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
