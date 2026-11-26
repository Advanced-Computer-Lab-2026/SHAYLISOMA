import { useParams } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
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
        <Card component="article" sx={{ p: { xs: 2.5, sm: 3.5 } }}>
          <Stack spacing={2.5}>
            <Typography component="h2" variant="h5" sx={{ overflowWrap: 'anywhere' }}>
              {data.subject}
            </Typography>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={2}
              sx={{ justifyContent: 'space-between', alignItems: { md: 'center' } }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                <Avatar
                  aria-hidden="true"
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: 'grey.100',
                    color: 'text.primary',
                    fontWeight: 600,
                    typography: 'h6',
                  }}
                >
                  A
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body1" sx={{ fontWeight: 600 }}>
                    Advisa
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                  >
                    to{' '}
                    <Typography component="span" variant="mono">
                      {data.recipientEmail}
                    </Typography>
                  </Typography>
                </Box>
              </Stack>
              <Box sx={{ flexShrink: 0, textAlign: { xs: 'left', md: 'right' } }}>
                <Typography variant="overline" sx={{ display: 'block', color: 'text.secondary' }}>
                  Received
                </Typography>
                <Typography
                  component="time"
                  dateTime={data.createdAt}
                  variant="mono"
                  sx={{ color: 'text.secondary' }}
                >
                  {formatDateTime(data.createdAt)}
                </Typography>
              </Box>
            </Stack>
            <Divider />
            <Box sx={{ width: '100%', maxWidth: 700, mx: 'auto', py: 1 }}>
              <Typography component="h3" variant="h5" sx={{ mb: 3 }}>
                Advisa
              </Typography>
              <Stack spacing={2}>
                {data.text.split(/\r?\n[\t ]*\r?\n/).map((paragraph, index) => (
                  <Typography
                    key={index}
                    component="p"
                    variant="body1"
                    sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.8 }}
                  >
                    {paragraph}
                  </Typography>
                ))}
              </Stack>
            </Box>
          </Stack>
        </Card>
      )}
    </PageLayout>
  );
}
