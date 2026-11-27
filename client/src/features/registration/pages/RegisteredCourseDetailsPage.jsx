import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import LoadingState from '../../../components/common/LoadingState';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import { STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { AnimatedNumber } from '../../../motion';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import ScheduleNotReady from '../../schedules/components/ScheduleNotReady';
import { isScheduleNotReady } from '../../schedules/scheduleErrors';
import StackedRows from '../../schedules/components/StackedRows';
import { schedulesApi } from '../../schedules/api';
import { registrationApi } from '../api';
import ClassChip from '../components/ClassChip';
import { SESSION_ORDER } from '../components/sessionOrder';
import WeekBand from '../components/WeekBand';

const HEADS = ['Day', 'Group', 'Start time', 'End time', 'Room'];

// One session type's meetings as a compact table under its colour chip
function SessionSection({ type, rows, phone }) {
  return (
    <Box
      component="section"
      aria-label={`${labelFor(type)} meetings`}
      sx={{ '& + &': { mt: { xs: 1.5, sm: 2.5 } } }}
    >
      <ClassChip type={type} long sx={{ fontSize: 13, px: 1.5, mb: 0.75 }} />
      {!rows.length ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1, borderTop: rowRule }}>
          No {type.toLowerCase()} assigned. Your current schedule has no assigned meetings of this
          type for this course.
        </Typography>
      ) : phone ? (
        // Phones: one stacked row per meeting so the room never hides off-screen.
        <StackedRows
          label={`${labelFor(type)} meetings`}
          rows={rows}
          renderRow={(row) => (
            <>
              <Typography variant="body1">
                {labelFor(row.day)} · Group {row.groupNumber}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                <Typography component="span" variant="mono">
                  {row.startTime}–{row.endTime}
                </Typography>{' '}
                · Room {row.room || 'not specified'}
              </Typography>
            </>
          )}
        />
      ) : (
        <Box
          component="table"
          sx={{
            width: '100%',
            tableLayout: 'fixed',
            borderCollapse: 'collapse',
            fontSize: 15,
            '& th:first-of-type': { width: '25%' },
            '& th, & td': { overflowWrap: 'anywhere' },
          }}
        >
          <thead>
            <tr>
              {HEADS.map((head) => (
                <Box
                  component="th"
                  key={head}
                  scope="col"
                  sx={{
                    textAlign: 'left',
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: 'text.secondary',
                    py: 0.75,
                    pr: 1.5,
                  }}
                >
                  {head}
                </Box>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Box
                component="tr"
                key={row._id}
                sx={{ '& td': { borderTop: rowRule, py: 1, pr: 1.5, height: 44 } }}
              >
                <Box component="td" sx={{ fontWeight: 600 }}>
                  {labelFor(row.day)}
                </Box>
                <td>{row.groupNumber}</td>
                <Box component="td" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
                  {row.startTime}
                </Box>
                <Box component="td" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
                  {row.endTime}
                </Box>
                <Box component="td" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
                  {row.room || 'Not specified'}
                </Box>
              </Box>
            ))}
          </tbody>
        </Box>
      )}
    </Box>
  );
}

