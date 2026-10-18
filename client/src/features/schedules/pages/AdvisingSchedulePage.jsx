// REQ-58
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Pagination,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { useParams, useSearchParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';

import WeeklySchedule from '../components/WeeklySchedule.jsx';
import CourseGroupsTable from '../components/advising/CourseGroupsTable.jsx';
import MandatoryCoursesCard from '../components/advising/MandatoryCoursesCard.jsx';
import PreferencesSummaryCard from '../components/advising/PreferencesSummaryCard.jsx';
import DraftSummaryCard from '../components/advising/DraftSummaryCard.jsx';
import { countClashes } from '../components/advising/slotOptions.js';
import EmptyState from '../../../components/common/EmptyState.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { ROLES } from '../../../constants/enums.js';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';

const COURSES_PER_PAGE = 7;

function getSlotScheduleItem(slot) {
  return {
    course: slot.course,
    slots: [slot],
  };
}

export default function AdvisingSchedulePage() {
  const { id } = useParams();
  const toast = useToast();
  const { user } = useAuth();
  // ?tab=preview shows the week; the course table is the default
  const [searchParams, setSearchParams] = useSearchParams();

  const [data, setData] = useState(null);
  const [options, setOptions] = useState([]);
  const [mandatoryCourses, setMandatoryCourses] = useState([]);
  const [allowance, setAllowance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSlotIds, setSelectedSlotIds] = useState([]);
  const [version, setVersion] = useState(undefined);
  const [coursePage, setCoursePage] = useState(1);

  // Each load gets a ticket; answers for an older load (another student, or a reload that was
  // overtaken) are ignored so one student's data can never show on another's page
  const latestLoad = useRef(0);

  const loadPage = useCallback(async () => {
    const ticket = ++latestLoad.current;
    setLoading(true);
    setError(null);
    try {
      const [scheduleResponse, optionsResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
      ]);
      if (ticket !== latestLoad.current) return;

      setData(scheduleResponse.data);
      setOptions(optionsResponse.data?.slots ?? []);
      setMandatoryCourses(optionsResponse.data?.mandatoryCourses ?? []);
      setAllowance(optionsResponse.data?.creditHourAllowance ?? null);

      const existingItems = scheduleResponse.data?.schedule?.items ?? [];
      setSelectedSlotIds(
        existingItems.flatMap((item) => (item.slots ?? []).map((slot) => String(slot._id ?? slot))),
      );
      setVersion(scheduleResponse.data?.schedule?.version);
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      if (ticket === latestLoad.current) setError(requestError);
    } finally {
      if (ticket === latestLoad.current) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      void loadPage();
    }, 0);

    return () => {
      clearTimeout(timeoutId);
      latestLoad.current += 1; // leaving this student: drop any answer still on its way
    };
  }, [loadPage]);

  const preference = data?.preference ?? null;
  const student = data?.student;
  const profile = student?.studentProfile;
  const term = data?.term;
  const processedAt = data?.schedule?.processedAt;
  // The server says why the draft can't be edited right now (processed, in review, or past the
  // advising deadline): shown read-only with that reason, without Save
  const lock = data?.lock ?? null;
  const readOnly = Boolean(processedAt) || Boolean(lock);

  // The published groups, plus any group already in the saved schedule that isn't offered any
  // more, so a saved (or processed) schedule always shows in full
  // A saved draft holds its seats (REQ-58), so the student's own seat is shown as free for them:
  // an un-picked held group can be picked again even when the group is otherwise full
  const slotPool = useMemo(() => {
    const held = new Set();
    for (const item of data?.schedule?.items ?? [])
      for (const slot of item.slots ?? []) if (slot?._id) held.add(String(slot._id));
    const own = (slot) =>
      held.has(String(slot._id))
        ? { ...slot, assignedCount: Math.max(0, Number(slot.assignedCount ?? 0) - 1) }
        : slot;
    const pool = new Map(options.map((slot) => [String(slot._id), own(slot)]));
    for (const item of data?.schedule?.items ?? []) {
      for (const slot of item.slots ?? []) {
        if (slot?._id && !pool.has(String(slot._id))) pool.set(String(slot._id), own(slot));
      }
    }
    return [...pool.values()];
  }, [options, data?.schedule?.items]);

  const selectedSlots = useMemo(
    () => slotPool.filter((slot) => selectedSlotIds.includes(String(slot._id))),
    [slotPool, selectedSlotIds],
  );

  const selectedCourseIds = useMemo(
    () => new Set(selectedSlots.map((slot) => String(slot.course?._id))),
    [selectedSlots],
  );

  const totalCreditHours = useMemo(() => {
    const courses = new Map(selectedSlots.map((slot) => [String(slot.course?._id), slot.course]));
    return [...courses.values()].reduce(
      (total, course) => total + Number(course?.creditHours ?? 0),
      0,
    );
  }, [selectedSlots]);

  const mandatoryIds = useMemo(
    () => new Set(mandatoryCourses.map((entry) => String(entry.course?._id))),
    [mandatoryCourses],
  );

  // One card per course, mandatory (REQ-61) courses first, then by code. A processed schedule
  // only shows the courses it holds.
  const groupedOptions = useMemo(() => {
    const groups = new Map();
    (readOnly ? selectedSlots : slotPool).forEach((slot) => {
      const courseId = String(slot.course?._id ?? slot.course?.code);
      if (!groups.has(courseId)) groups.set(courseId, { course: slot.course, slots: [] });
      groups.get(courseId).slots.push(slot);
    });
    return [...groups.values()].sort(
      (a, b) =>
        Number(mandatoryIds.has(String(b.course?._id))) -
          Number(mandatoryIds.has(String(a.course?._id))) ||
        String(a.course?.code).localeCompare(String(b.course?.code)),
    );
  }, [readOnly, selectedSlots, slotPool, mandatoryIds]);

  // Long course lists page 7 at a time (the table fits one screen); the page stays valid when the list shrinks
  const coursePages = Math.max(1, Math.ceil(groupedOptions.length / COURSES_PER_PAGE));
  const currentCoursePage = Math.min(coursePage, coursePages);
  const shownOptions = groupedOptions.slice(
    (currentCoursePage - 1) * COURSES_PER_PAGE,
    currentCoursePage * COURSES_PER_PAGE,
  );

  function handleComponentSlotChange(courseId, componentType, slotId) {
    setSelectedSlotIds((current) => {
      const withoutComponent = current.filter((selectedId) => {
        const selectedSlot = slotPool.find((slot) => String(slot._id) === String(selectedId));
        return !(
          String(selectedSlot?.course?._id) === String(courseId) &&
          selectedSlot?.type === componentType
        );
      });
      return slotId ? [...withoutComponent, String(slotId)] : withoutComponent;
    });
  }

  async function handleSave() {
    setSaving(true);

    try {
      const response = await schedulesApi.saveAdvising(id, {
        slotIds: selectedSlotIds,
        ...(version !== undefined ? { version } : {}),
      });

      setVersion(response.data?.schedule?.version);
      toast.success('Advising schedule saved successfully');
      // Reload so seat counts, the saved groups and the lock state match the server
      await loadPage();
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      toast.error(requestError?.message ?? 'Failed to save the advising schedule');
    } finally {
      setSaving(false);
    }
  }

  // Back to the student: Advisors come from the advising list, Coordinators from the directory
  const [listLabel, listPath] =
    user?.role === ROLES.ADVISOR
      ? ['Advising students', '/advising-students']
      : ['Students', '/students'];
  const breadcrumbs = [
    { label: 'Home', to: '/' },
    { label: listLabel, to: listPath },
    { label: student?.fullName ?? 'Student', to: `${listPath}/${id}` },
    { label: 'Advising schedule' },
  ];

  const saveButton = !readOnly && !loading && !error && (
    <Button variant="contained" onClick={handleSave} disabled={saving}>
      {saving ? <CircularProgress size={22} color="inherit" /> : 'Save draft schedule'}
    </Button>
  );

  if (loading) {
    return (
      <PageLayout title="Advising schedule" breadcrumbs={breadcrumbs}>
        <LoadingState variant="cards" count={3} />
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout title="Advising schedule" breadcrumbs={breadcrumbs}>
        <Card>
          <ErrorState
            title="We couldn't load the advising schedule"
            error={error}
            onRetry={loadPage}
          />
        </Card>
      </PageLayout>
    );
  }

  const tab = searchParams.get('tab') === 'preview' ? 'preview' : 'groups';
  const overAllowance = allowance !== null && totalCreditHours > allowance;
  const setTab = (_event, next) => {
    if (!next) return;
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (next === 'groups') params.delete('tab');
        else params.set('tab', next);
        return params;
      },
      { replace: true },
    );
  };

  const mandatoryIncluded = mandatoryCourses.filter((entry) =>
    selectedCourseIds.has(String(entry.course?._id)),
  ).length;
  const firstShown = groupedOptions.length ? (currentCoursePage - 1) * COURSES_PER_PAGE + 1 : 0;
  const lastShown = Math.min(currentCoursePage * COURSES_PER_PAGE, groupedOptions.length);

  return (
    <PageLayout
      title="Advising schedule"
      subtitle={`${processedAt ? 'The processed schedule' : readOnly ? 'The draft schedule' : 'Create or update the draft schedule'} for ${
        student?.fullName ?? 'this student'
      }.`}
      breadcrumbs={breadcrumbs}
      actions={
        <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
          {term?.advisingDeadline && (
            <Box
              component="span"
              sx={{
                fontSize: '0.8125rem',
                fontWeight: 600,
                color: 'accent.700',
                bgcolor: 'accent.50',
                px: 1.75,
                py: 1,
                borderRadius: 999,
                whiteSpace: 'nowrap',
              }}
            >
              Deadline {formatDateTime(term.advisingDeadline)}
            </Box>
          )}
          {saveButton}
        </Stack>
      }
    >
      <Stack spacing={2}>
        {processedAt ? (
          <Alert severity="success">
            This schedule was processed on {formatDateTime(processedAt)}. It can no longer be
            edited.
          </Alert>
        ) : (
          lock && <Alert severity="warning">{lock}</Alert>
        )}

        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 320px' },
            alignItems: 'start',
          }}
        >
          {/* The main job: pick the groups, or check them on the week. Sized to its rows. */}
          <Card sx={{ p: 0, overflow: 'hidden' }}>
            <Stack
              direction="row"
              useFlexGap
              sx={{
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                px: 2.5,
                py: 1.5,
                borderBottom: '1px solid',
                borderColor: 'divider',
              }}
            >
              <ToggleButtonGroup
                exclusive
                size="small"
                value={tab}
                aria-label="Show the courses or the week"
                onChange={setTab}
                sx={{
                  gap: 0.75,
                  '& .MuiToggleButton-root': { fontSize: '0.875rem', minHeight: 36, px: 2 },
                  '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover':
                    { bgcolor: 'grey.900', color: 'common.white', fontWeight: 600 },
                }}
              >
                <ToggleButton value="groups">Courses · {groupedOptions.length}</ToggleButton>
                <ToggleButton value="preview">Week preview · {selectedSlots.length}</ToggleButton>
              </ToggleButtonGroup>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                {readOnly
                  ? `The groups in the ${processedAt ? 'processed schedule' : 'draft'}.`
                  : 'Pick one group per session · full groups can\u2019t be picked'}
              </Typography>
            </Stack>

            {tab === 'preview' ? (
              selectedSlots.length ? (
                <Box sx={{ px: 2.5, py: 2 }}>
                  <WeeklySchedule items={selectedSlots.map(getSlotScheduleItem)} framed={false} />
                </Box>
              ) : (
                <EmptyState
                  icon={EventNoteRounded}
                  title="No groups picked yet"
                  description="Pick a lecture, tutorial or lab group under Courses, then check it on the week here."
                  sx={{ py: 4 }}
                />
              )
            ) : groupedOptions.length === 0 ? (
              <Box sx={{ p: 2.5 }}>
                <Alert severity="warning">
                  No published course groups are currently available for this student.
                </Alert>
              </Box>
            ) : (
              <>
                <CourseGroupsTable
                  courses={shownOptions}
                  selectedSlots={selectedSlots}
                  mandatoryIds={mandatoryIds}
                  readOnly={readOnly}
                  onChange={handleComponentSlotChange}
                />
                <Stack
                  direction="row"
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    px: 2.5,
                    py: 1,
                    minHeight: 52,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Courses {firstShown}–{lastShown} of {groupedOptions.length}
                  </Typography>
                  {coursePages > 1 && (
                    <Pagination
                      size="small"
                      count={coursePages}
                      page={currentCoursePage}
                      onChange={(_event, next) => setCoursePage(next)}
                    />
                  )}
                </Stack>
              </>
            )}
          </Card>

          {/* Where the draft stands, who it's for, and what it still lacks */}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1fr', lg: 'minmax(0, 1fr)' },
              alignItems: 'start',
            }}
          >
            <DraftSummaryCard
              totalCreditHours={totalCreditHours}
              allowance={allowance}
              overAllowance={overAllowance}
              mandatoryIncluded={mandatoryIncluded}
              mandatoryTotal={mandatoryCourses.length}
              sessionsPicked={selectedSlots.length}
              clashes={countClashes(selectedSlots)}
            />
            <Card sx={{ p: 2.5 }}>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
              >
                <Typography variant="h6" component="h2">
                  Student
                </Typography>
                {profile?.academicStanding && (
                  <StatusChip status={profile.academicStanding} size="small" />
                )}
              </Stack>
              <Typography sx={{ fontWeight: 600, mt: 1 }}>{student?.fullName ?? '—'}</Typography>
              <Typography
                variant="mono"
                component="p"
                sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}
              >
                {profile?.studentId} · {labelFor(profile?.major)} · semester{' '}
                {profile?.currentSemester ?? '—'}
              </Typography>
              {term && (
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  {labelFor(term.season)} {term.academicYear}
                </Typography>
              )}
              <PreferencesSummaryCard preference={preference} bare />
            </Card>
            <MandatoryCoursesCard
              courses={mandatoryCourses}
              selectedCourseIds={selectedCourseIds}
              readOnly={readOnly}
            />
          </Box>
        </Box>
      </Stack>
    </PageLayout>
  );
}
