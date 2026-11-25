import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import {
  Chip,
  InkNumber,
  InkPanel,
  InkRow,
  NameCode,
  Panel,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import EmptyState from '../../../components/common/EmptyState';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily, palette } from '../../../theme/tokens';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import ScheduleNotReady from '../../schedules/components/ScheduleNotReady';
import { isScheduleNotReady } from '../../schedules/scheduleErrors';
import StackedRows from '../../schedules/components/StackedRows';
import { schedulesApi } from '../../schedules/api';
import { daysWithoutMeetings, weeklyMeetings } from '../../schedules/scheduleCalendar';
import { registrationApi } from '../api';
import ClassChip from '../components/ClassChip';
import { bySessionType } from '../components/sessionOrder';
import WeekBand from '../components/WeekBand';

const sameId = (a, b) => String(a) === String(b);

function DetailsButton({ course, size = 'small' }) {
  return (
    <Button
      component={RouterLink}
      to={`/registered-courses/${course._id}`}
      variant="outlined"
      size={size}
      aria-label={`View details for ${course.code}`}
    >
      View details
    </Button>
  );
}

// REQ-32
// One screen (docs/approved-designs/RegisteredCourses): the term's courses on the left, the credit
// hours (black) and the picked course's classes on the right, and the week under them with that
// course ringed. The picked course is kept in the URL as ?course=.
export default function RegisteredCoursesPage() {
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { data, loading, error, reload } = useFetch(() => registrationApi.mine());
  // The week and each course's classes come from the schedule (optional: the list works without)
  const week = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const schedule = week.data?.schedule;
  const [searchParams, setSearchParams] = useSearchParams();

  const courses = data?.courses ?? [];
  const selected =
    courses.find((course) => sameId(course._id, searchParams.get('course'))) ?? courses[0];
  const itemFor = (course) =>
    schedule?.items.find((item) => sameId(item.course?._id ?? item.course, course._id));
  const slotsFor = (course) => (itemFor(course)?.slots ?? []).filter(Boolean).sort(bySessionType);
  const meetings = schedule ? weeklyMeetings(schedule.items) : [];
  const pick = (course) =>
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.set('course', String(course._id));
        return next;
      },
      { replace: true },
    );

  const emptyDescription = !data?.term
    ? 'No current academic term is configured. Contact your Coordinator.'
    : !data.hasSchedule
      ? 'You do not have a schedule for the current term yet. Contact your Coordinator or Advisor.'
      : 'Your current schedule has no registered courses.';

  return (
    <PageLayout
      title="Registered courses"
      subtitle="Courses in your current student-visible schedule."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Registered courses' }]}
      actions={
        data && (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            {schedule?.processedAt && <StatusChip status="PROCESSED" label="Processed schedule" />}
            {data.term?.name && <Chip>{data.term.name}</Chip>}
          </Stack>
        )
      }
    >
      {loading ? (
        <LoadingState variant="table" columns={3} />
      ) : isScheduleNotReady(error) ? (
        <ScheduleNotReady />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !courses.length ? (
        <Panel>
          <EmptyState title="No registered courses" description={emptyDescription} />
        </Panel>
      ) : phone ? (
        // Phones: the total, then one stacked row per course so no column hides off-screen.
        <Stack spacing={2}>
          <InkPanel>
            <InkNumber
              label="Registered credit hours"
              value={data.totalCreditHours ?? 0}
              suffix="credit hours"
            />
          </InkPanel>
          <StackedRows
            label="Registered courses"
            rows={courses}
            renderRow={(course) => (
              <>
                <Typography variant="body1">{course.name || 'Name unavailable'}</Typography>
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {course.code}
                </Typography>
                <Stack
                  direction="row"
                  sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {course.creditHours} credit hours
                  </Typography>
                  <DetailsButton course={course} />
                </Stack>
              </>
            )}
          />
        </Stack>
      ) : (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' },
              alignItems: 'stretch',
            }}
          >
            {/* The term's courses: click one to see its classes and where they sit */}
            <Panel sx={{ display: 'flex', flexDirection: 'column', pb: 1.5 }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  mb: 0.75,
                }}
              >
                <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                  This term
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                  Click a course to see its classes
                </Typography>
              </Box>
              <Box sx={{ maxHeight: 7 * 52 + 40, overflowY: 'auto', mx: -1.25 }}>
                <Box
                  component="table"
                  aria-label="Registered courses"
                  sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}
                >
                  <thead>
                    <tr>
                      {['Course', 'Classes', 'Credit hours'].map((head, index) => (
                        <Box
                          component="th"
                          key={head}
                          scope="col"
                          sx={{
                            textAlign: index === 2 ? 'right' : 'left',
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: 'text.secondary',
                            px: 1.25,
                            py: 1,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {head}
                        </Box>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {courses.map((course) => {
                      const on = selected && sameId(course._id, selected._id);
                      const slots = slotsFor(course);
                      return (
                        <Box
                          component="tr"
                          key={course._id}
                          tabIndex={0}
                          aria-selected={on}
                          onClick={() => pick(course)}
                          onKeyDown={(event) => event.key === 'Enter' && pick(course)}
                          sx={{
                            cursor: 'pointer',
                            '& td': { borderTop: rowRule, px: 1.25, py: 1.25, height: 52 },
                            ...(on
                              ? { '& td': { bgcolor: 'rgba(10,132,255,.05)' } }
                              : { '&:hover td': { bgcolor: 'rgba(255,255,255,.55)' } }),
                            '&:focus-visible': {
                              outline: `2px solid ${palette.accent[600]}`,
                              outlineOffset: -2,
                            },
                          }}
                        >
                          <td>
                            <NameCode name={course.name || 'Name unavailable'} code={course.code} />
                          </td>
                          <td>
                            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                              {slots.length
                                ? slots.map((slot) => (
                                    <ClassChip
                                      key={slot._id}
                                      type={slot.type}
                                      group={slot.groupNumber}
                                    />
                                  ))
                                : '—'}
                            </Box>
                          </td>
                          <Box
                            component="td"
                            sx={{
                              textAlign: 'right',
                              fontWeight: 600,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {course.creditHours}
                          </Box>
                        </Box>
                      );
                    })}
                  </tbody>
                </Box>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  pt: 1.25,
                  borderTop: rowRule,
                  fontSize: 13,
                  color: 'text.secondary',
                }}
              >
                <span>
                  {courses.length} {courses.length === 1 ? 'course' : 'courses'}
                  {schedule ? ` · ${meetings.length} classes a week` : ''}
                </span>
                <span>
                  Total{' '}
                  <Box component="b" sx={{ color: 'text.primary' }}>
                    {data.totalCreditHours} credit hours
                  </Box>
                </span>
              </Box>
            </Panel>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <InkPanel>
                <InkNumber
                  label="Registered credit hours"
                  value={data.totalCreditHours ?? 0}
                  suffix="credit hours"
                />
                <Box sx={{ mt: 1.25 }}>
                  {schedule?.template && (
                    <InkRow label="Tutorial" value={tutorialLabel(schedule.template)} />
                  )}
                  {schedule && (
                    <InkRow
                      label="Days off"
                      value={[...daysWithoutMeetings(meetings).map(labelFor), 'Friday'].join(', ')}
                      tone="gold"
                    />
                  )}
                </Box>
              </InkPanel>

              {/* REQ-33: the picked course's classes; the full details are one click away */}
              {selected && (
                <Panel sx={{ flex: 1 }}>
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      gap: 1,
                    }}
                  >
                    <Typography
                      component="h2"
                      sx={{ fontSize: 16, fontWeight: 600, minWidth: 0 }}
                      noWrap
                    >
                      {selected.name || 'Name unavailable'}
                    </Typography>
                    <Typography
                      sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}
                    >
                      {selected.code}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 1 }}>
                    Your classes this week
                  </Typography>
                  {slotsFor(selected).flatMap((slot) =>
                    slot.meetings.map((meeting, index) => (
                      <Box
                        key={`${slot._id}-${index}`}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1.5,
                          py: 1,
                          borderTop: rowRule,
                        }}
                      >
                        <ClassChip type={slot.type} group={slot.groupNumber} long />
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                            {labelFor(meeting.day).slice(0, 3)}{' '}
                            <Box component="span" sx={{ fontFamily: monoFamily }}>
                              {meeting.startTime}–{meeting.endTime}
                            </Box>
                          </Typography>
                          <Typography
                            sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}
                          >
                            {meeting.room || 'Room pending'}
                          </Typography>
                        </Box>
                      </Box>
                    )),
                  )}
                  {!slotsFor(selected).length && (
                    <Typography
                      sx={{ fontSize: 13, color: 'text.secondary', py: 1, borderTop: rowRule }}
                    >
                      Open the details to see this course&apos;s assigned meetings.
                    </Typography>
                  )}
                  <Box
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      pt: 1,
                      borderTop: rowRule,
                    }}
                  >
                    <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                      {selected.creditHours} credit hours
                    </Typography>
                    <DetailsButton course={selected} />
                  </Box>
                </Panel>
              )}
            </Box>
          </Box>

          {/* The week, with the picked course ringed: takes the leftover height */}
          {schedule && (
            <Panel
              className="page-fill"
              sx={{ mt: 2, display: 'flex', flexDirection: 'column', p: '14px 20px 16px' }}
            >
              <Box
                sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1, flexWrap: 'wrap' }}
              >
                <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                  Where they sit in your week
                </Typography>
                {selected && (
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                    {selected.name || selected.code} is highlighted · click any course above
                  </Typography>
                )}
                <Button
                  component={RouterLink}
                  to="/my-schedule"
                  variant="outlined"
                  size="small"
                  sx={{ ml: 'auto' }}
                >
                  Open my weekly schedule
                </Button>
              </Box>
              <WeekBand
                items={schedule.items}
                highlightCourse={selected?._id}
                label="Your registered courses this week"
              />
            </Panel>
          )}
        </>
      )}
    </PageLayout>
  );
}
