import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { advisorsApi } from '../api';
import AddAdvisorDialog from '../components/AddAdvisorDialog';
import RemoveAdvisorDialog from '../components/RemoveAdvisorDialog';

const columns = [
  { field: 'fullName', headerName: 'Full name' },
  {
    field: 'email',
    headerName: 'GUC email',
    render: (advisor) => <Typography variant="mono">{advisor.email}</Typography>,
  },
  {
    field: 'addedAt',
    headerName: 'Added on',
    render: (advisor) => (
      <Typography variant="mono">{formatDateTime(advisor.advisorProfile?.addedAt)}</Typography>
    ),
  },
  {
    field: 'isActive',
    headerName: 'Account status',
    render: (advisor) => <StatusChip status={advisor.isActive ? 'ACTIVE' : 'INACTIVE'} />,
  },
];

// REQ-11
// REQ-12
// REQ-13
export default function AdvisorsPage() {
  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  // false = closed, null = find by email, an advisor = that row's advisor, ready to confirm
  const [removing, setRemoving] = useState(false);
  const [lookingUp, setLookingUp] = useState('');
  const toast = useToast();

  // REQ-12: the row's Remove button loads who would become unassigned, then asks to confirm
  async function removeFromRow(advisor) {
    setLookingUp(advisor._id);
    try {
      const { data: found } = await advisorsApi.lookup(advisor.email);
      setRemoving(found);
    } catch (lookupError) {
      toast.error(lookupError);
    } finally {
      setLookingUp('');
    }
  }
  const [notificationMessage, setNotificationMessage] = useState('');
  const [filters, setFilters] = useState({ search: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => advisorsApi.list(page, filters.search),
    [page, filters.search],
  );

  return (
    <PageLayout
      title="Advisors"
      subtitle="Advisors currently in the advising system."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Advisors' }]}
      actions={
        <>
          <Button variant="outlined" onClick={() => setRemoving(null)}>
            Remove advisor
          </Button>
          <Button variant="contained" startIcon={<AddRounded />} onClick={() => setIsAdding(true)}>
            Add advisor
          </Button>
        </>
      }
    >
      {notificationMessage && (
        <Alert severity="info" onClose={() => setNotificationMessage('')} sx={{ mb: 2 }}>
          {notificationMessage}
        </Alert>
      )}
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        searchPlaceholder="Search advisors by name or GUC email"
        resultCount={meta?.total}
        resultLabel="advisors"
      />
      <DataTable
        columns={[
          ...columns,
          {
            field: 'actions',
            headerName: '',
            render: (advisor) => (
              <Button
                size="small"
                color="error"
                variant="outlined"
                loading={lookingUp === advisor._id}
                disabled={Boolean(lookingUp)}
                onClick={() => removeFromRow(advisor)}
                aria-label={`Remove ${advisor.fullName}`}
              >
                Remove
              </Button>
            ),
          },
        ]}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        emptyTitle="No advisors in the advising system"
        emptyDescription="Add an advisor using their existing GUC email account."
      />
      {isAdding && (
        <AddAdvisorDialog
          onClose={() => setIsAdding(false)}
          onAdded={(message) => {
            setNotificationMessage(message);
            setIsAdding(false);
            setPage(1);
            reload();
          }}
        />
      )}
      {removing !== false && (
        <RemoveAdvisorDialog
          key={removing?._id ?? 'find'}
          initialAdvisor={removing}
          onClose={() => setRemoving(false)}
          onRemoved={(message) => {
            setNotificationMessage(message);
            setRemoving(false);
            setPage(1);
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}
