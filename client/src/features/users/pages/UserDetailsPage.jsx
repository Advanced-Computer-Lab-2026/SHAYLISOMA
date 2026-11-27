import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, InkPanel, InkRow, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { displayFamily, progressColor, monoFamily } from '../../../theme/tokens';
import { formatDate, initials } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { usersApi } from '../api';
import AccountStatusAction from '../components/AccountStatusAction';

// REQ-10
export default function UserDetailsPage() {
  const { id } = useParams();
  const { data: account, loading, error, reload } = useFetch(() => usersApi.getById(id), [id]);
  return (
    <PageLayout
      title={account?.fullName ?? 'User account'}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Users', to: '/users' },
        { label: account?.fullName ?? 'User account' },
      ]}
      actions={!loading && !error && <AccountStatusAction account={account} onUpdated={reload} />}
    >
      {loading ? (
        <LoadingState variant="details" rows={4} />
      ) : error?.status === 404 || error?.status === 400 ? (
        <Card>
          <EmptyState
            title="User account not found"
            description="Check the account link or return to the user list."
            action={
              <Button component={RouterLink} to="/users" variant="contained">
                Return to Users
              </Button>
            }
          />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : account ? (
        // The black card says who this is; the facts beside it are everything else on the account
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', md: '360px minmax(0, 1fr)' },
          }}
        >
          <InkPanel sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
              <Box
                aria-hidden
                sx={{
                  width: 56,
                  height: 56,
                  borderRadius: '50%',
                  background: `var(--advisa-progress-fill, ${progressColor})`,
                  color: 'common.white',
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: displayFamily,
                  fontWeight: 700,
                  fontSize: 20,
                  flexShrink: 0,
                }}
              >
                {initials(account.fullName)}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600, fontSize: 17 }} noWrap>
                  {account.fullName}
                </Typography>
                <Typography sx={{ fontFamily: monoFamily, fontSize: 12, color: '#A6A6A6' }} noWrap>
                  {account.email}
                </Typography>
              </Box>
            </Box>
            <Box>
              <InkRow label="Role" value={labelFor(account.role)} />
              <InkRow
                label="Account status"
                value={account.isActive ? 'Active' : 'Inactive'}
                tone={account.isActive ? 'green' : 'red'}
              />
              {account.studentProfile?.studentId && (
                <InkRow label="Student ID" value={account.studentProfile.studentId} tone="gold" />
              )}
            </Box>
          </InkPanel>
          <Panel>
            <PanelTitle action={<StatusChip status={account.isActive ? 'ACTIVE' : 'INACTIVE'} />}>
              Account information
            </PanelTitle>
            <Facts
              columns={3}
              items={[
                { label: 'GUC email', value: account.email, mono: true, span: 2 },
                { label: 'Role', value: labelFor(account.role) },
                account.studentProfile?.studentId && {
                  label: 'Student ID',
                  value: account.studentProfile.studentId,
                  mono: true,
                },
                account.createdAt && {
                  label: 'Member since',
                  value: formatDate(account.createdAt),
                },
                account.updatedAt && {
                  label: 'Last updated',
                  value: formatDate(account.updatedAt),
                },
              ]}
            />
            <Typography
              sx={{ mt: 2, pt: 1.5, borderTop: rowRule, fontSize: 13, color: 'text.secondary' }}
            >
              {account.isActive
                ? 'This account can log in. Deactivate it to block access; its history is kept.'
                : 'This account cannot log in. Activate it to restore access.'}
            </Typography>
          </Panel>
        </Box>
      ) : null}
    </PageLayout>
  );
}
