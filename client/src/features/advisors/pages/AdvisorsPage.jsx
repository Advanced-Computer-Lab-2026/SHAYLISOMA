import { useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { InkNumber, InkPanel, InkRow, NameCode, Panel } from '../../../components/layout/surfaces';
import { monoFamily } from '../../../theme/tokens';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorsApi } from '../api';
import AddAdvisorDialog from '../components/AddAdvisorDialog';
import RemoveAdvisorDialog from '../components/RemoveAdvisorDialog';

const columns = [
  {
    field: 'fullName',
    headerName: 'Advisor',
    render: (advisor) => <NameCode name={advisor.fullName} code={advisor.email} />,
  },
  {
    field: 'addedAt',
    headerName: 'Added on',
    render: (advisor) => (
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
        {formatDateTime(advisor.advisorProfile?.addedAt)}
      </Box>
    ),
  },
  {
    field: 'isActive',
    headerName: 'Account status',
    align: 'right',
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
  const allShown = (data?.length ?? 0) >= (meta?.total ?? 0);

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
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 300px' },
        }}
      >
        <Panel flush aria-label="Advisors">
          <DenseTable
            columns={columns}
            rows={data}
            loading={loading}
            error={error}
            onRetry={reload}
            page={page}
            total={meta?.total}
            onPageChange={setPage}
            serverPageSize={meta?.limit ?? 20}
            emptyTitle="No advisors in the advising system"
            emptyDescription="Add an advisor using their existing GUC email account."
          />
        </Panel>
        {/* The focal card: how many advisors the system has, and who can log in */}
        <InkPanel>
          <InkNumber label="Advisors in the system" value={meta?.total ?? 0} />
          <Box sx={{ mt: 1.5 }}>
            <InkRow
              label={allShown ? 'Active accounts' : 'Active on this page'}
              value={(data ?? []).filter((advisor) => advisor.isActive).length}
              tone="green"
            />
            <InkRow
              label={allShown ? 'Inactive accounts' : 'Inactive on this page'}
              value={(data ?? []).filter((advisor) => !advisor.isActive).length}
              tone="gold"
            />
          </Box>
          <Box sx={{ mt: 1.5, fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
            Add an advisor with their existing GUC email. Removing one keeps their history.
          </Box>
        </InkPanel>
      </Box>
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
