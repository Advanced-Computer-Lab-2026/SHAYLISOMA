import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ListItemButton from '@mui/material/ListItemButton';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { FadeIn } from '../../../motion';
import { liquid } from '../../../theme/tokens';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';
import { schedulesApi } from '../../schedules/api';
import { registrationApi } from '../api';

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

// REQ-34: viewing destinations does not request or perform a swap.
// One tutorial's week at a time: pick it on the left (kept in the URL as ?tutorial=), see its
// timetable on the right, so the page stays one screen however many tutorials there are.
export default function EligibleSwapGroupsPage() {
  const { data, loading, error, reload } = useFetch(() => registrationApi.eligibleGroups());
  // The student's own tutorial, shown above the options (optional: the list works without it)
  const mine = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const current = mine.data?.schedule?.template;
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(null);
  // Long lists page 10 tutorials at a time, in group order, still grouped on each page
  const ordered = data?.groups
    ? byGroup(data.groups, current?.groupNumber).flatMap(([, tutorials]) => tutorials)
    : [];
  const selectedIndex = Math.max(
    0,
    ordered.findIndex((tutorial) => String(tutorial._id) === searchParams.get('tutorial')),
  );
  const selected = ordered[selectedIndex];
  const pageCount = Math.ceil(ordered.length / PAGE_SIZE);
  // Until the student pages, show the page holding the open tutorial
  const currentPage = page ?? Math.floor(selectedIndex / PAGE_SIZE) + 1;
  const shown = ordered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const open = (tutorial) =>
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.set('tutorial', String(tutorial._id));
        return next;
      },
      { replace: true },
    );
  return (
    <PageLayout
      title="Eligible tutorials"
      subtitle="Tutorials you can swap into: same term and exactly your registered courses, in any group. A swap trades your whole tutorial schedule."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Eligible tutorials' }]}
      actions={
        // Looking is free; the swap itself is requested on the swaps page
        <Button
          component={RouterLink}
          to={selected ? `/swaps?tutorial=${encodeURIComponent(selected._id)}` : '/swaps'}
          variant="contained"
        >
          Go to schedule swaps
        </Button>
      }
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
        // One screen: the list scrolls inside its card, the week beside it is sized to fit
        <Box
          className="page-fill"
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '280px minmax(0, 1fr)' },
            gridTemplateRows: { lg: 'minmax(0, 1fr)' },
            alignItems: 'start',
          }}
        >
          <Panel
            aria-label="Eligible tutorials"
            sx={{
              p: 2,
              maxHeight: { lg: '100%' },
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {current && (
              <Box sx={{ ...liquid.tile, px: 1.5, py: 1, borderRadius: '14px', mb: 1.5 }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  Your tutorial (not listed)
                </Typography>
                <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                  {tutorialLabel(current)}
                </Typography>
              </Box>
            )}
            {/* Options grouped by group: your own group first, then the others */}
            <Stack spacing={1.5} sx={{ minHeight: 0, overflowY: 'auto' }}>
              {byGroup(shown, current?.groupNumber).map(([groupNumber, tutorials]) => (
                <Box key={groupNumber}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: 'center', px: 1, mb: 0.5, minHeight: 26 }}
                  >
                    <Typography variant="h6" component="h2" sx={{ fontSize: '0.9375rem' }}>
                      Group {groupNumber}
                    </Typography>
                    {groupNumber === current?.groupNumber && (
                      <StatusChip status="ACTIVE" label="Your group" size="small" />
                    )}
                  </Stack>
                  <Box
                    component="ul"
                    sx={{
                      listStyle: 'none',
                      m: 0,
                      p: 0,
                      display: 'grid',
                      gap: 0.5,
                      gridTemplateColumns: {
                        xs: 'repeat(2, minmax(0, 1fr))',
                        sm: 'repeat(3, minmax(0, 1fr))',
                        lg: 'minmax(0, 1fr)',
                      },
                    }}
                  >
                    {tutorials.map((tutorial) => {
                      const isOpen = tutorial === selected;
                      return (
                        <li key={tutorial._id}>
                          <ListItemButton
                            selected={isOpen}
                            aria-current={isOpen ? 'true' : undefined}
                            onClick={() => open(tutorial)}
                            sx={{
                              borderRadius: '12px !important',
                              px: 1.25,
                              py: 0.75,
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 1,
                            }}
                          >
                            <Typography
                              sx={{ fontSize: '0.9375rem', fontWeight: isOpen ? 600 : 500 }}
                            >
                              Tutorial {tutorial.tutorialNumber ?? 1}
                            </Typography>
                            <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                              {courseCount(tutorial)} courses
                            </Typography>
                          </ListItemButton>
                        </li>
                      );
                    })}
                  </Box>
                </Box>
              ))}
            </Stack>
            {pageCount > 1 && (
              <Pagination
                count={pageCount}
                page={currentPage}
                size="small"
                onChange={(_event, next) => setPage(next)}
                sx={{ mt: 1.5, '& ul': { justifyContent: 'center' } }}
              />
            )}
          </Panel>

          {selected && (
            <Panel sx={{ p: { xs: 2, md: '18px 22px' } }}>
              <Box sx={{ mb: 1.5 }}>
                <Typography variant="h5" component="h2">
                  {tutorialLabel(selected)}
                </Typography>
                <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {selected.major}, semester {selected.semester} · {courseCount(selected)} courses ·
                  Cairo time
                </Typography>
              </Box>
              <FadeIn key={selected._id}>
                <WeeklySchedule items={selected.items} framed={false} laneHeight={80} />
              </FadeIn>
            </Panel>
          )}
        </Box>
      )}
    </PageLayout>
  );
}
