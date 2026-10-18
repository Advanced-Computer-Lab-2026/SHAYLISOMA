import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { InkPanel, InkRow } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { displayFamily, glass, liquid } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import { studentsApi } from '../api';
import AdvisingRecordLinks from './AdvisingRecordLinks';

/**
 * REQ-9: the selected student's details in a glass sheet that slides in from the right.
 * Same data and actions as the full details page (/students/:id), without leaving the list.
 */
export default function StudentDrawer({ studentId, position, onClose, onUpdated }) {
  return (
    <Drawer
      anchor="right"
      open={Boolean(studentId)}
      onClose={onClose}
      transitionDuration={{ enter: 350, exit: 250 }}
      slotProps={{
        paper: {
          sx: {
            ...glass.sheet,
            top: 16,
            right: 16,
            bottom: 'auto',
            height: 'auto',
            maxHeight: 'calc(100% - 32px)',
            width: 400,
            maxWidth: 'calc(100vw - 32px)',
            borderRadius: '24px',
            p: 2.75,
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.25,
          },
        },
      }}
    >
      {studentId && (
        <DrawerBody
          key={studentId}
          studentId={studentId}
          position={position}
          onClose={onClose}
          onUpdated={onUpdated}
        />
      )}
    </Drawer>
  );
}

function DrawerBody({ studentId, position, onClose, onUpdated }) {
  const {
    data: student,
    loading,
    error,
    reload,
  } = useFetch(() => studentsApi.getById(studentId), [studentId]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;

  const updated = () => {
    reload();
    onUpdated?.();
  };

  return (
    <>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {loading ? (
            <>
              <Skeleton width="70%" height={30} />
              <Skeleton width="90%" />
            </>
          ) : (
            <FadeIn variant="word">
              <Typography
                component="h2"
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 24,
                  letterSpacing: '-0.03em',
                }}
              >
                {student?.fullName ?? 'Student'}
              </Typography>
              {student && (
                <Typography
                  variant="mono"
                  component="p"
                  sx={{ color: 'text.secondary', mt: 0.25, overflowWrap: 'anywhere' }}
                >
                  {profile?.studentId} · {student.email}
                </Typography>
              )}
            </FadeIn>
          )}
        </Box>
        <IconButton
          onClick={onClose}
          aria-label="Close"
          sx={{ width: 30, height: 30, bgcolor: 'rgba(118,118,128,.14)' }}
        >
          <CloseRounded sx={{ fontSize: 16 }} />
        </IconButton>
      </Box>

      {error?.status === 404 || error?.status === 400 ? (
        // A mistyped ?selected= link: nothing to retry
        <EmptyState
          title="Student not found"
          description="This student record may have been removed or the link may be invalid."
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <Box sx={{ display: 'grid', gap: 1 }}>
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <Skeleton key={row} height={36} />
          ))}
        </Box>
      ) : (
        <>
          {/* The focal card: where the student's scheduling stands */}
          <FadeIn delay={0.05}>
            <InkPanel sx={{ p: '18px 20px' }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  mb: 1.25,
                }}
              >
                <Typography sx={{ fontSize: 13, color: '#A6A6A6' }}>Scheduling workflow</Typography>
                <StatusChip status={profile?.workflowStatus} size="small" />
              </Box>
              <InkRow label="Blocking step" value={labelFor(profile?.blockingStep)} tone="gold" />
              <InkRow label="Updated" value={formatDateTime(profile?.workflowUpdatedAt)} />
            </InkPanel>
          </FadeIn>

          {/* Label / value rows on one glass tile */}
          <Box sx={{ ...liquid.tile, borderRadius: '16px', px: 2, py: 0.5 }}>
            {[
              ['Student type', labelFor(profile?.studentType)],
              ['Major', labelFor(profile?.major)],
              ['Current semester', profile?.currentSemester ?? '—'],
              [
                'Assigned Advisor',
                advisor ? (
                  // REQ-15: the advisor's email is shown as text so it can be read and copied
                  <Box key="adv" component="span" sx={{ display: 'block', minWidth: 0 }}>
                    {advisor.fullName}
                    {advisor.email && (
                      <Box
                        component="span"
                        sx={{
                          display: 'block',
                          fontSize: 13,
                          fontWeight: 400,
                          color: 'text.secondary',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {advisor.email}
                      </Box>
                    )}
                  </Box>
                ) : (
                  '—'
                ),
              ],
              [
                'Academic standing',
                <StatusChip key="s" status={profile?.academicStanding} size="small" />,
              ],
              [
                'Account status',
                <StatusChip
                  key="a"
                  status={student?.isActive ? 'ACTIVE' : 'INACTIVE'}
                  size="small"
                />,
              ],
            ].map(([label, value], index) => (
              <FadeIn
                key={label}
                delay={0.1 + index * 0.045}
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 2,
                  py: 1.25,
                  px: 0.25,
                  borderBottom: index < 5 ? '1px solid' : 0,
                  borderColor: 'divider',
                  fontSize: 14,
                }}
              >
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  {label}
                </Box>
                <Box component="span" sx={{ fontWeight: 500, textAlign: 'right' }}>
                  {value}
                </Box>
              </FadeIn>
            ))}
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            <AssignAdvisorAction student={student} onUpdated={updated} />
            <AccountStatusAction account={student} onUpdated={updated} />
            <AdvisingRecordLinks student={student} />
            <Button
              variant="outlined"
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
          pt: 1.5,
          borderTop: rowRule,
          justifyContent: 'space-between',
          fontSize: 12,
          color: 'text.secondary',
        }}
      >
        <span>↑ ↓ next student · Esc close</span>
        {position && <span>{position}</span>}
      </Box>
    </>
  );
}
