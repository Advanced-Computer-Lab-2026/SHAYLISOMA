import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { InkPanel, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor, roleLabelOf } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { FadeIn } from '../../../motion';
import { displayFamily, gradient, monoFamily, palette } from '../../../theme/tokens';
import { formatDateTime, initials } from '../../../utils/format';
import { gucMailComposeUrl } from '../../../utils/gucMail';
import { profileApi } from '../api';

const inkRule = '1px solid var(--advisa-ink-card-rule, rgba(255,255,255,.1))';
const muted = 'var(--advisa-ink-card-muted, rgba(255,255,255,.7))';

// A label/value line in a light card
function Line({ label, children, mono = false }) {
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 2,
        py: 1.1,
        borderTop: rowRule,
      }}
    >
      <Typography sx={{ fontSize: 13, color: 'text.secondary', flexShrink: 0 }}>{label}</Typography>
      <Box
        sx={{
          fontWeight: 600,
          fontSize: 15,
          textAlign: 'right',
          minWidth: 0,
          overflowWrap: 'anywhere',
          ...(mono && { fontFamily: monoFamily, fontSize: 14 }),
        }}
      >
        {children ?? '—'}
      </Box>
    </Box>
  );
}

// A label/value line in the ink card; the lines share the card's height
function InkLine({ label, children }) {
  return (
    <Box
      sx={{
        flex: '1 0 auto',
        maxHeight: 120,
        minHeight: 44,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 2,
        borderTop: inkRule,
        fontSize: 15,
      }}
    >
      <Box component="span">{label}</Box>
      <Box component="b" sx={{ fontWeight: 600, textAlign: 'right', minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
}

const pill = (bg, color) => ({
  display: 'inline-block',
  px: 1.25,
  py: 0.375,
  borderRadius: 999,
  fontSize: 12.5,
  fontWeight: 600,
  bgcolor: bg,
  color,
});

const sectionTitle = { fontSize: 16, fontWeight: 600, mb: 0.75 };

// REQ-4, REQ-15: everyone sees their name, GUC email and role; students also see their student
// details, and Advising Students their assigned Advisor's name and GUC email.
// docs/approved-designs/Profile: who you are (black) on the left; account, academic details and
// your advisor on the right.
export default function ProfilePage() {
  const { data: profile, loading, error, reload } = useFetch(() => profileApi.getMine(), []);
  const { logout } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [leaving, setLeaving] = useState(false);

  const student = profile?.role === ROLES.STUDENT ? profile.studentProfile : null;
  const advising = student?.studentType === STUDENT_TYPES.ADVISING;
  const advisor = student?.assignedAdvisor;
  const roleLabel = roleLabelOf(profile);

  // REQ-3: the same log out as the rail's
  const handleLogout = async () => {
    setLeaving(true);
    await logout();
    toast.success('You have been logged out');
    navigate('/', { replace: true });
  };

  return (
    <PageLayout
      title="My profile"
      subtitle="Your university identity and account details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My profile' }]}
      actions={
        <Button variant="outlined" onClick={handleLogout} loading={leaving}>
          Log out
        </Button>
      }
    >
      {loading && <LoadingState variant="details" rows={6} />}
      {!loading && error && (
        <Panel>
          <ErrorState title="We couldn't load your profile" error={error} onRetry={reload} />
        </Panel>
      )}
      {!loading && !error && profile && (
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', md: '400px minmax(0, 1fr)' },
          }}
        >
          <FadeIn variant="drop" sx={{ display: 'flex' }}>
            <InkPanel
              aria-label="Your identity"
              sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: '22px 22px 18px' }}
            >
              <Box
                aria-hidden
                sx={{
                  width: 84,
                  height: 84,
                  borderRadius: '50%',
                  background: gradient.progress,
                  color: 'common.white',
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: displayFamily,
                  fontWeight: 700,
                  fontSize: 30,
                }}
              >
                {initials(profile.fullName)}
              </Box>
              <Typography
                component="h2"
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 30,
                  letterSpacing: '-0.04em',
                  lineHeight: 1.2,
                  mt: 1.75,
                  overflowWrap: 'anywhere',
                }}
              >
                {profile.fullName}
              </Typography>
              <Typography sx={{ fontSize: 13, color: muted }}>
                {student ? `${labelFor(student.studentType)} student · ` : `${roleLabel} · MET`}
                {student && (
                  <Box component="span" sx={{ fontFamily: monoFamily }}>
                    {student.studentId}
                  </Box>
                )}
              </Typography>
              {student && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1.5, mb: 2 }}>
                  {student.major && (
                    <Box component="span" sx={pill(palette.ember[500], palette.ink[900])}>
                      {student.major}
                    </Box>
                  )}
                  {student.currentSemester && (
                    <Box
                      component="span"
                      sx={pill(
                        'var(--advisa-ink-card-tint, rgba(255,255,255,.14))',
                        'var(--advisa-ink-card-fg, #FFFFFF)',
                      )}
                    >
                      Semester {student.currentSemester}
                    </Box>
                  )}
                  {student.academicStanding && (
                    <StatusChip status={student.academicStanding} size="small" />
                  )}
                </Box>
              )}
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', mt: student ? 0 : 2 }}>
                {student ? (
                  <>
                    <InkLine label="Schedule">
                      <StatusChip status={student.workflowStatus} size="small" />
                    </InkLine>
                    <InkLine label="Schedule updated">
                      {formatDateTime(student.workflowUpdatedAt)}
                    </InkLine>
                    {advising && (
                      <InkLine label="Advisor">{advisor?.fullName ?? 'Not assigned yet'}</InkLine>
                    )}
                    <InkLine label="Faculty">{student.faculty ?? '—'}</InkLine>
                  </>
                ) : (
                  <>
                    <InkLine label="Role">{roleLabel}</InkLine>
                    <InkLine label="GUC email">
                      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
                        {profile.email}
                      </Box>
                    </InkLine>
                  </>
                )}
              </Box>
              {student && (
                <Button
                  component={RouterLink}
                  to="/my-schedule"
                  variant="contained"
                  fullWidth
                  sx={{
                    mt: 1.5,
                    // The board's gold action on the black card
                    bgcolor: palette.ember[500],
                    color: palette.ink[900],
                    '&:hover': { bgcolor: palette.ember[300] },
                  }}
                >
                  {student.workflowStatus === 'READY_FOR_STUDENT_REVIEW'
                    ? 'Review my schedule'
                    : 'Open my schedule'}
                </Button>
              )}
            </InkPanel>
          </FadeIn>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <Panel aria-label="Account">
              <Typography component="h2" sx={sectionTitle}>
                Account
              </Typography>
              <Line label="GUC email" mono>
                {profile.email}
              </Line>
              <Line label="Role">{roleLabel}</Line>
              {student && (
                <Line label="Student ID" mono>
                  {student.studentId}
                </Line>
              )}
            </Panel>

            {student && (
              <Panel aria-label="Academic details">
                <Typography component="h2" sx={sectionTitle}>
                  Academic details
                </Typography>
                <Line label="Major">{labelFor(student.major)}</Line>
                <Line label="Student type">{labelFor(student.studentType)}</Line>
                <Line label="Current semester">{student.currentSemester}</Line>
                <Line label="Academic standing">
                  <StatusChip status={student.academicStanding} size="small" />
                </Line>
              </Panel>
            )}

            {/* Req 4: "assigned Advisor when applicable": only Advising Students have one */}
            {advising && (
              <Panel aria-label="Your advisor">
                <Typography component="h2" sx={sectionTitle}>
                  Your advisor
                </Typography>
                {advisor ? (
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 2,
                      py: 1.25,
                      borderTop: rowRule,
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 600 }}>{advisor.fullName}</Typography>
                      <Typography
                        sx={{
                          fontFamily: monoFamily,
                          fontSize: 13,
                          color: 'text.secondary',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {advisor.email}
                      </Typography>
                    </Box>
                    <Button
                      variant="contained"
                      size="small"
                      href={gucMailComposeUrl({ to: advisor.email })}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Email
                    </Button>
                  </Box>
                ) : (
                  <Line label="Advisor">Not assigned yet</Line>
                )}
              </Panel>
            )}
          </Box>
        </Box>
      )}
    </PageLayout>
  );
}
