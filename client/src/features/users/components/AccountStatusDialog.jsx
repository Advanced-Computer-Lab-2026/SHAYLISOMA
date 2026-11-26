import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Facts } from '../../../components/layout/surfaces';
import { ROLES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { studentsApi } from '../../students/api';
import { useAccountStatus } from './useAccountStatus';

// REQ-10: confirm the existing account-status operation from the Users table.
export default function AccountStatusDialog({ account, onClose, onUpdated }) {
  const { allowed, isDeactivating, isSaving, submit } = useAccountStatus(account, onUpdated);
  const warnAboutAssignments = isDeactivating && account.role === ROLES.ADVISOR;
  const { data, meta, loading, error } = useFetch(
    () =>
      warnAboutAssignments
        ? studentsApi.list({ assignedAdvisor: account._id, limit: 100 })
        : { data: [] },
    [account._id, warnAboutAssignments],
  );
  if (!allowed) return null;

  const students = data ?? [];
  const shownStudents = students.map((student) => student.fullName).join(', ');

  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={isSaving ? undefined : onClose}
      aria-labelledby="account-status-title"
    >
      <DialogTitle id="account-status-title">
        {isDeactivating ? 'Deactivate account?' : 'Activate account?'}
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={1.5}>
          <Facts
            columns={2}
            sx={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}
            items={[
              { label: 'Name', value: account.fullName, span: 2 },
              { label: 'GUC email', value: account.email, mono: true, span: 2 },
              { label: 'Role', value: labelFor(account.role) },
              account.studentProfile?.studentId && {
                label: 'Student ID',
                value: account.studentProfile.studentId,
                mono: true,
              },
            ]}
          />
          <Typography variant="body2">
            {isDeactivating
              ? 'The user will immediately lose access, including any active session. Their account, academic records, schedules, and audit history will be preserved.'
              : 'The user will be able to log in again immediately using their existing credentials.'}
          </Typography>
          {warnAboutAssignments && (
            <Typography role="status" variant="body2" sx={{ color: 'text.secondary' }}>
              Any students currently assigned to this Advisor will become unassigned. Their history
              is kept, and you can assign a new Advisor from Students.
              {loading && ' Checking current assignments…'}
              {error && ' The list of assigned students is unavailable.'}
              {shownStudents &&
                (meta?.total > students.length
                  ? ` Showing ${students.length} of ${meta.total} assigned students: ${shownStudents}.`
                  : ` Assigned students (${students.length}): ${shownStudents}.`)}
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button autoFocus variant="outlined" disabled={isSaving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={isDeactivating ? 'error' : 'primary'}
          loading={isSaving}
          onClick={async () => {
            if (await submit()) onClose();
          }}
        >
          {isDeactivating ? 'Confirm deactivation' : 'Confirm activation'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
