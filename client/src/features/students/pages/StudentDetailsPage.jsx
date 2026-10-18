import PersonSearchRounded from '@mui/icons-material/PersonSearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Pagination from '@mui/material/Pagination';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import HistoryRail from '../../../components/common/HistoryRail';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { SCHEDULE_SOURCES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { studentsApi } from '../api';
import AdvisingRecordLinks from '../components/AdvisingRecordLinks';
import AccountStatusAction from '../../users/components/AccountStatusAction';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import AssignScheduleAction from '../../schedules/components/AssignScheduleAction';
import { schedulesApi } from '../../schedules/api';

// REQ-30: the student's schedule for the current term, e.g. "CS 5 · Group 2"
function scheduleGroupLabel({ data, loading, error }) {
  if (loading) return 'Loading…';
  if (error) return "Couldn't load the schedule";
  const schedule = data?.schedule;
  if (!schedule) return 'No schedule';
  const group = schedule.template;
  if (group) {
    return `${labelFor(group.major)} ${group.semester} · ${tutorialLabel(group)}`;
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
            {/* Links and secondary actions first; the one primary action sits on the right */}
            <AdvisingRecordLinks student={student} />
            <AssignScheduleAction student={student} onUpdated={reloadAll} />
            <AccountStatusAction account={student} onUpdated={reload} />
            <AssignAdvisorAction student={student} onUpdated={reload} />
          </>
        )
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Students', to: '/students' },
        { label: student?.fullName ?? 'Student details' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error?.status === 404 || error?.status === 400 ? (
        // 400 = the id in the link isn't a valid id at all: for the user that's "not found" too
        <Card>
          <EmptyState
            icon={PersonSearchRounded}
            title="Student not found"
            description="This student record may have been removed or the link may be invalid."
            action={
              <Button variant="contained" component={RouterLink} to="/students">
                Return to Students
              </Button>
            }
          />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : (
        <Stack spacing={2}>
          {/* The name is the page title, so the card starts with the ID */}
          <DetailsCard
            title="Student information"
            columns={3}
            items={[
              { label: 'Student ID', value: profile?.studentId },
              { label: 'Student type', value: labelFor(profile?.studentType) },
              { label: 'GUC email', value: student?.email },
              { label: 'Major', value: labelFor(profile?.major) },
              { label: 'Current semester', value: profile?.currentSemester },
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
                  '—'
                ),
              },
              {
                label: 'Schedule group',
                value: (
                  <Typography
                    component="span"
                    sx={{
                      font: 'inherit',
                      color: schedule.data?.schedule ? 'inherit' : 'text.secondary',
                    }}
                  >
                    {scheduleGroupLabel(schedule)}
                  </Typography>
                ),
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
          {/* Workflow and advisor history side by side on desktop */}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: {
                xs: '1fr',
                lg: profile?.advisorHistory?.length > 0 ? '3fr 2fr' : '1fr',
              },
            }}
          >
            <DetailsCard
              title="Scheduling workflow (read only)"
              columns={3}
              items={[
                {
                  label: 'Workflow status',
                  value: <StatusChip status={profile?.workflowStatus} />,
                },
                { label: 'Blocking step', value: labelFor(profile?.blockingStep) },
                {
                  label: 'Last workflow update',
                  value: formatDateTime(profile?.workflowUpdatedAt),
                },
              ]}
            />
            {profile?.advisorHistory?.length > 0 && (
              // REQ-14: reassignment keeps the history; newest assignment first
              <AdvisorHistory history={profile.advisorHistory} />
            )}
          </Box>
        </Stack>
      )}
    </PageLayout>
  );
}

const HISTORY_PER_PAGE = 10;

// REQ-14: every advisor the student has had, newest first, on a glass rail; the current one is red
function AdvisorHistory({ history }) {
  const [page, setPage] = useState(1);
  const entries = [...history].reverse();
  const pages = Math.ceil(entries.length / HISTORY_PER_PAGE);
  const visible = entries.slice((page - 1) * HISTORY_PER_PAGE, page * HISTORY_PER_PAGE);
  return (
    <Card sx={{ p: 3 }}>
      <Typography variant="h5" component="h2" sx={{ mb: 2.25 }}>
        Advisor history
      </Typography>
      <HistoryRail
        key={page}
        items={visible.map((entry) => ({
          title: entry.advisor?.fullName ?? 'Removed account',
          detail: `${entry.from ? formatDateTime(entry.from) : 'Before records'} → ${
            entry.to ? formatDateTime(entry.to) : 'now'
          }`,
          tone: entry.to ? 'ink' : 'live',
        }))}
      />
      {pages > 1 && (
        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
          <Pagination
            count={pages}
            page={page}
            onChange={(_event, next) => setPage(next)}
            aria-label="Advisor history pages"
          />
        </Box>
      )}
    </Card>
  );
}
