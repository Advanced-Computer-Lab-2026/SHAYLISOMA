import { Card, CardContent, Stack, Typography } from '@mui/material';
import { useLocation, useParams } from 'react-router-dom';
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
import SlotChangeComparison from '../components/SlotChangeComparison';

// REQ-41, REQ-46: share read-only presentation; staff data uses a separately authorized endpoint.
export default function SlotChangeRequestDetailsPage({ staff = false }) {
  const { id } = useParams();
  const { search } = useLocation();
  const listPath = staff ? `/advising-slot-change-requests${search}` : '/slot-change-requests';
  const { data, loading, error, reload } = useFetch(
    () => (staff ? slotChangeRequestsApi.staffDetails(id) : slotChangeRequestsApi.details(id)),
    [id, staff],
  );
  return (
    <PageLayout
      title="Slot-change request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Slot-change requests', to: listPath },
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
              {staff && (
                <Typography variant="body2">
                  {data.student.fullName} · {data.student.studentProfile.studentId}
                </Typography>
              )}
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
      {staff && data && !loading && !error && (
        <SlotChangeComparison requestId={id} status={data.status} onChanged={reload} />
      )}
    </PageLayout>
  );
}
