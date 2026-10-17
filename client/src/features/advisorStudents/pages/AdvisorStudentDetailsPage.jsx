import PersonOffRounded from '@mui/icons-material/PersonOffRounded';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Stagger, StaggerItem } from '../../../motion';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { advisorStudentsApi } from '../api';
import { getStudentSchedulingPreferences } from '../../preferences/api.js';
import { preferenceLabel } from '../../preferences/preferenceLabels.js';

// REQ-53: the advising details of a student opened from the list. Read only.
// Each section is a DetailsCard (glass tiles); the cards land one after another like drops.
export default function AdvisorStudentDetailsPage() {
  const { id } = useParams();
  const { state } = useLocation();
  // The list passes its search/filters along, so "Back" returns to the same results.
  const listPath = `/advising-students${state?.backSearch ?? ''}`;

  const {
    data: student,
    loading,
    error,
    reload,
  } = useFetch(() => advisorStudentsApi.getById(id), [id]);
  const {
    data: preferenceResult,
    loading: preferencesLoading,
    error: preferencesError,
  } = useFetch(() => getStudentSchedulingPreferences(id), [id]);
  const schedulingPreference = preferenceResult?.preference;
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const notFound = error?.status === 404 || error?.status === 400;

  return (
    <PageLayout
      title="Student details"
      subtitle="Advising information for this student."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Advising students', to: listPath },
        { label: 'Student details' },
      ]}
      actions={
        // wraps on phones instead of making the page scroll sideways; none for an unknown student
        student && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="contained" component={RouterLink} to={`/advising-schedules/${id}`}>
              Create / Edit Advising Schedule
            </Button>

            <Button variant="outlined" component={RouterLink} to={`/student-transcript/${id}`}>
              View Transcript
            </Button>

            <Button variant="outlined" component={RouterLink} to={listPath}>
              Back to list
            </Button>
          </Stack>
        )
      }
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : notFound ? (
        <Card>
          <EmptyState
            icon={PersonOffRounded}
            title="Student not found"
            description="This advising student may no longer exist or the link may be invalid."
            action={
              <Button variant="contained" component={RouterLink} to={listPath}>
                Return to Advising students
              </Button>
            }
          />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : (
        <Stagger stagger={0.08} sx={{ display: 'grid', gap: 2 }}>
          <StaggerItem index={0} variant="drop">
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
                  label: 'Academic standing',
                  value: <StatusChip status={profile?.academicStanding} />,
                },
                { label: 'Advising reason', value: labelFor(profile?.advisingReason) },
                {
                  label: 'Assigned Advisor',
                  value: advisor
                    ? `${advisor.fullName}${advisor.email ? ` · ${advisor.email}` : ''}`
                    : 'Unassigned',
                },
                {
                  label: 'Account status',
                  value: <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} />,
                },
              ]}
            />
          </StaggerItem>
          <StaggerItem index={1} variant="drop">
            <DetailsCard
              title="Advising workflow"
              columns={2}
              items={[
                {
                  label: 'Workflow status',
                  value: <StatusChip status={profile?.workflowStatus} />,
                },
                { label: 'Blocking step', value: profile?.blockingStep ?? '—' },
                { label: 'Last update', value: formatDateTime(profile?.workflowUpdatedAt) },
              ]}
            />
          </StaggerItem>
          <StaggerItem index={2} variant="drop">
            <DetailsCard
              title="Scheduling preferences"
              columns={2}
              items={[
                {
                  label: 'Last updated',
                  value: preferencesLoading
                    ? 'Loading...'
                    : schedulingPreference?.updatedAt
                      ? formatDateTime(schedulingPreference.updatedAt)
                      : preferencesError
                        ? 'Unable to load preferences'
                        : 'No preferences submitted',
                },
                {
                  label: 'Note',
                  value: schedulingPreference?.note || '—',
                },
              ]}
            />
          </StaggerItem>
          {schedulingPreference?.items?.length > 0 && (
            <StaggerItem index={3} variant="drop">
              <DetailsCard
                title="Preference priority"
                columns={1}
                items={schedulingPreference.items
                  .slice()
                  .sort((a, b) => a.priority - b.priority)
                  .map((item) => ({
                    label: `Priority ${item.priority}`,
                    value: preferenceLabel(item),
                  }))}
              />
            </StaggerItem>
          )}
        </Stagger>
      )}
    </PageLayout>
  );
}
