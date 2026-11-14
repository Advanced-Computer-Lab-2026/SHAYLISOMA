import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { InkPanel } from '../../../components/layout/surfaces';
import { ROLES } from '../../../constants/enums';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { studentsApi } from '../../students/api';
import { useAccountStatus } from './useAccountStatus';

const muted = 'rgba(255,255,255,.72)';

function Line({ label, value, tag = false }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 2,
        py: 1.25,
        fontSize: 14,
        borderTop: '1px solid rgba(255,255,255,.1)',
      }}
    >
      <span>{label}</span>
      {tag ? (
        <Box
          component="span"
          sx={{
            px: 1.25,
            py: 0.25,
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600,
            bgcolor: 'rgba(255,255,255,.14)',
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </Box>
      ) : (
        <Box component="b" sx={{ fontWeight: 600, textAlign: 'right' }}>
          {value}
        </Box>
      )}
    </Box>
  );
}

// REQ-10: the activate/deactivate confirmation, shown as the list page's black card instead of
// a dialog. Mount it with key={account._id}.
export default function AccountStatusCard({ account, onClose, onUpdated }) {
  const { allowed, isDeactivating, isSaving, submit } = useAccountStatus(account, onUpdated);
  const isAdvisor = account.role === ROLES.ADVISOR;
  // REQ-10/14: deactivating an advisor unassigns their advising students, so name them first
  const { data: affected } = useFetch(
    () =>
      isDeactivating && isAdvisor
        ? studentsApi.list({ assignedAdvisor: account._id, limit: 100 })
        : { data: [] },
    [account._id, isDeactivating],
  );
  if (!allowed) return null;
  const students = affected ?? [];

  return (
    <InkPanel aria-label={isDeactivating ? 'Deactivate account' : 'Activate account'}>
      <Typography sx={{ fontSize: 13, color: muted }}>
        {isDeactivating ? 'Deactivate this account?' : 'Activate this account?'}
      </Typography>
      <Typography
        sx={{
          fontFamily: displayFamily,
          fontWeight: 700,
          fontSize: 26,
          letterSpacing: '-0.03em',
          lineHeight: 1.2,
          mt: 0.75,
          overflowWrap: 'anywhere',
        }}
      >
        {account.fullName}
      </Typography>
      <Typography
        sx={{
          fontFamily: monoFamily,
          fontSize: 12,
          color: muted,
          mb: 1.25,
          overflowWrap: 'anywhere',
        }}
      >
        {account.email}
      </Typography>
      {isDeactivating ? (
        <>
          <Line label="Can no longer log in or use a session" value="At once" tag />
          {students.length > 0 && (
            <Line
              label={`${students.length} advising ${students.length === 1 ? 'student' : 'students'}`}
              value="Become unassigned"
            />
          )}
          <Line label="Account and history" value="Kept, never deleted" />
          {students.length > 0 && (
            <Typography sx={{ fontSize: 13, color: muted, pt: 0.5 }}>
              {students.map((student) => student.fullName).join(', ')}. You can assign a new advisor
              from Students.
            </Typography>
          )}
        </>
      ) : (
        <>
          <Line label="Can log in again" value="At once" tag />
          <Line label="Credentials" value="The existing ones" />
        </>
      )}
      <Box sx={{ display: 'flex', gap: 1, mt: 1.75 }}>
        <Button
          variant="contained"
          disabled={isSaving}
          onClick={onClose}
          sx={{
            flex: 1,
            bgcolor: 'rgba(255,255,255,.14)',
            color: '#FFFFFF',
            '&:hover': { bgcolor: 'rgba(255,255,255,.22)' },
          }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          color={isDeactivating ? 'error' : 'success'}
          loading={isSaving}
          onClick={async () => {
            if (await submit()) onClose();
          }}
          sx={{ flex: 1.4 }}
        >
          {isDeactivating ? 'Deactivate' : 'Activate'}
        </Button>
      </Box>
    </InkPanel>
  );
}
