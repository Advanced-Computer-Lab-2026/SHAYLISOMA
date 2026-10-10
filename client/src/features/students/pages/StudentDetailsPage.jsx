import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import AssignScheduleAction from '../../schedules/components/AssignScheduleAction';

// REQ-9, REQ-10, REQ-14
export default function StudentDetailsPage() {
  const { id } = useParams();
  const { data: student, loading, error, reload } = useFetch(() => studentsApi.getById(id), [id]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const advisorHistory = profile?.advisorHistory ?? [];

  return (
    <PageLayout
      title="Student details"
      actions={
        !loading &&
        !error && (
          <Stack direction="row" spacing={1}>
            <AccountStatusAction account={student} onUpdated={reload} />
            <AssignAdvisorAction student={student} onUpdated={reload} />
            <AssignScheduleAction student={student} onUpdated={reload} />
          </Stack>
        )
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Students', to: '/students' },
        { label: 'Student details' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error?.status === 404 ? (
        <EmptyState
          title="Student not found"
          description="This student record may have been removed or the link may be invalid."
          action={
            <Button variant="contained" component={RouterLink} to="/students">
              Return to Students
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Stack spacing={2}>
          <DetailsCard
            title="Student information"
            columns={2}
            items={[
              { label: 'Full name', value: student?.fullName },
              { label: 'GUC email', value: student?.email },
              { label: 'Student ID', value: profile?.studentId },
              { label: 'Student type', value: labelFor(profile?.studentType) },
              { label: 'Major', value: labelFor(profile?.major) },
              { label: 'Current semester', value: profile?.currentSemester },
              {
                label: 'Assigned Advisor',
                value: advisor
                  ? `${advisor.fullName}${advisor.email ? ` · ${advisor.email}` : ''}`
                  : '—',
              },
              {
                label: 'Academic standing',
                value: <StatusChip status={profile?.academicStanding} />,
              },
              {
                label: 'Account status',
                value: <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} />,
              },
            ]}
          />
          <DetailsCard
            title="Advisor History"
            columns={1}
            items={advisorHistory.map((entry, index) => ({
              label: `Assignment ${index + 1}`,
              value: (
                <Stack spacing={0.5}>
                  <Typography variant="body2">
                    Advisor: {entry.advisor?.fullName ?? 'Advisor unavailable'}
                  </Typography>
                  <Typography variant="mono">
                    Email: {entry.advisor?.email ?? '—'}
                  </Typography>
                  <Typography variant="body2">
                    From: {entry.from ? formatDateTime(entry.from) : 'Unknown'}
                  </Typography>
                  <Typography variant="body2">
                    To: {entry.to ? formatDateTime(entry.to) : 'Current'}
                  </Typography>
                </Stack>
              ),
            }))}
          >
            {advisorHistory.length === 0 && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                No assignment history recorded
              </Typography>
            )}
          </DetailsCard>
          <DetailsCard
            title="Scheduling workflow (read only)"
            columns={2}
            items={[
              { label: 'Workflow status', value: <StatusChip status={profile?.workflowStatus} /> },
              { label: 'Blocking step', value: labelFor(profile?.blockingStep) },
              { label: 'Last workflow update', value: formatDateTime(profile?.workflowUpdatedAt) },
            ]}
          />
        </Stack>
      )}
    </PageLayout>
  );
}
