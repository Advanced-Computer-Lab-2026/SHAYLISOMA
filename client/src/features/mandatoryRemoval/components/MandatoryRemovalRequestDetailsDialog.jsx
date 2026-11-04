import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { mandatoryRemovalApi } from '../api';

const unavailable = 'Unavailable';

export default function MandatoryRemovalRequestDetailsDialog({ requestId, onClose }) {
  const {
    data: request,
    loading,
    error,
    reload,
  } = useFetch(() => mandatoryRemovalApi.getById(requestId), [requestId]);
  const notFound = error?.status === 400 || error?.status === 404;
  const decided = request?.decidedAt || request?.decidedBy || request?.responseNote;

  return (
    <Dialog open={Boolean(requestId)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Mandatory-course removal request</DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <LoadingState variant="details" rows={5} />
        ) : notFound ? (
          <EmptyState
            icon={SearchOffRounded}
            title="Request not found"
            description="This request may have been removed. Close this dialog and refresh the request list."
          />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : request ? (
          <Stack spacing={2}>
            <DetailsCard
              title="Request"
              columns={2}
              items={[
                { label: 'Status', value: <StatusChip status={request.status} /> },
                {
                  label: 'Submitted',
                  value: request.submittedAt ? formatDateTime(request.submittedAt) : unavailable,
                },
                { label: 'Reason', value: request.reason || unavailable, fullWidth: true },
              ]}
            />
            <DetailsCard
              title="Student"
              columns={2}
              items={[
                { label: 'Name', value: request.student?.fullName || unavailable },
                {
                  label: 'Student ID',
                  value: request.student?.studentProfile?.studentId || unavailable,
                },
              ]}
            />
            <DetailsCard
              title="Course"
              columns={2}
              items={[
                { label: 'Course code', value: request.course?.code || unavailable },
                { label: 'Course name', value: request.course?.name || unavailable },
              ]}
            />
            <DetailsCard
              title="Submitting Advisor"
              columns={2}
              items={[
                { label: 'Name', value: request.advisor?.fullName || unavailable },
                { label: 'Email', value: request.advisor?.email || unavailable },
              ]}
            />
            {decided && (
              <DetailsCard
                title="Decision information"
                columns={2}
                items={[
                  ...(request.decidedBy
                    ? [
                        {
                          label: 'Decision recorded by',
                          value:
                            request.decidedBy.fullName || request.decidedBy.email || unavailable,
                        },
                      ]
                    : []),
                  ...(request.decidedAt
                    ? [{ label: 'Decision date/time', value: formatDateTime(request.decidedAt) }]
                    : []),
                  ...(request.responseNote
                    ? [{ label: 'Response note', value: request.responseNote, fullWidth: true }]
                    : []),
                ]}
              />
            )}
            <Typography variant="caption" color="text.secondary">
              Request ID: {request._id}
            </Typography>
          </Stack>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit" autoFocus>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
