import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { Stagger, StaggerItem } from '../../../motion';
import { liquid, palette } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

// The sender's avatar: a small glossy ink bead (as in the inbox)
const senderBead = {
  width: 28,
  height: 28,
  flexShrink: 0,
  borderRadius: '50%',
  display: 'grid',
  placeItems: 'center',
  color: '#FFFFFF',
  fontSize: '0.75rem',
  fontWeight: 700,
  backgroundImage: `${liquid.gloss}, linear-gradient(180deg, ${palette.ink[700]}, ${palette.ink[900]} 55%, #000000)`,
  boxShadow: `${liquid.glossInset}, 0 4px 10px -4px rgba(0,0,0,.4)`,
};

// REQ-13: plain-text rendering keeps received content safe without inserting raw HTML.
// The subject heads a DetailsCard (from / to / received as glass tiles); the body reads below it.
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
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : (
        <Stagger stagger={0.08} sx={{ display: 'grid', gap: 2 }}>
          <StaggerItem index={0} variant="drop">
            <DetailsCard
              title={
                <Box component="span" sx={{ overflowWrap: 'anywhere' }}>
                  {data.subject}
                </Box>
              }
              columns={3}
              items={[
                {
                  label: 'From',
                  value: (
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                      <Box aria-hidden sx={senderBead}>
                        A
                      </Box>
                      <span>Advisa</span>
                    </Stack>
                  ),
                },
                {
                  label: 'To',
                  value: <Typography variant="mono">{data.recipientEmail}</Typography>,
                },
                {
                  label: 'Received',
                  value: (
                    <Typography component="time" dateTime={data.createdAt} variant="mono">
                      {formatDateTime(data.createdAt)}
                    </Typography>
                  ),
                },
              ]}
            />
          </StaggerItem>
          <StaggerItem index={1} variant="drop">
            <Card component="article" sx={{ p: { xs: 2.5, sm: 4 } }}>
              <Box sx={{ width: '100%', maxWidth: 720 }}>
                <Typography component="h3" variant="h5" sx={{ mb: 2.5 }}>
                  Advisa
                </Typography>
                <Stack spacing={2}>
                  {data.text.split(/\r?\n[\t ]*\r?\n/).map((paragraph, index) => (
                    <Typography
                      key={index}
                      component="p"
                      sx={{
                        fontSize: '1rem',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                        lineHeight: 1.8,
                      }}
                    >
                      {paragraph}
                    </Typography>
                  ))}
                </Stack>
              </Box>
            </Card>
          </StaggerItem>
        </Stagger>
      )}
    </PageLayout>
  );
}
