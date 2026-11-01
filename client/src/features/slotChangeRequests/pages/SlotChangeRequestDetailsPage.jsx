import { Card, CardContent, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { formatDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import SlotSummary from '../components/SlotSummary';

// REQ-41: response and replacement information is read-only in this slice.
export default function SlotChangeRequestDetailsPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(() => slotChangeRequestsApi.details(id), [id]);
  return (
    <PageLayout
      title="Slot-change request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Slot-change requests', to: '/slot-change-requests' },
        { label: 'Request details' },
      ]}
    >
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <StatusChip status={data.status} sx={{ alignSelf: 'flex-start' }} />
              <Typography variant="body2">
                Submitted {formatDateTime(data.createdAt)} (Cairo)
              </Typography>
              <Typography variant="body2">
                {labelFor(data.term?.season)} {data.term?.academicYear}
              </Typography>
              <Typography variant="h6" component="h2">
                Original assigned slot
              </Typography>
              <SlotSummary slot={data.originalSlot} />
              <Typography variant="h6" component="h2">
                Preference note
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {data.preferenceNote || 'No preference note provided.'}
              </Typography>
              <Typography variant="h6" component="h2">
                Advisor / Coordinator response
              </Typography>
              {data.respondedBy && (
                <Typography variant="body2">
                  {data.respondedBy.fullName} · {labelFor(data.respondedBy.role)}
                </Typography>
              )}
              <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                {data.responseNote || 'No response note available.'}
              </Typography>
              {data.status === REQUEST_STATUSES.APPROVED && (
                <>
                  <Typography variant="h6" component="h2">
                    Approved replacement slot
                  </Typography>
                  <SlotSummary slot={data.replacementSlot} />
                </>
              )}
            </Stack>
          </CardContent>
        </Card>
      )}
    </PageLayout>
  );
}
