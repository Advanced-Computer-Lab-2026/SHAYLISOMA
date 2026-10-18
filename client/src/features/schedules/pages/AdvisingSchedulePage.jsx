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
import DetailsCard from '../../../components/common/DetailsCard.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { ROLES } from '../../../constants/enums.js';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { gradient, liquid, tones } from '../../../theme/tokens.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';

const COURSES_PER_PAGE = 10;

// A smaller second line under a summary value (the student ID, the term)
const secondaryLine = {
  display: 'block',
  fontSize: '0.8125rem !important',
  fontWeight: 500,
  color: 'text.secondary',
};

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

  // Long course lists page 10 at a time; the page stays valid when the list shrinks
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

  return (
    <PageLayout
      title="Advising schedule"
      subtitle={`${processedAt ? 'The processed schedule' : readOnly ? 'The draft schedule' : 'Create or update the draft schedule'} for ${
        student?.fullName ?? 'this student'
      }.`}
      breadcrumbs={breadcrumbs}
      actions={saveButton}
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

        {/* One summary row: who, where they stand, the credit hours picked, the deadline */}
        <DetailsCard
          columns={4}
          sx={{
            '& dl': { gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' } },
          }}
          items={[
            {
              label: 'Student',
              value: (
                <>
                  {student?.fullName ?? '—'}
                  <Typography component="span" variant="mono" sx={secondaryLine}>
                    {profile?.studentId}
                  </Typography>
                </>
              ),
            },
            {
              label: 'Major and semester',
              value: (
                <>
                  {labelFor(profile?.major)} · Semester {profile?.currentSemester ?? '—'}
                  {profile?.academicStanding && (
                    <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
                      <StatusChip status={profile.academicStanding} size="small" />
                    </Box>
                  )}
                </>
              ),
            },
            {
              label: 'Credit hours',
              value: (
                <>
                  <Box component="span" sx={{ color: overAllowance ? 'error.main' : 'inherit' }}>
                    {totalCreditHours}
                  </Box>
                  {allowance !== null && (
                    <>
                      <Box
                        component="span"
                        sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.9375rem' }}
                      >
                        {` of ${allowance} allowed`}
                      </Box>
                      <Box
                        component="span"
                        role="progressbar"
                        aria-label="Selected credit hours"
                        aria-valuemin={0}
                        aria-valuemax={allowance}
                        aria-valuenow={totalCreditHours}
                        sx={{
                          ...liquid.groove,
                          display: 'block',
                          mt: 0.75,
                          height: 6,
                          borderRadius: 999,
                          overflow: 'hidden',
                        }}
                      >
                        <Box
                          component="span"
                          sx={{
                            display: 'block',
                            height: '100%',
                            width: `${allowance ? Math.min(100, (totalCreditHours / allowance) * 100) : 0}%`,
                            borderRadius: 999,
                            background: overAllowance ? tones.red.solid : gradient.progress,
                            transition: 'width 300ms ease',
                          }}
                        />
                      </Box>
                    </>
                  )}
                </>
              ),
            },
            {
              label: 'Advising deadline',
              value: (
                <>
                  {term?.advisingDeadline ? formatDateTime(term.advisingDeadline) : '—'}
                  {term && (
                    <Typography component="span" sx={secondaryLine}>
                      {labelFor(term.season)} {term.academicYear}
                    </Typography>
                  )}
                </>
              ),
            },
          ]}
        />

        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 1fr) 340px' },
            alignItems: 'start',
          }}
        >
          {/* The main job: pick the groups, or check them on the week */}
          <Card sx={{ p: { xs: 2, md: 3 } }}>
            <Stack
              direction="row"
              useFlexGap
              sx={{
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                mb: 2,
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" component="h2">
                  {processedAt ? 'Processed schedule' : 'Draft schedule'}
                </Typography>
                <Typography sx={{ color: 'text.secondary', mt: 0.25, fontSize: '0.875rem' }}>
                  {readOnly
                    ? `The groups in the ${processedAt ? 'processed schedule' : 'draft'}.`
                    : 'Pick the lecture, tutorial and lab group for each course. Full groups can’t be picked.'}
                </Typography>
              </Box>
              <ToggleButtonGroup
                exclusive
                size="small"
                value={tab}
                aria-label="Show the courses or the week"
                onChange={setTab}
              >
                <ToggleButton value="groups">Courses · {groupedOptions.length}</ToggleButton>
                <ToggleButton value="preview">Week preview · {selectedSlots.length}</ToggleButton>
              </ToggleButtonGroup>
            </Stack>

            {tab === 'preview' ? (
              selectedSlots.length ? (
                <WeeklySchedule items={selectedSlots.map(getSlotScheduleItem)} framed={false} />
              ) : (
                <EmptyState
                  icon={EventNoteRounded}
                  title="No groups picked yet"
                  description="Pick a lecture, tutorial or lab group under Courses, then check it on the week here."
                  sx={{ py: 3 }}
                />
              )
            ) : groupedOptions.length === 0 ? (
              <Alert severity="warning">
                No published course groups are currently available for this student.
              </Alert>
            ) : (
              <>
                <CourseGroupsTable
                  courses={shownOptions}
                  selectedSlots={selectedSlots}
                  mandatoryIds={mandatoryIds}
                  readOnly={readOnly}
                  onChange={handleComponentSlotChange}
                />
                {coursePages > 1 && (
                  <Pagination
                    count={coursePages}
                    page={currentCoursePage}
                    onChange={(_event, next) => setCoursePage(next)}
                    sx={{ mt: 2, '& ul': { justifyContent: 'center' } }}
                  />
                )}
              </>
            )}
          </Card>

          {/* What the draft must hold and what the student asked for, beside it */}
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '1fr 1fr', lg: 'minmax(0, 1fr)' },
              alignItems: 'start',
            }}
          >
            <MandatoryCoursesCard
              courses={mandatoryCourses}
              selectedCourseIds={selectedCourseIds}
              readOnly={readOnly}
            />
            <PreferencesSummaryCard preference={preference} />
          </Box>
        </Box>
      </Stack>
    </PageLayout>
  );
}
