import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { focusRing, glass } from '../../../theme/tokens';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { advisorEmailsApi } from '../api';

const inboxColumns = (total) => [
  {
    field: 'subject',
    headerName: (
      <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
          {total === undefined ? 'Emails' : `${total} ${total === 1 ? 'email' : 'emails'}`}
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Newest first
        </Typography>
      </Stack>
    ),
    wrap: true,
    render: (email) => (
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'minmax(0, 1fr) auto',
            md: '72px minmax(0, 1fr) auto',
          },
          columnGap: 1.5,
          rowGap: 0.5,
          alignItems: 'center',
          minWidth: 0,
          minHeight: { md: 36 },
        }}
      >
        <Typography variant="body1" sx={{ fontWeight: 700, gridColumn: 1, gridRow: 1 }}>
          Advisa
        </Typography>
        <Typography
          variant="body1"
          title={email.subject}
          sx={{
            fontWeight: 400,
            overflowWrap: 'anywhere',
            whiteSpace: { xs: 'normal', md: 'nowrap' },
            overflow: { md: 'hidden' },
            textOverflow: { md: 'ellipsis' },
            minWidth: 0,
            gridColumn: { xs: 1, sm: '1 / span 2', md: 2 },
            gridRow: { xs: 2, md: 1 },
          }}
        >
          <Box component="span" sx={{ fontWeight: 700 }}>
            Advising System
          </Box>
          {' — '}
          {/* REQ-13: shorten only the display text; preserve the received subject. */}
          {(email.subject.replace(/^Advisa:\s*/i, '') || email.subject).replace(/^you\b/, 'You')}
        </Typography>
        <Typography
          component="time"
          dateTime={email.createdAt}
          title={formatDateTime(email.createdAt)}
          aria-label={`Received ${formatDateTime(email.createdAt)}`}
          variant="mono"
          sx={{
            color: 'text.secondary',
            gridColumn: { xs: 1, sm: 2, md: 3 },
            gridRow: { xs: 3, sm: 1 },
            textAlign: { xs: 'left', sm: 'right' },
          }}
        >
          {formatShortDateTime(email.createdAt)}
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
      title="All Mail"
      subtitle="Received emails about your advising system membership."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Inbox' }]}
    >
      <Box
        sx={{
          '& .MuiCard-root': { background: glass.sheet.background },
          '& .MuiTable-root': { tableLayout: 'fixed' },
          '& .MuiTableCell-root': { px: { xs: 2, sm: 2.5 }, py: 1.5 },
          '& .MuiTableCell-head': { py: 1.5 },
          '& .MuiTableRow-root:focus-visible': {
            boxShadow: `inset ${focusRing}`,
            bgcolor: 'grey.50',
          },
          '& .MuiTableRow-hover:hover': { bgcolor: 'grey.50' },
        }}
      >
        <DataTable
          rows={data}
          columns={inboxColumns(meta?.total)}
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
      </Box>
    </PageLayout>
  );
}
