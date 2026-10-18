import PersonOffRounded from '@mui/icons-material/PersonOffRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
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
// Short and action-first: the workflow (what happens next) leads, then who the student is, then
// their scheduling preferences; the schedule (primary) and transcript actions sit top right.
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

  const preferenceItems = (schedulingPreference?.items ?? [])
    .slice()
    .sort((x, y) => x.priority - y.priority);
  const preferencesUpdated = preferencesLoading
    ? 'Loading…'
    : schedulingPreference?.updatedAt
      ? formatDateTime(schedulingPreference.updatedAt)
      : preferencesError
        ? 'Unable to load preferences'
        : 'No preferences submitted';

  return (
    <PageLayout
      title={student?.fullName ?? 'Student details'}
      subtitle={
        student
          ? 'Check where the advising workflow stands, then open the schedule or transcript.'
          : 'Advising information for this student.'
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Advising students', to: listPath },
        { label: student?.fullName ?? 'Student details' },
      ]}
      actions={
        // wraps on phones instead of making the page scroll sideways; none for an unknown student.
        // The Back arrow returns to the list (with its search and filters).
        student && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <Button variant="outlined" component={RouterLink} to={`/student-transcript/${id}`}>
              View Transcript
            </Button>
            <Button variant="contained" component={RouterLink} to={`/advising-schedules/${id}`}>
              Create / Edit Advising Schedule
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
        <Stagger stagger={0.06} sx={{ display: 'grid', gap: 2 }}>
          {/* 1. Lead with the next step: where the workflow stands and what it waits on */}
          <StaggerItem index={0} variant="drop">
            <DetailsCard
              title="Advising workflow"
              columns={3}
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
          {/* 2. Who the student is (the name is the page title) */}
          <StaggerItem index={1} variant="drop">
            <DetailsCard
              title="Student information"
              columns={3}
              items={[
                {
                  label: 'Student ID',
                  value: <Typography variant="mono">{profile?.studentId}</Typography>,
                },
                { label: 'GUC email', value: student?.email },
                { label: 'Student type', value: labelFor(profile?.studentType) },
                { label: 'Major', value: labelFor(profile?.major) },
                { label: 'Current semester', value: profile?.currentSemester },
                { label: 'Advising reason', value: labelFor(profile?.advisingReason) },
                {
                  label: 'Academic standing',
                  value: <StatusChip status={profile?.academicStanding} />,
                },
                {
                  label: 'Assigned Advisor',
                  value: advisor ? (
                    <>
                      {advisor.fullName}
                      {advisor.email && (
                        <Typography
                          component="span"
                          sx={{
                            display: 'block',
                            fontSize: 13,
                            fontWeight: 400,
                            color: 'text.secondary',
                          }}
                        >
                          {advisor.email}
                        </Typography>
                      )}
                    </>
                  ) : (
                    'Unassigned'
                  ),
                },
                {
                  label: 'Account status',
                  value: <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} />,
                },
              ]}
            />
          </StaggerItem>
          {/* 3. What the student asked for, priorities in one tile instead of a card per item */}
          <StaggerItem index={2} variant="drop">
            <DetailsCard
              title="Scheduling preferences"
              columns={3}
              items={[
                { label: 'Last updated', value: preferencesUpdated },
                { label: 'Note', value: schedulingPreference?.note || '—' },
                {
                  label: 'Priority order',
                  value: preferenceItems.length ? (
                    <Box
                      component="ol"
                      sx={{ m: 0, pl: 2.5, display: 'grid', gap: 0.25, fontSize: 15 }}
                    >
                      {preferenceItems.map((item) => (
                        <li key={item.priority}>{preferenceLabel(item)}</li>
                      ))}
                    </Box>
                  ) : (
                    '—'
                  ),
                },
              ]}
            />
          </StaggerItem>
        </Stagger>
      )}
    </PageLayout>
  );
}
