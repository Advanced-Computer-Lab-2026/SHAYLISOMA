import Accordion from '@mui/material/Accordion';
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

// REQ-34: viewing destinations does not request or perform a swap.
export default function EligibleSwapGroupsPage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.eligibleGroups());
  return (
    <PageLayout
      title="Eligible destination groups"
      subtitle="Same academic term and exactly the same registered course codes. Your current group is excluded."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Eligible schedule groups' }]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data?.term ? (
        <EmptyState
          title="No current academic term"
          description="Destination groups appear once the current term is set up. Contact your Coordinator."
        />
      ) : !data.hasSchedule ? (
        // REQ-34: without a schedule there is nothing to compare, so say that plainly.
        <EmptyState
          icon={EventBusyRounded}
          title="You don't have a schedule yet"
          description="Eligible destination groups are listed once the Coordinator assigns you a schedule group for this term."
          action={
            <Button component={RouterLink} to="/">
              Return home
            </Button>
          }
        />
      ) : !data.groups.length ? (
        <EmptyState
          title="No eligible destination groups found."
          description="No other published, complete schedule group matches your current registration in this term."
        />
      ) : (
        <Stack spacing={2}>
          {data.groups.map((group) => (
            <Accordion key={group._id}>
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <Typography>
                  {tutorialLabel(group)} — {group.major}, semester {group.semester} — View weekly
                  schedule
                </Typography>
              </AccordionSummary>
              <AccordionDetails>
                <WeeklySchedule items={group.items} />
              </AccordionDetails>
            </Accordion>
          ))}
        </Stack>
      )}
    </PageLayout>
  );
}
