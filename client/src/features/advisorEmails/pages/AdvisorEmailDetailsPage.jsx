import { useParams } from 'react-router-dom';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

// REQ-13: plain-text rendering keeps received content safe without inserting raw HTML.
export default function AdvisorEmailDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => advisorEmailsApi.getById(id), [id]);
  return (
    <PageLayout
      title="Read email"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Inbox', to: '/inbox' },
        { label: 'Read email' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <DetailsCard
            title={data.subject}
            columns={1}
            items={[
              { label: 'From', value: 'Advisa' },
              { label: 'To', value: data.recipientEmail },
              { label: 'Received', value: formatDateTime(data.createdAt) },
            ]}
          />
          <Card sx={{ p: 3 }}>
            <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {data.text}
            </Typography>
          </Card>
        </Stack>
      )}
    </PageLayout>
  );
}
