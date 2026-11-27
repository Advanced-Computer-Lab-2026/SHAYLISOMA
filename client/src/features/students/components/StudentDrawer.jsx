import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import EditCalendarRounded from '@mui/icons-material/EditCalendarRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { InkPanel, InkRow } from '../../../components/layout/surfaces';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { advisingScheduleLabel } from '../advisingScheduleLabel';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { displayFamily, progressColor, monoFamily, palette } from '../../../theme/tokens';
import { formatDateTime, initials } from '../../../utils/format';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import { studentsApi } from '../api';

const muted = 'var(--advisa-ink-card-muted, rgba(255,255,255,.6))';

// Buttons on the ink card: a light glass tint with white text (the theme's are for light cards)
const inkButtons = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 1,
  '& .MuiButton-root': {
    width: '100%',
    bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.16))',
    color: 'var(--advisa-ink-card-fg, #FFFFFF)',
    border: 0,
    '&:hover': { bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.24))', border: 0 },
    '&.Mui-disabled': { color: muted },
  },
  '& .MuiButton-root.MuiButton-colorError': { color: '#FF6B72' },
};

/**
 * REQ-9: the selected student as the page's black focal card, beside the list
 * (docs/approved-designs/Students). `inline` puts it in the page's right column (desktop);
 * otherwise it slides in from the right as a drawer (tablets and phones).
 * Same data and actions as the full details page (/students/:id), without leaving the list.
 */
export default function StudentDrawer({ studentId, position, onClose, onUpdated, inline = false }) {
  const body = studentId && (
    <DrawerBody
      key={studentId}
      studentId={studentId}
      position={position}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
  if (inline) {
    return studentId ? (
      <InkPanel
        aria-label="Selected student"
        sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minHeight: 0, overflowY: 'auto' }}
      >
        {body}
      </InkPanel>
    ) : null;
  }
  return (
    <Drawer
      anchor="right"
      open={Boolean(studentId)}
      onClose={onClose}
      transitionDuration={{ enter: 350, exit: 250 }}
      slotProps={{
        paper: {
          sx: {
            top: 16,
            right: 16,
            bottom: 'auto',
            height: 'auto',
            maxHeight: 'calc(100% - 32px)',
            width: 400,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: '24px',
            bgcolor: 'var(--advisa-ink-card-bg, ' + palette.ink[900] + ')',
            color: 'var(--advisa-ink-card-fg, #FFFFFF)',
            p: '20px 22px',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
          },
        },
      }}
    >
      {body}
    </Drawer>
  );
}

