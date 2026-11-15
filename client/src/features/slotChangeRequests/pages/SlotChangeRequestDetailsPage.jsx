import { Box, Typography } from '@mui/material';
import { useLocation, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, InkRow, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { useFetch } from '../../../hooks/useFetch';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import ClassChip from '../../registration/components/ClassChip';
import { slotChangeRequestsApi } from '../api';
import SlotChangeComparison from '../components/SlotChangeComparison';

// A slot as a small block: its colour chip and course, then every meeting (REQ-40/41: a group
// can meet more than once)
function SlotBlock({ title, slot, color }) {
  return (
    <Panel sx={{ flex: 1, minWidth: 0 }}>
      <PanelTitle color={color}>{title}</PanelTitle>
      {!slot ? (
        <Typography variant="body2">Slot information is unavailable.</Typography>
      ) : (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <ClassChip type={slot.type} group={slot.groupNumber} long />
            <Typography sx={{ fontWeight: 600, minWidth: 0 }} noWrap>
              {slot.course?.name}
            </Typography>
          </Box>
          <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}>
            {slot.course?.code ?? 'Course unavailable'} · {labelFor(slot.type)} · Group{' '}
            {slot.groupNumber}
          </Typography>
          {(slot.meetings ?? []).map((meeting, index) => (
            <Box
              key={index}
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 1,
                py: 0.75,
                mt: index ? 0 : 1,
                borderTop: rowRule,
                fontSize: 14,
              }}
            >
              <b>{labelFor(meeting.day)}</b>
              <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
                {meeting.startTime}–{meeting.endTime}
                {meeting.room ? ` · ${meeting.room}` : ''}
              </Box>
            </Box>
          ))}
        </>
      )}
    </Panel>
  );
}

function NoteBlock({ title, color, by, children }) {
  return (
    <Panel sx={{ flex: 1, minWidth: 0 }}>
      <PanelTitle color={color}>{title}</PanelTitle>
      {by && <Typography sx={{ fontSize: 13, color: 'text.secondary', mb: 0.5 }}>{by}</Typography>}
      <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{children}</Typography>
    </Panel>
  );
}

// REQ-41, REQ-46: share read-only presentation; staff data uses a separately authorized endpoint.
export default function SlotChangeRequestDetailsPage({ staff = false }) {
  const { id } = useParams();
  const { search } = useLocation();
  const listPath = staff ? `/advising-slot-change-requests${search}` : '/slot-change-requests';
  const { data, loading, error, reload } = useFetch(
    () => (staff ? slotChangeRequestsApi.staffDetails(id) : slotChangeRequestsApi.details(id)),
    [id, staff],
  );
  const approved = data?.status === REQUEST_STATUSES.APPROVED;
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
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
            alignItems: 'start',
          }}
        >
          <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
            <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>
              <SlotBlock title="Original assigned slot" slot={data.originalSlot} color="ink" />
              {approved && (
                <SlotBlock
                  title="Approved replacement slot"
                  slot={data.replacementSlot}
                  color="green"
                />
              )}
            </Box>
            <Box sx={{ display: 'flex', gap: 2, flexDirection: { xs: 'column', md: 'row' } }}>
              <NoteBlock title="Preference note" color="gold">
                {data.preferenceNote || 'No preference note provided.'}
              </NoteBlock>
              <NoteBlock
                title="Advisor / Coordinator response"
                color="red"
                by={
                  data.respondedBy &&
                  `${data.respondedBy.fullName} · ${labelFor(data.respondedBy.role)}`
                }
              >
                {data.responseNote || 'No response note available.'}
              </NoteBlock>
            </Box>
          </Box>
          <InkPanel>
            <Typography sx={{ fontSize: 12.5, color: 'rgba(255,255,255,.7)' }}>
              {data.originalSlot?.course?.code ?? 'Request'}
            </Typography>
            <Typography
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 22,
                letterSpacing: '-0.03em',
                mb: 1,
              }}
            >
              {data.originalSlot?.course?.name ?? 'Slot-change request'}
            </Typography>
            <StatusChip status={data.status} sx={{ mb: 1.25 }} />
            {staff && (
              <InkRow
                label="Student"
                value={`${data.student.fullName} · ${data.student.studentProfile.studentId}`}
              />
            )}
            <InkRow label="Submitted" value={`${formatDateTime(data.createdAt)} (Cairo)`} />
            <InkRow
              label="Term"
              value={`${labelFor(data.term?.season)} ${data.term?.academicYear ?? ''}`}
            />
          </InkPanel>
        </Box>
      )}
      {staff && data && !loading && !error && (
        <SlotChangeComparison requestId={id} status={data.status} onChanged={reload} />
      )}
    </PageLayout>
  );
}
