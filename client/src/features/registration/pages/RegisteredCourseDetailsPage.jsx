import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { InkNumber, InkPanel, InkRow, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import LoadingState from '../../../components/common/LoadingState';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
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
    <Box component="section" aria-label={`${labelFor(type)} meetings`} sx={{ mb: 1.5 }}>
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
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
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
// One screen: the meetings by session type on the left; the course (black) and where its classes
// sit in the week on the right.
export default function RegisteredCourseDetailsPage() {
  const { id } = useParams();
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { data, loading, error, reload } = useFetch(() => registrationApi.details(id), [id]);
  // The week is extra context; the page works without it
  const week = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const schedule = week.data?.schedule;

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

  return (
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
          className={phone ? undefined : 'page-fill'}
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
            gridTemplateRows: { lg: 'minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            <Panel sx={{ flexShrink: 0 }}>
              <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600, mb: 1.25 }}>
                Your meetings
              </Typography>
              {sections.map((section) => (
                <SessionSection key={section.type} {...section} phone={phone} />
              ))}
            </Panel>
            {schedule && !phone && (
              <Panel sx={{ flex: 1, minHeight: 200, display: 'flex', flexDirection: 'column' }}>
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

          <Box sx={{ minWidth: 0, alignSelf: { lg: 'start' } }}>
            <InkPanel>
              <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: '#A6A6A6' }}>
                {data.course.code}
              </Typography>
              <Typography
                sx={{
                  fontFamily: displayFamily,
                  fontWeight: 600,
                  fontSize: 22,
                  letterSpacing: '-0.03em',
                  mb: 1,
                }}
              >
                {data.course.name || 'Name unavailable'}
              </Typography>
              <InkNumber
                value={data.slots.flatMap((slot) => slot.meetings).length}
                suffix="sessions a week"
              />
              <Box sx={{ mt: 1 }}>
                <InkRow
                  label="Groups"
                  value={
                    data.slots
                      .map((slot) => `${labelFor(slot.type)} ${slot.groupNumber}`)
                      .join(' · ') || '—'
                  }
                />
                {Number.isFinite(data.course.creditHours) && (
                  <InkRow label="Credit hours" value={data.course.creditHours} tone="gold" />
                )}
              </Box>
            </InkPanel>
          </Box>
        </Box>
      )}
    </PageLayout>
  );
}