function DrawerBody({ studentId, position, onClose, onUpdated }) {
  const { user } = useAuth();
  const {
    data: student,
    loading,
    error,
    reload,
  } = useFetch(() => studentsApi.getById(studentId), [studentId]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const advising = profile?.studentType === STUDENT_TYPES.ADVISING;

  const updated = () => {
    reload();
    onUpdated?.();
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          aria-hidden
          sx={{
            width: 52,
            height: 52,
            flexShrink: 0,
            borderRadius: '50%',
            background: `var(--advisa-progress-fill, ${progressColor})`,
            color: 'common.white',
            display: 'grid',
            placeItems: 'center',
            fontFamily: displayFamily,
            fontWeight: 700,
            fontSize: 18,
          }}
        >
          {student ? initials(student.fullName) : ''}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {loading ? (
            <>
              <Skeleton width="70%" height={28} sx={{ bgcolor: 'rgba(255,255,255,.12)' }} />
              <Skeleton width="50%" sx={{ bgcolor: 'rgba(255,255,255,.12)' }} />
            </>
          ) : (
            <FadeIn variant="word">
              <Typography
                component="h2"
                noWrap
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 21,
                  letterSpacing: '-0.03em',
                }}
              >
                {student?.fullName ?? 'Student'}
              </Typography>
              <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: muted }} noWrap>
                {profile?.studentId ?? '—'}
                {position && ` · ${position}`}
              </Typography>
            </FadeIn>
          )}
        </Box>
        <Button
          size="small"
          onClick={onClose}
          sx={{
            bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.16))',
            color: 'var(--advisa-ink-card-fg, #FFFFFF)',
            '&:hover': { bgcolor: 'var(--advisa-ink-card-tint, rgba(255,255,255,.24))' },
          }}
        >
          Close
        </Button>
      </Box>

      {error?.status === 404 || error?.status === 400 ? (
        // A mistyped ?selected= link: nothing to retry
        <EmptyState
          title="Student not found"
          description="This student record may have been removed or the link may be invalid."
          sx={{ py: 2, '& p': { color: 'var(--advisa-ink-card-fg, #FFFFFF)' } }}
        />
      ) : error ? (
        <Box
          sx={{
            bgcolor: 'var(--advisa-ink-card-fg, #FFFFFF)',
            color: 'text.primary',
            borderRadius: '16px',
          }}
        >
          <ErrorState error={error} onRetry={reload} />
        </Box>
      ) : loading ? (
        <Box sx={{ display: 'grid', gap: 1 }}>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} height={36} sx={{ bgcolor: 'rgba(255,255,255,.12)' }} />
          ))}
        </Box>
      ) : (
        <>
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            <Box
              component="span"
              sx={{
                px: 1.25,
                height: 24,
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                bgcolor: 'rgba(255,255,255,.14)',
              }}
            >
              {labelFor(profile?.studentType)}
            </Box>
            <StatusChip status={profile?.academicStanding} size="small" />
            <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
          </Box>

          {/* Label / value rows; they share the card's height when it is stretched */}
          <Box
            sx={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              '& > div': { flex: '1 1 auto', alignItems: 'center' },
            }}
          >
            <InkRow
              label="Major · semester"
              value={`${labelFor(profile?.major)} · ${profile?.currentSemester ?? '—'}`}
            />
            <InkRow
              label="Advisor"
              value={
                advisor ? (
                  // REQ-15: the advisor's email is shown as text so it can be read and copied
                  <Box component="span" sx={{ display: 'block' }}>
                    {advisor.fullName}
                    {advisor.email && (
                      <Box
                        component="span"
                        sx={{
                          display: 'block',
                          fontFamily: monoFamily,
                          fontSize: 12,
                          fontWeight: 400,
                          color: muted,
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {advisor.email}
                      </Box>
                    )}
                  </Box>
                ) : advising ? (
                  'Not assigned yet'
                ) : (
                  '—'
                )
              }
              tone={advising && !advisor ? 'gold' : undefined}
            />
            <InkRow
              label="Workflow"
              value={<StatusChip status={profile?.workflowStatus} size="small" />}
            />
            <InkRow label="Waiting on" value={labelFor(profile?.blockingStep)} tone="gold" />
            <InkRow label="Updated" value={formatDateTime(profile?.workflowUpdatedAt)} />
            <InkRow
              label="GUC email"
              value={
                <Box
                  component="span"
                  sx={{ fontFamily: monoFamily, fontWeight: 500, fontSize: 12.5 }}
                >
                  {student?.email}
                </Box>
              }
            />
          </Box>

          <Box sx={inkButtons}>
            {/* REQ-54–56, 58, 61: staff open an advising student's draft and history from here */}
            {advising && user?.role === ROLES.COORDINATOR && (
              <Button
                component={RouterLink}
                to={`/advising-schedules/${studentId}`}
                startIcon={<EditCalendarRounded sx={{ fontSize: 16 }} />}
                sx={{
                  gridColumn: 'span 2',
                  '&&.MuiButton-root': {
                    bgcolor: palette.ember[500],
                    color: palette.ink[900],
                    '&:hover': { bgcolor: palette.ember[300] },
                  },
                }}
              >
                {advisingScheduleLabel(profile?.workflowStatus)}
              </Button>
            )}
            {advising && (
              <Button
                component={RouterLink}
                to={`/student-transcript/${studentId}`}
                startIcon={<DescriptionRounded sx={{ fontSize: 16 }} />}
              >
                View transcript
              </Button>
            )}
            <AssignAdvisorAction student={student} onUpdated={updated} />
            <AccountStatusAction account={student} onUpdated={updated} />
            <Button
              component={RouterLink}
              to={`/students/${studentId}`}
              startIcon={<OpenInFullRounded sx={{ fontSize: 16 }} />}
            >
              Full page
            </Button>
          </Box>
        </>
      )}

      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 12,
          color: muted,
          pt: 1,
          borderTop: '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.1))',
        }}
      >
        <span>↑ ↓ next student · Esc close</span>
        {position && <span>{position}</span>}
      </Box>
    </>
  );
}
