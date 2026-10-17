import Accordion from '@mui/material/Accordion';
import Box from '@mui/material/Box';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Typography from '@mui/material/Typography';
import Stack from '@mui/material/Stack';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import StatusChip from '../../../components/common/StatusChip';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { useFetch } from '../../../hooks/useFetch';
import { Stagger, StaggerItem } from '../../../motion';
import { liquid, radius } from '../../../theme/tokens';
import { registrationApi } from '../api';
import { schedulesApi } from '../../schedules/api';

const PAGE_SIZE = 10;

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

// An accordion as a liquid-glass card (MUI's Accordion is a Paper, a frosted sheet)
const glassAccordion = {
  ...liquid.card,
  borderRadius: `${radius.card}px !important`,
  overflow: 'hidden',
  '&::before': { display: 'none' },
  '&.Mui-expanded': { m: 0 },
  '& .MuiAccordionSummary-root': { px: 2.5, minHeight: 72 },
  '& .MuiAccordionSummary-content': { my: 1.75, alignItems: 'center', gap: 2 },
  '& .MuiAccordionSummary-root:hover': { bgcolor: 'rgba(255,255,255,.28)' },
  '& .MuiAccordionSummary-expandIconWrapper': {
    ...liquid.tile,
    width: 34,
    height: 34,
    borderRadius: '50%',
    display: 'grid',
    placeItems: 'center',
  },
};

// REQ-34: viewing destinations does not request or perform a swap.
export default function EligibleSwapGroupsPage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.eligibleGroups());
  // The student's own tutorial, shown above the options (optional: the list works without it)
  const mine = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const current = mine.data?.schedule?.template;
  const [page, setPage] = useState(1);
  // Long lists page 10 tutorials at a time, in group order, still grouped on each page
  const ordered = data?.groups
    ? byGroup(data.groups, current?.groupNumber).flatMap(([, tutorials]) => tutorials)
    : [];
  const pageCount = Math.ceil(ordered.length / PAGE_SIZE);
  const shown = ordered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  return (
    <PageLayout
      title="Eligible tutorials"
      subtitle="Tutorials you can swap into, in any group: same academic term and exactly your registered courses. A swap trades your whole tutorial schedule. Your current tutorial is excluded."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Eligible tutorials' }]}
    >
      {loading ? (
        <LoadingState variant="cards" count={3} />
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
            <Box
              sx={{
                ...liquid.tile,
                alignSelf: 'flex-start',
                display: 'flex',
                alignItems: 'center',
                gap: 1.25,
                px: 2,
                py: 1.25,
                borderRadius: '16px',
              }}
            >
              <Typography sx={{ fontSize: '0.9375rem', color: 'text.secondary' }}>
                Your tutorial
              </Typography>
              <Typography sx={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                {tutorialLabel(current)}
              </Typography>
            </Box>
          )}
          {/* Options grouped by group: your own group first, then the others */}
          {byGroup(shown, current?.groupNumber).map(([groupNumber, tutorials]) => (
            <Stack key={`${page}-${groupNumber}`} spacing={1.5}>
              <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
                <Typography variant="h5" component="h2">
                  Group {groupNumber}
                </Typography>
                {groupNumber === current?.groupNumber && (
                  <StatusChip status="ACTIVE" label="Your group" size="small" />
                )}
              </Stack>
              <Stagger sx={{ display: 'grid', gap: 1.5 }}>
                {tutorials.map((group, index) => (
                  <StaggerItem key={group._id} index={index} variant="drop">
                    <Accordion
                      sx={glassAccordion}
                      slotProps={{ transition: { unmountOnExit: true } }}
                    >
                      <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                            Tutorial {group.tutorialNumber ?? 1}
                          </Typography>
                          <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                            {group.major}, semester {group.semester} · {courseCount(group)} courses
                          </Typography>
                        </Box>
                        <Typography
                          sx={{
                            ml: 'auto',
                            fontSize: '0.875rem',
                            fontWeight: 500,
                            color: 'accent.700',
                            display: { xs: 'none', sm: 'block' },
                          }}
                        >
                          View weekly schedule
                        </Typography>
                      </AccordionSummary>
                      <AccordionDetails sx={{ px: { xs: 2, md: 3 }, pb: 3, pt: 0.5 }}>
                        <WeeklySchedule items={group.items} framed={false} />
                      </AccordionDetails>
                    </Accordion>
                  </StaggerItem>
                ))}
              </Stagger>
            </Stack>
          ))}
          {pageCount > 1 && (
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_event, next) => setPage(next)}
              sx={{ '& ul': { justifyContent: 'center' } }}
            />
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
