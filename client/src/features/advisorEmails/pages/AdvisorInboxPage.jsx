import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

const columns = [
  {
    field: 'subject',
    headerName: 'Received emails · Newest first',
    wrap: true,
    render: (email) => (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '120px minmax(0, 1fr) auto' },
          gap: { xs: 1, md: 3 },
          alignItems: 'center',
          py: 1,
        }}
      >
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Advisa
        </Typography>
        <Typography variant="body1" sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>
          {email.subject}
        </Typography>
        <Typography
          component="time"
          dateTime={email.createdAt}
          variant="mono"
          sx={{ color: 'text.secondary' }}
        >
          {formatDateTime(email.createdAt)}
        </Typography>
      </Box>
    ),
  },
];

// REQ-13: standalone received emails, separate from REQ-5 Notifications.
export default function AdvisorInboxPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch(
    () => advisorEmailsApi.list(page),
    [page],
  );
  return (
    <PageLayout
      title="Email Inbox"
      subtitle="Received emails about your advising system membership."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Inbox' }]}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mb: 2 }}>
        <MailOutlineRounded sx={{ color: 'text.secondary' }} />
        <Typography component="h2" variant="h6">
          Inbox
        </Typography>
        {meta && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {meta.total} {meta.total === 1 ? 'email' : 'emails'}
          </Typography>
        )}
      </Stack>
      <DataTable
        rows={data}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={reload}
        onRowClick={(email) => navigate(`/inbox/${email._id}`)}
        total={meta?.total ?? 0}
        page={page}
        onPageChange={setPage}
        emptyIcon={MailOutlineRounded}
        emptyTitle="No emails yet"
        emptyDescription="Emails will arrive here when the Coordinator adds or removes you from the advising system."
      />
    </PageLayout>
  );
}
