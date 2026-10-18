import PersonOffRounded from '@mui/icons-material/PersonOffRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useLocation, useParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import {
  Facts,
  InkPanel,
  InkRow,
  Metric,
  MetricRow,
  Panel,
  PanelTitle,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { ACADEMIC_STANDING } from '../../../constants/enums';
import { palette } from '../../../theme/tokens';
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
          {/* 1. Lead with the next step: the black card is where the workflow stands, then the
              numbers that shape the schedule */}
          <StaggerItem index={0} variant="drop">
            <MetricRow lead count={4}>
              <InkPanel>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1.25,
                  }}
                >
                  <Typography sx={{ fontSize: 13, color: '#A6A6A6' }}>Advising workflow</Typography>
                  <StatusChip status={profile?.workflowStatus} size="small" />
                </Box>
                <InkRow label="Blocking step" value={profile?.blockingStep ?? '—'} tone="gold" />
                <InkRow label="Last update" value={formatDateTime(profile?.workflowUpdatedAt)} />
              </InkPanel>
              <Metric
                label="Current semester"
                value={profile?.currentSemester ?? '—'}
                sub={labelFor(profile?.major)}
                tile="ink"
              />
              <Metric
                label="Academic standing"
                value={labelFor(profile?.academicStanding)}
                valueColor={
                  profile?.academicStanding === ACADEMIC_STANDING.PROBATION
                    ? palette.accent[700]
                    : palette.success
                }
                tile={profile?.academicStanding === ACADEMIC_STANDING.PROBATION ? 'red' : 'green'}
                sub={labelFor(profile?.studentType)}
              />
              <Metric
                label="Advising reason"
                value={labelFor(profile?.advisingReason)}
                valueSize={20}
                tile="gold"
                sub={advisor ? `Advisor: ${advisor.fullName}` : 'Unassigned'}
              />
            </MetricRow>
          </StaggerItem>
          {/* 2. Who the student is beside what they asked for */}
          <StaggerItem
            index={1}
            variant="drop"
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.3fr) minmax(0, 1fr)' },
            }}
          >
            <Panel>
              <PanelTitle
                action={<StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} />}
              >
                Student information
              </PanelTitle>
              <Facts
                columns={3}
                items={[
                  { label: 'Student ID', value: profile?.studentId, mono: true },
                  { label: 'Student type', value: labelFor(profile?.studentType) },
                  { label: 'Major', value: labelFor(profile?.major) },
                  { label: 'GUC email', value: student?.email, mono: true, span: 2 },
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
                              overflowWrap: 'anywhere',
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
                ]}
              />
            </Panel>
            {/* 3. What the student asked for, in priority order */}
            <Panel>
              <PanelTitle
                color="gold"
                action={
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                    {preferencesUpdated}
                  </Typography>
                }
              >
                Scheduling preferences
              </PanelTitle>
              {preferenceItems.length ? (
                <Box
                  component="ol"
                  sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 0.75 }}
                >
                  {preferenceItems.map((item, index) => (
                    <Box
                      component="li"
                      key={item.priority}
                      sx={{ display: 'flex', alignItems: 'center', gap: 1.25, fontSize: 14 }}
                    >
                      <Box
                        sx={{
                          width: 22,
                          height: 22,
                          borderRadius: '7px',
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          bgcolor: index === 0 ? palette.ink[900] : 'rgba(17,17,17,.06)',
                          color: index === 0 ? '#FFFFFF' : 'text.primary',
                        }}
                      >
                        {index + 1}
                      </Box>
                      {preferenceLabel(item)}
                    </Box>
                  ))}
                </Box>
              ) : (
                <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                  No priorities submitted.
                </Typography>
              )}
              <Box sx={{ mt: 1.5, pt: 1.25, borderTop: rowRule, fontSize: 14 }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>
                  Note:{' '}
                </Box>
                {schedulingPreference?.note || '—'}
              </Box>
            </Panel>
          </StaggerItem>
        </Stagger>
      )}
    </PageLayout>
  );
}
