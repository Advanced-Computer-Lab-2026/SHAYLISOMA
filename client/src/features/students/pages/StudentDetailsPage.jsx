import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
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
import AdvisingRecordLinks from '../components/AdvisingRecordLinks';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import AssignScheduleAction from '../../schedules/components/AssignScheduleAction';

// REQ-9, REQ-10
export default function StudentDetailsPage() {
  const { id } = useParams();
  const { data: student, loading, error, reload } = useFetch(() => studentsApi.getById(id), [id]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;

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
            <AdvisingRecordLinks student={student} />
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
            title="Scheduling workflow (read only)"
            columns={2}
            items={[
              { label: 'Workflow status', value: <StatusChip status={profile?.workflowStatus} /> },
              { label: 'Blocking step', value: labelFor(profile?.blockingStep) },
              { label: 'Last workflow update', value: formatDateTime(profile?.workflowUpdatedAt) },
            ]}
          />
          {profile?.advisorHistory?.length > 0 && (
            // REQ-14: reassignment keeps the history; newest assignment first
            <DetailsCard
              title="Advisor history"
              columns={1}
              items={[...profile.advisorHistory].reverse().map((entry) => ({
                label: entry.advisor?.fullName ?? 'Removed account',
                value: `${entry.from ? formatDateTime(entry.from) : 'Before records'} → ${
                  entry.to ? formatDateTime(entry.to) : 'now'
                }`,
              }))}
            />
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
