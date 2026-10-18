import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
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
        <DetailsCard
          title="Account information"
          columns={3}
          items={[
            // The full name is the page title, so it isn't repeated here
            {
              label: 'GUC email',
              value: <Typography variant="mono">{account.email}</Typography>,
            },
            { label: 'Role', value: labelFor(account.role) },
            {
              label: 'Account status',
              value: <StatusChip status={account.isActive ? 'ACTIVE' : 'INACTIVE'} />,
            },
          ]}
        />
      ) : null}
    </PageLayout>
  );
}
