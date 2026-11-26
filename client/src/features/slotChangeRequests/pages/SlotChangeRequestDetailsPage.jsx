import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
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
import StaffSlotChangeReview from '../components/StaffSlotChangeReview';
import WithdrawRequestButton from '../components/WithdrawRequestButton';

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
            <Typography sx={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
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
                flexWrap: 'wrap',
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
function StudentRequestDetails({ id }) {
  const { data, loading, error, reload } = useFetch(() => slotChangeRequestsApi.details(id), [id]);
  const approved = data?.status === REQUEST_STATUSES.APPROVED;
  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '340px minmax(0, 1fr)' },
        alignItems: 'start',
      }}
    >
      <InkPanel>
        <Typography sx={{ fontFamily: monoFamily, color: 'primary.contrastText' }}>
          {data.originalSlot?.course?.code ?? 'Request'}
        </Typography>
        <Typography
          component="h2"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: 22,
            overflowWrap: 'anywhere',
          }}
        >
          {data.originalSlot?.course?.name ?? 'Slot-change request'}
        </Typography>
        <StatusChip status={data.status} sx={{ my: 1 }} />
        <InkRow label="Submitted" value={`${formatDateTime(data.createdAt)} (Cairo)`} />
        <InkRow
          label="Term"
          value={`${labelFor(data.term?.season)} ${data.term?.academicYear ?? ''}`}
        />
        <WithdrawRequestButton request={data} onChanged={reload} color="inherit" />
      </InkPanel>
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
          <NoteBlock title="Preference note" color="ink">
            {data.preferenceNote || 'No preference note provided.'}
          </NoteBlock>
          <NoteBlock
            title="Advisor / Coordinator response"
            color="ink"
            by={
              data.respondedBy &&
              `${data.respondedBy.fullName} · ${labelFor(data.respondedBy.role)}`
            }
          >
            {data.responseNote || 'No response note available.'}
          </NoteBlock>
        </Box>
      </Box>
    </Box>
  );
}

// REQ-41, REQ-46: direct links fall back to the role's queue. An in-app arrival
// can return to its actual origin, including Home or Notifications.
export default function SlotChangeRequestDetailsPage({ staff = false }) {
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const hasInAppOrigin = useNavigationType() === 'PUSH';
  const listPath = `${staff ? '/advising-slot-change-requests' : '/slot-change-requests'}${search}`;

  return (
    <PageLayout
      title="Slot-change request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Slot-change requests', to: listPath },
        { label: 'Request details' },
      ]}
      backTo={hasInAppOrigin ? false : listPath}
      actions={
        hasInAppOrigin && (
          <Button variant="outlined" startIcon={<ArrowBackRounded />} onClick={() => navigate(-1)}>
            Back
          </Button>
        )
      }
    >
      {staff ? (
        <StaffSlotChangeReview key={id} requestId={id} />
      ) : (
        <StudentRequestDetails key={id} id={id} />
      )}
    </PageLayout>
  );
}
