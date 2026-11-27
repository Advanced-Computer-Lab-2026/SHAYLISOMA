import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, InkPanel, InkRow, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { SCHEDULE_SOURCES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, progressColor, monoFamily } from '../../../theme/tokens';
import { formatDateTime, initials } from '../../../utils/format';
import { studentsApi } from '../api';
import AdvisingRecordLinks from '../components/AdvisingRecordLinks';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import AssignScheduleAction from '../../schedules/components/AssignScheduleAction';
import { schedulesApi } from '../../schedules/api';
import ScheduleActivityHistory from '../../scheduleHistory/components/ScheduleActivityHistory';
import AdvisingSummaryCard from '../../schedules/components/advising/AdvisingSummaryCard';

// REQ-30: the student's schedule for the current term, e.g. "CS 5 · Group 2"
function scheduleGroupLabel({ data, loading, error }) {
  if (loading) return 'Loading…';
  if (error) return "Couldn't load the schedule";
  const schedule = data?.schedule;
  if (!schedule) return 'No schedule';
  const group = schedule.template;
  if (group) {
    return `${labelFor(group.major)} ${group.semester} · Group ${group.groupNumber}`;
  }
  return schedule.source === SCHEDULE_SOURCES.ADVISING ? 'Advising schedule (no group)' : '—';
}

// REQ-9, REQ-10
export default function StudentDetailsPage() {
  const { id } = useParams();
  const { data: student, loading, error, reload } = useFetch(() => studentsApi.getById(id), [id]);
  const schedule = useFetch(() => schedulesApi.get(id), [id]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const advising = profile?.studentType === STUDENT_TYPES.ADVISING;
  const reloadAll = () => {
    reload();
    schedule.reload();
  };

  return (
    <PageLayout
      title={student?.fullName ?? 'Student details'}
      actions={
        !loading &&
        !error && (
          // A fragment: the header's wrapping row lays the buttons out, so they wrap on phones
          <>
            <AccountStatusAction account={student} onUpdated={reload} />
            <AssignAdvisorAction student={student} onUpdated={reload} />
            <AssignScheduleAction student={student} onUpdated={reloadAll} />
            <AdvisingRecordLinks student={student} />
          </>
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
      ) : error?.status === 404 || error?.status === 400 ? (
        // 400 = the id in the link isn't a valid id at all: for the user that's "not found" too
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
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', lg: '340px minmax(0, 1fr)' },
          }}
        >
          {/* The focal card: who this is and where their scheduling stands */}
          <InkPanel sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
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
                {initials(student?.fullName)}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  noWrap
                  sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 21 }}
                >
                  {student?.fullName}
                </Typography>
                <Typography
                  sx={{
                    fontFamily: monoFamily,
                    fontSize: 13,
                    color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.6))',
                  }}
                  noWrap
                >
                  {profile?.studentId} · {labelFor(profile?.major)} · semester{' '}
                  {profile?.currentSemester ?? '—'}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              <StatusChip status={profile?.academicStanding} size="small" />
              <StatusChip status={student?.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
            </Box>
            <Box>
              <InkRow label="Student type" value={labelFor(profile?.studentType)} />
              <InkRow
                label="Workflow status"
                value={<StatusChip status={profile?.workflowStatus} size="small" />}
              />
              <InkRow label="Blocking step" value={labelFor(profile?.blockingStep)} tone="gold" />
              <InkRow label="Last update" value={formatDateTime(profile?.workflowUpdatedAt)} />
              <InkRow label="Schedule group" value={scheduleGroupLabel(schedule)} />
            </Box>
            <Typography
              sx={{ fontSize: 12.5, color: 'var(--advisa-ink-card-muted, rgba(255,255,255,.6))' }}
            >
              The scheduling workflow is read only here.
            </Typography>
          </InkPanel>

          <Box sx={{ display: 'grid', gap: 2, minWidth: 0 }}>
            <Panel>
              <PanelTitle>Student information</PanelTitle>
              <Facts
                columns={3}
                items={[
                  { label: 'Full name', value: student?.fullName },
                  { label: 'GUC email', value: student?.email, mono: true },
                  { label: 'Student ID', value: profile?.studentId, mono: true },
                  { label: 'Student type', value: labelFor(profile?.studentType) },
                  { label: 'Major', value: labelFor(profile?.major) },
                  { label: 'Current semester', value: profile?.currentSemester },
                  {
                    label: 'Assigned Advisor',
                    value: advisor
                      ? `${advisor.fullName}${advisor.email ? ` · ${advisor.email}` : ''}`
                      : '—',
                    span: 2,
                  },
                  {
                    label: 'Academic standing',
                    value: <StatusChip status={profile?.academicStanding} size="small" />,
                  },
                ]}
              />
            </Panel>
            {profile?.advisorHistory?.length > 0 && (
              // REQ-14: reassignment keeps the history; newest assignment first
              <Panel>
                <PanelTitle color="gold">Advisor history</PanelTitle>
                {[...profile.advisorHistory].reverse().map((entry, index) => (
                  <Box
                    key={`${entry.advisor?._id ?? 'removed'}-${index}`}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 2,
                      py: 1,
                      borderTop: index ? rowRule : 0,
                      fontSize: 14,
                    }}
                  >
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {entry.advisor?.fullName ?? 'Removed account'}
                    </Box>
                    <Box
                      component="span"
                      sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}
                    >
                      {entry.from ? formatDateTime(entry.from) : 'Before records'} →{' '}
                      {entry.to ? formatDateTime(entry.to) : 'now'}
                    </Box>
                  </Box>
                ))}
              </Panel>
            )}
            {/* REQ-59: Coordinators and Administrators see the advising summary too */}
            {advising && <AdvisingSummaryCard studentId={id} />}
            {/* REQ-123 */}
            {advising && <ScheduleActivityHistory studentId={id} />}
          </Box>
        </Box>
      )}
    </PageLayout>
  );
}