// REQ-33: display every meeting of the selected course's assigned slots only.
// Keep each student's assigned meetings and course summary on the same screen.
export default function RegisteredCourseDetailsPage() {
  const { id } = useParams();
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { data, loading, error, reload } = useFetch(() => registrationApi.details(id), [id]);
  const { user } = useAuth();
  const isAdvising = user?.studentProfile?.studentType === STUDENT_TYPES.ADVISING;
  const showWeek = isAdvising && !phone;
  const week = useFetch(async () => (showWeek ? schedulesApi.mine() : { data: null }), [showWeek]);
  const schedule = showWeek && week.data?.schedule;

  const sections = data
    ? SESSION_ORDER.map((type) => ({
        type,
        rows: data.slots
          .filter((slot) => slot.type === type)
          .flatMap((slot) =>
            slot.meetings.map((meeting, index) => ({
              ...meeting,
              _id: `${slot._id}-${index}`,
              groupNumber: slot.groupNumber,
            })),
          ),
        hours: data.course[`${type.toLowerCase()}Hours`],
      }))
        // A course without labs (or tutorials) simply has none: don't show an empty section
        .filter((section) => section.rows.length || section.hours)
    : [];

  const page = (
    <PageLayout
      title={data?.course?.name ?? 'Assigned course details'}
      subtitle={`${data?.course?.code ? `${data.course.code} · ` : ''}Your assigned lecture, tutorial and lab meetings. Times are in Cairo time.`}
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Registered courses', to: '/registered-courses' },
        { label: data?.course?.code ?? 'Assigned course details' },
      ]}
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : isScheduleNotReady(error) ? (
        <ScheduleNotReady />
      ) : error?.status === 404 || error?.status === 400 ? (
        // A mistyped link or a course that isn't in this student's schedule: nothing to retry
        <EmptyState
          title="Course not found in your registration"
          description="Pick the course from your registered courses."
          action={
            <Button component={RouterLink} to="/registered-courses">
              Back to Registered courses
            </Button>
          }
        />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Box
          sx={{
            display: 'grid',
            gap: 2.5,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 65fr) minmax(0, 35fr)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <Panel sx={{ p: 2.5 }}>
              <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 1.25 }}>
                Your meetings
              </Typography>
              {sections.map((section) => (
                <SessionSection key={section.type} {...section} phone={phone} />
              ))}
            </Panel>
            {schedule && (
              <Panel sx={{ flex: 1, minHeight: 240, display: 'flex', flexDirection: 'column' }}>
                <Stack direction="row" sx={{ alignItems: 'center', mb: 1 }}>
                  <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                    In your week
                  </Typography>
                  <Button component={RouterLink} to="/my-schedule" size="small" sx={{ ml: 'auto' }}>
                    My schedule
                  </Button>
                </Stack>
                <WeekBand
                  items={schedule.items}
                  highlightCourse={data.course._id}
                  label={`${data.course.code} in your week`}
                />
              </Panel>
            )}
          </Box>

          <Panel
            aria-label="Course summary"
            sx={{ p: 2.5, color: 'text.primary', alignSelf: 'start' }}
          >
            <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}>
              {data.course.code}
            </Typography>
            <Typography
              component="h2"
              sx={{
                fontFamily: displayFamily,
                fontWeight: 600,
                fontSize: 22,
                letterSpacing: '-0.03em',
                overflowWrap: 'anywhere',
                mb: 2,
              }}
            >
              {data.course.name || 'Name unavailable'}
            </Typography>
            {isAdvising ? (
              <Facts
                columns={2}
                sx={{ borderTop: rowRule, pt: 1.25 }}
                items={[
                  {
                    label: 'Sessions a week',
                    value: data.slots.flatMap((slot) => slot.meetings).length,
                  },
                  Number.isFinite(data.course.creditHours) && {
                    label: 'Credit hours',
                    value: data.course.creditHours,
                  },
                  {
                    label: 'Groups',
                    value:
                      data.slots
                        .map((slot) => `${labelFor(slot.type)} ${slot.groupNumber}`)
                        .join(' · ') || '—',
                    span: 2,
                  },
                ]}
              />
            ) : (
              <>
                <Box
                  sx={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: 1, mb: 2 }}
                >
                  <Typography component="span" variant="h2" sx={{ fontSize: 40, lineHeight: 1.1 }}>
                    <AnimatedNumber value={data.slots.flatMap((slot) => slot.meetings).length} />
                  </Typography>
                  <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                    sessions a week
                  </Typography>
                </Box>
                <Box component="dl" sx={{ m: 0 }}>
                  <Box sx={{ borderTop: rowRule, py: 1.5 }}>
                    <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                      Groups
                    </Typography>
                    <Typography component="dd" sx={{ m: 0, mt: 0.5, overflowWrap: 'anywhere' }}>
                      {data.slots
                        .map((slot) => `${labelFor(slot.type)} ${slot.groupNumber}`)
                        .join(' · ') || '—'}
                    </Typography>
                  </Box>
                  {Number.isFinite(data.course.creditHours) && (
                    <Box
                      sx={{
                        borderTop: rowRule,
                        pt: 1.5,
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                        Credit hours
                      </Typography>
                      <Typography component="dd" variant="h5" sx={{ m: 0, color: 'text.primary' }}>
                        {data.course.creditHours}
                      </Typography>
                    </Box>
                  )}
                </Box>
              </>
            )}
          </Panel>
        </Box>
      )}
    </PageLayout>
  );

  return <Box sx={{ 'main:has(&)': { maxWidth: 'none', px: { md: 0 } } }}>{page}</Box>;
}
