import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import { alpha } from '@mui/material/styles';
import { useSearchParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { UserAvatar } from '../../../components/layout/UserMenu';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor, roleLabelOf } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { displayFamily, palette } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { profileApi } from '../api';

const mono = (value) => (value ? <Typography variant="mono">{value}</Typography> : '—');

function studentItems(student) {
  const items = [
    { label: 'Student ID', value: mono(student.studentId) },
    { label: 'Student type', value: labelFor(student.studentType) },
    { label: 'Major', value: labelFor(student.major) },
    { label: 'Faculty', value: student.faculty },
    { label: 'Current semester', value: student.currentSemester },
    {
      label: 'Academic standing',
      value: <StatusChip status={student.academicStanding} size="small" />,
    },
  ];

  // Req 4: "assigned Advisor when applicable" — only Advising Students have one
  if (student.studentType === STUDENT_TYPES.ADVISING) {
    const advisor = student.assignedAdvisor;
    items.push({
      label: 'Assigned Advisor',
      value: advisor ? (
        <Box component="span" sx={{ display: 'block' }}>
          {advisor.fullName}
          <Typography
            variant="mono"
            component="span"
            sx={{
              display: 'block',
              fontSize: 13,
              color: 'text.secondary',
              fontWeight: 400,
              mt: 0.25,
            }}
          >
            {advisor.email}
          </Typography>
        </Box>
      ) : (
        'Not assigned yet'
      ),
    });
  }

  items.push({
    label: 'Schedule status',
    value: (
      <Box component="span" sx={{ display: 'block' }}>
        <StatusChip status={student.workflowStatus} size="small" />
        <Typography
          component="span"
          sx={{
            display: 'block',
            fontSize: 13,
            color: 'text.secondary',
            fontWeight: 400,
            mt: 0.75,
          }}
        >
          Updated {formatDateTime(student.workflowUpdatedAt)}
        </Typography>
      </Box>
    ),
  });

  return items;
}

// REQ-4, REQ-15: everyone sees their name, GUC email and role; students also see their student
// details, and Advising Students their assigned Advisor's name and GUC email.
export default function ProfilePage() {
  const { data: profile, loading, error, reload } = useFetch(() => profileApi.getMine(), []);

  const student = profile?.role === ROLES.STUDENT ? profile.studentProfile : null;
  const roleLabel = roleLabelOf(profile);
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'scheduling' ? 'scheduling' : 'academic';
  const items = student ? studentItems(student) : [];
  function changeTab(_event, value) {
    const next = new URLSearchParams(searchParams);
    next.set('tab', value);
    setSearchParams(next);
  }
  return (
    <PageLayout
      title="My profile"
      subtitle="Your university identity and account details."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My profile' }]}
    >
      {loading && <LoadingState variant="details" rows={6} />}
      {!loading && error && (
        <Card>
          <ErrorState title="We couldn't load your profile" error={error} onRetry={reload} />
        </Card>
      )}
      {!loading && !error && profile && (
        <Box sx={{ display: 'grid', gap: 2 }}>
          <FadeIn variant="drop">
            <Card
              component="section"
              aria-label="Your identity"
              sx={{
                p: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                bgcolor: alpha(palette.ink[900], 0.92),
                color: palette.paper,
                borderColor: alpha(palette.paper, 0.12),
              }}
            >
              <Box sx={{ flexShrink: 0, display: { xs: 'none', sm: 'block' } }}>
                <UserAvatar name={profile.fullName} size={64} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography
                  sx={{ color: palette.ember[300], fontSize: 13, fontWeight: 600, mb: 1 }}
                >
                  {roleLabel}
                  {!student && ' · MET'}
                </Typography>
                <Typography
                  component="h2"
                  sx={{
                    fontFamily: displayFamily,
                    fontSize: { xs: 24, sm: 28 },
                    lineHeight: 1.25,
                    fontWeight: 600,
                    overflowWrap: 'anywhere',
                  }}
                >
                  {profile.fullName}
                </Typography>
                <Typography
                  variant="mono"
                  component="p"
                  sx={{ fontSize: 13, color: palette.ink[200], mt: 1, overflowWrap: 'anywhere' }}
                >
                  {profile.email}
                </Typography>
              </Box>
            </Card>
          </FadeIn>
          {student && (
            <Box>
              <Tabs value={tab} onChange={changeTab} aria-label="Profile details" sx={{ mb: 2 }}>
                <Tab
                  value="academic"
                  label="Academic details"
                  id="profile-academic-tab"
                  aria-controls="profile-details-panel"
                />
                <Tab
                  value="scheduling"
                  label="Scheduling"
                  id="profile-scheduling-tab"
                  aria-controls="profile-details-panel"
                />
              </Tabs>
              <Box
                role="tabpanel"
                id="profile-details-panel"
                aria-labelledby={`profile-${tab}-tab`}
              >
                <DetailsCard
                  columns={3}
                  items={tab === 'academic' ? items.slice(0, 6) : items.slice(6)}
                />
              </Box>
            </Box>
          )}
        </Box>
      )}
    </PageLayout>
  );
}
