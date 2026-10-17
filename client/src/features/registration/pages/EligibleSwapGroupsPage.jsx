import Accordion from '@mui/material/Accordion';
import Box from '@mui/material/Box';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { useFetch } from '../../../hooks/useFetch';
import { registrationApi } from '../api';
import { schedulesApi } from '../../schedules/api';

// Tutorials grouped by group number, the student's own group first
function byGroup(tutorials, ownGroup) {
  const groups = new Map();
  for (const tutorial of tutorials) {
    if (!groups.has(tutorial.groupNumber)) groups.set(tutorial.groupNumber, []);
    groups.get(tutorial.groupNumber).push(tutorial);
  }
  return [...groups.entries()].sort(([a], [b]) => (b === ownGroup) - (a === ownGroup) || a - b);
}

const courseCount = (tutorial) =>
  new Set(tutorial.items.map((item) => item.course?._id ?? item.course?.code)).size;

// REQ-34: viewing destinations does not request or perform a swap.
export default function EligibleSwapGroupsPage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.eligibleGroups());
  // The student's own tutorial, shown above the options (optional: the list works without it)
  const mine = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const current = mine.data?.schedule?.template;
  return (
    <PageLayout
      title="Eligible tutorials"
      subtitle="Tutorials you can swap into, in any group: same academic term and exactly your registered courses. A swap trades your whole tutorial schedule. Your current tutorial is excluded."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Eligible tutorials' }]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data?.term ? (
        <EmptyState
          title="No current academic term"
          description="Tutorials appear once the current term is set up. Contact your Coordinator."
        />
      ) : !data.hasSchedule ? (
        // REQ-34: without a schedule there is nothing to compare, so say that plainly.
        <EmptyState
          icon={EventBusyRounded}
          title="You don't have a schedule yet"
          description="Eligible tutorials are listed once the Coordinator assigns you a tutorial for this term."
          action={
            <Button component={RouterLink} to="/">
              Return home
            </Button>
          }
        />
      ) : !data.groups.length ? (
        <EmptyState
          title="No eligible tutorials found."
          description="No other published, complete tutorial matches your current registration in this term."
        />
      ) : (
        <Stack spacing={3}>
          {current && (
            <Typography sx={{ color: 'text.secondary' }}>
              Your tutorial:{' '}
              <Box component="strong" sx={{ color: 'text.primary' }}>
                {tutorialLabel(current)}
              </Box>
            </Typography>
          )}
          {/* Options grouped by group: your own group first, then the others */}
          {byGroup(data.groups, current?.groupNumber).map(([groupNumber, tutorials]) => (
            <Stack key={groupNumber} spacing={1.25}>
              <Typography variant="h6" component="h2">
                Group {groupNumber}
                {groupNumber === current?.groupNumber && (
                  <Box
                    component="span"
                    sx={{ ml: 1, fontSize: 13, fontWeight: 400, color: 'text.secondary' }}
                  >
                    · your group
                  </Box>
                )}
              </Typography>
              {tutorials.map((group) => (
                <Accordion key={group._id}>
                  <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                    <Typography sx={{ fontWeight: 500 }}>
                      Tutorial {group.tutorialNumber ?? 1}
                    </Typography>
                    <Typography sx={{ ml: 1.5, color: 'text.secondary' }}>
                      {group.major}, semester {group.semester} · {courseCount(group)} courses · View
                      weekly schedule
                    </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                    <WeeklySchedule items={group.items} />
                  </AccordionDetails>
                </Accordion>
              ))}
            </Stack>
          ))}
        </Stack>
      )}
    </PageLayout>
  );
}
