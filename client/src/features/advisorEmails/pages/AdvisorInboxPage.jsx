import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import Link from '@mui/material/Link';
import DataTable from '../../../components/common/DataTable';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

const columns = [
  { field: 'sender', headerName: 'From', render: () => 'Advisa' },
  {
    field: 'subject',
    headerName: 'Subject',
    render: (email) => (
      <Link component={RouterLink} to={`/inbox/${email._id}`}>
        {email.subject}
      </Link>
    ),
  },
  {
    field: 'createdAt',
    headerName: 'Received',
    render: (email) => formatDateTime(email.createdAt),
  },
];

// REQ-13: standalone received emails, separate from REQ-5 Notifications.
export default function AdvisorInboxPage() {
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
      <DataTable
        rows={data}
        columns={columns}
        loading={loading}
        error={error}
        onRetry={reload}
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
