import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { UserAvatar } from '../../../components/layout/UserMenu';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { formatDateTime } from '../../../utils/format';
import { profileApi } from '../api';

const mono = (value) => (value ? <Typography variant="mono">{value}</Typography> : null);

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
        <>
          {advisor.fullName}
          <Typography
            variant="mono"
            component="span"
            sx={{ display: 'block', fontSize: 12, color: 'text.secondary' }}
          >
            {advisor.email}
          </Typography>
        </>
      ) : (
        'Not assigned yet'
      ),
    });
  }

  items.push({
    label: 'Schedule status',
    value: (
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <StatusChip status={student.workflowStatus} size="small" />
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Updated {formatDateTime(student.workflowUpdatedAt)}
        </Typography>
      </Stack>
    ),
  });

  return items;
}

// REQ-4, REQ-15: Advising Students see their assigned Advisor's name and GUC email.
export default function ProfilePage() {
  const { data: profile, loading, error, reload } = useFetch(() => profileApi.getMine(), []);

  const isStudent = profile?.role === ROLES.STUDENT && profile.studentProfile;
  // Students are shown as "Advising Student" / "Normal Student", like the rest of the app
  const roleLabel = isStudent
    ? labelFor(profile.studentProfile.studentType)
    : labelFor(profile?.role);

  return (
    <PageLayout
      title="My profile"
      subtitle="Your account details. Contact the administrator if anything here is wrong."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My profile' }]}
    >
      {loading && <LoadingState variant="details" rows={6} />}

      {!loading && error && (
        <Card>
          <ErrorState title="We couldn't load your profile" error={error} onRetry={reload} />
        </Card>
      )}

      {!loading && !error && profile && (
        <FadeIn>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={2.5} sx={{ alignItems: 'center' }}>
                  <UserAvatar name={profile.fullName} size={64} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h5">{profile.fullName}</Typography>
                    <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                      {isStudent ? `${profile.studentProfile.studentId} · ` : ''}
                      {profile.email}
                    </Typography>
                    <Typography variant="overline" component="p" sx={{ mt: 0.5 }}>
                      {roleLabel}
                    </Typography>
                  </Box>
                </Stack>
              </CardContent>
            </Card>

            <DetailsCard
              title="Account"
              items={[
                { label: 'Full name', value: profile.fullName },
                { label: 'GUC email', value: mono(profile.email) },
                { label: 'Role', value: labelFor(profile.role) },
              ]}
              columns={3}
            />

            {isStudent && (
              <DetailsCard
                title="Student details"
                items={studentItems(profile.studentProfile)}
                columns={2}
              />
            )}
          </Stack>
        </FadeIn>
      )}
    </PageLayout>
  );
}
