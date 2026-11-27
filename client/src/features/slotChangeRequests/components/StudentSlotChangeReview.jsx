import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useId } from 'react';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { slotChangeRequestsApi } from '../api';
import SlotChangePreferenceNote from './SlotChangePreferenceNote';
import SlotChangeReviewHeader from './SlotChangeReviewHeader';
import SlotChangeSlotBox from './SlotChangeSlotBox';
import WithdrawRequestButton from './WithdrawRequestButton';

function RequestNote({ title, children }) {
  return (
    <Box component="section" sx={{ borderTop: rowRule, pt: 1.5 }}>
      <Typography component="h3" variant="h6">
        {title}
      </Typography>
      {children}
    </Box>
  );
}

// REQ-41, REQ-42
export default function StudentSlotChangeReview({ requestId, detailsPath, onChanged }) {
  const headingId = useId();
  const { data, loading, error, reload } = useFetch(
    () => slotChangeRequestsApi.details(requestId),
    [requestId],
  );

  if (loading && !data) return <LoadingState variant="details" rows={5} />;
  if (error) {
    return (
      <Panel>
        <ErrorState error={error} onRetry={reload} />
      </Panel>
    );
  }

  const course = data.originalSlot?.course;
  const pending = data.status === REQUEST_STATUSES.PENDING;
  const approved = data.status === REQUEST_STATUSES.APPROVED;
  const noteSx = { mt: 0.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };

  function changed() {
    reload();
    onChanged?.();
  }

  return (
    <Box sx={{ minWidth: 0, containerType: 'inline-size' }}>
      <Panel flush aria-labelledby={headingId}>
        <SlotChangeReviewHeader
          headingId={headingId}
          title={course?.name ?? course?.code ?? 'Slot-change request'}
          badge={course?.code?.slice(0, 2)}
          course={course}
          request={data}
          detailsPath={detailsPath}
        />
        <Box sx={{ p: { xs: 2, md: 2.5 }, display: 'grid', gap: 2 }}>
          <Box component="section" aria-label="Requested change">
            <Typography component="h3" variant="h6" sx={{ mb: 1 }}>
              Requested change
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr)',
                gap: 1,
                '@container (min-width: 500px)': {
                  gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
                },
              }}
            >
              <SlotChangeSlotBox label="Original assigned slot" slot={data.originalSlot} />
              <ArrowForwardRounded
                aria-hidden
                sx={{
                  alignSelf: 'center',
                  justifySelf: 'center',
                  color: 'text.secondary',
                  transform: 'rotate(90deg)',
                  '@container (min-width: 500px)': { transform: 'none' },
                }}
              />
              <SlotChangeSlotBox
                label={approved ? 'Approved replacement slot' : 'Replacement slot'}
                slot={approved ? data.replacementSlot : null}
                empty={
                  approved
                    ? undefined
                    : pending
                      ? 'Awaiting review.'
                      : 'No replacement was applied.'
                }
                replacement
              />
            </Box>
          </Box>
          <SlotChangePreferenceNote title="Your preference note" note={data.preferenceNote} />
          <RequestNote title="Advisor / Coordinator response">
            {data.respondedBy && (
              <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
                {data.respondedBy.fullName} · {labelFor(data.respondedBy.role)}
              </Typography>
            )}
            <Typography variant="body2" sx={noteSx}>
              {data.responseNote || 'No response note available.'}
            </Typography>
          </RequestNote>
          {pending && (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 1.5, borderTop: rowRule }}>
              <WithdrawRequestButton request={data} onChanged={changed} />
            </Box>
          )}
        </Box>
      </Panel>
    </Box>
  );
}
