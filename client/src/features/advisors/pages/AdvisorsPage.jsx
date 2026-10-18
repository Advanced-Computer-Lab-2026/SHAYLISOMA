import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorsApi } from '../api';
import AddAdvisorDialog from '../components/AddAdvisorDialog';
import RemoveAdvisorDialog from '../components/RemoveAdvisorDialog';

const columns = [
  {
    field: 'fullName',
    headerName: 'Full name',
    render: (row) => (
      <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>{row.fullName}</Typography>
    ),
  },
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
    render: (advisor) => (
      <StatusChip status={advisor.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
    ),
  },
];

// REQ-11
// REQ-12
// REQ-13
export default function AdvisorsPage() {
  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');
  const { data, meta, loading, error, reload } = useFetch(() => advisorsApi.list(page), [page]);

  return (
    <PageLayout
      title="Advisors"
      subtitle="Advisors currently in the advising system."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Advisors' }]}
      actions={
        <>
          <Button variant="outlined" onClick={() => setIsRemoving(true)}>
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
      <DataTable
        columns={columns}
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
      {isRemoving && (
        <RemoveAdvisorDialog
          onClose={() => setIsRemoving(false)}
          onRemoved={(message) => {
            setNotificationMessage(message);
            setIsRemoving(false);
            setPage(1);
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}
