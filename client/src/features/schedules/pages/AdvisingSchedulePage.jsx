// REQ-58
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  MenuItem,
  TextField,
  Stack,
  Typography,
} from '@mui/material';
import EditCalendarRounded from '@mui/icons-material/EditCalendarRounded';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';
import { advisorStudentsApi } from '../../advisorStudents/api.js';
import { useFetch } from '../../../hooks/useFetch.js';

import WeeklySchedule from '../components/WeeklySchedule.jsx';
import MandatoryCoursesCard from '../components/advising/MandatoryCoursesCard.jsx';
import EligibleCoursesCard from '../components/advising/EligibleCoursesCard.jsx';
import CreditHoursSummary from '../components/advising/CreditHoursSummary.jsx';
import ScheduleBuilder from '../components/advising/ScheduleBuilder';
import BachelorProjectCard from '../components/advising/BachelorProjectCard.jsx';
import { companionCounts } from '../components/advising/bachelorLimits.js';
import DetailsCard from '../../../components/common/DetailsCard.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { Panel, PillTabs } from '../../../components/layout/surfaces.jsx';
import { ROLES } from '../../../constants/enums.js';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';
import { preferenceLabel } from '../../preferences/preferenceLabels.js';

function sortPreferences(items = []) {
  return [...items].sort((a, b) => a.priority - b.priority);
}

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
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // An advisor's own students, to jump from one builder to the next without going back to a list
  const myStudents = useFetch(
    () =>
      user?.role === ROLES.ADVISOR
        ? advisorStudentsApi.list({ advisor: user._id, limit: 100 })
        : { data: [] },
    [user?._id, user?.role],
  );

  const [data, setData] = useState(null);
  const [options, setOptions] = useState([]);
  const [mandatoryCourses, setMandatoryCourses] = useState([]);
  const [allowance, setAllowance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSlotIds, setSelectedSlotIds] = useState([]);
  // REQ-63: the mandatory courses ticked for the draft (they may not have groups yet)
  const [includedMandatoryIds, setIncludedMandatoryIds] = useState([]);
  // REQ-60: '' (no project), 'WINTER' or 'SPRING', and the student's eligibility (REQ-59)
  const [bachelorSeason, setBachelorSeason] = useState('');
  const [bachelorEligibility, setBachelorEligibility] = useState(null);
  const [version, setVersion] = useState(undefined);
  // REQ-79 (Person 8): the draft's validation issues, refreshed after every change
  const [validation, setValidation] = useState(null);
  // The builder is the page; the student's details, preferences and the bachelor project sit
  // one tab away
  const [view, setView] = useState('builder');

  // Each load gets a ticket; answers for an older load (another student, or a reload that was
  // overtaken) are ignored so one student's data can never show on another's page
  const latestLoad = useRef(0);
  const loadedFor = useRef(null); // the student whose data is on screen

  const loadPage = useCallback(async () => {
    const ticket = ++latestLoad.current;
    // Only the first load of a student shows the skeleton. A refresh after a change keeps the
    // builder on screen and swaps the new data in, so each step feels instant
    if (loadedFor.current !== id) setLoading(true);
    setError(null);
    try {
      const [scheduleResponse, optionsResponse, summaryResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
        schedulesApi.advisingSummary(id),
      ]);
      if (ticket !== latestLoad.current) return;
      const validationResponse = scheduleResponse.data?.schedule
        ? await schedulesApi.advisingValidation(id)
        : null;
      if (ticket !== latestLoad.current) return;

      loadedFor.current = id;
      setValidation(validationResponse?.data ?? null);
      setData(scheduleResponse.data);
      setOptions(optionsResponse.data?.slots ?? []);
      setMandatoryCourses(optionsResponse.data?.mandatoryCourses ?? []);
      setAllowance(optionsResponse.data?.creditHourAllowance ?? null);

      const existingItems = scheduleResponse.data?.schedule?.items ?? [];
      setSelectedSlotIds(
        existingItems.flatMap((item) => (item.slots ?? []).map((slot) => String(slot._id ?? slot))),
      );
      const mandatoryOnLoad = new Set(
        (optionsResponse.data?.mandatoryCourses ?? []).map((entry) => String(entry.course?._id)),
      );
      setIncludedMandatoryIds(
        existingItems
          .map((item) => String(item.course?._id ?? item.course))
          .filter((courseId) => mandatoryOnLoad.has(courseId)),
      );
      setVersion(scheduleResponse.data?.schedule?.version);
      setBachelorEligibility(summaryResponse.data?.bachelorProject ?? null);
      setBachelorSeason(scheduleResponse.data?.schedule?.bachelorProject?.season ?? '');
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      if (ticket === latestLoad.current) setError(requestError);
    } finally {
      if (ticket === latestLoad.current) setLoading(false);
    }
  }, [id]);

  // After a change in the builder only the draft and its checks can differ. The course list,
  // the published groups and the allowance stay as loaded, so those slower requests are not
  // repeated on every click
  const refreshDraft = useCallback(async () => {
    const ticket = ++latestLoad.current;
    try {
      const [scheduleResponse, validationResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingValidation(id).catch(() => null),
      ]);
      if (ticket !== latestLoad.current) return;
      setData(scheduleResponse.data);
      setValidation(validationResponse?.data ?? null);
      setVersion(scheduleResponse.data?.schedule?.version);
      const existingItems = scheduleResponse.data?.schedule?.items ?? [];
      setSelectedSlotIds(
        existingItems.flatMap((item) => (item.slots ?? []).map((slot) => String(slot._id ?? slot))),
      );
    } catch (requestError) {
      if (ticket === latestLoad.current) setError(requestError);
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
  // REQ-62: nothing is built until a staff member opens a draft for this term
  const hasDraft = Boolean(data?.schedule);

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

  // REQ-74: what the server has saved, so the page knows when there is something new to save
  const savedSlotIds = useMemo(
    () =>
      (data?.schedule?.items ?? []).flatMap((item) =>
        (item.slots ?? []).map((slot) => String(slot._id ?? slot)),
      ),
    [data?.schedule?.items],
  );
  const savedCourseIds = useMemo(
    () => (data?.schedule?.items ?? []).map((item) => String(item.course?._id ?? item.course)),
    [data?.schedule?.items],
  );
  const hasUnsavedChanges = useMemo(() => {
    const differs = (current, savedList) => {
      const saved = new Set(savedList);
      return current.length !== saved.size || current.some((value) => !saved.has(value));
    };
    // REQ-63: a ticked mandatory course without groups yet is a change too
    const savedMandatory = savedCourseIds.filter((courseId) =>
      mandatoryCourses.some((entry) => String(entry.course?._id) === courseId),
    );
    const savedSeason = data?.schedule?.bachelorProject?.season ?? '';
    return (
      differs(selectedSlotIds, savedSlotIds) ||
      differs(includedMandatoryIds, savedMandatory) ||
      bachelorSeason !== savedSeason // REQ-60
    );
  }, [
    savedSlotIds,
    selectedSlotIds,
    savedCourseIds,
    includedMandatoryIds,
    mandatoryCourses,
    bachelorSeason,
    data?.schedule?.bachelorProject,
  ]);

  // REQ-74: reloading or closing the tab would drop the unsaved picks, so the browser asks first
  useEffect(() => {
    if (!hasUnsavedChanges) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedChanges]);

  const selectedSlots = useMemo(
    () => slotPool.filter((slot) => selectedSlotIds.includes(String(slot._id))),
    [slotPool, selectedSlotIds],
  );

  const mandatoryIds = useMemo(
    () => new Set(mandatoryCourses.map((entry) => String(entry.course?._id))),
    [mandatoryCourses],
  );
  const includedMandatory = useMemo(() => new Set(includedMandatoryIds), [includedMandatoryIds]);

  // Every course in the draft: those with a picked group plus ticked mandatory ones (REQ-63)
  const selectedCourses = useMemo(() => {
    const courses = new Map(selectedSlots.map((slot) => [String(slot.course?._id), slot.course]));
    for (const entry of mandatoryCourses) {
      const courseId = String(entry.course?._id);
      if (includedMandatory.has(courseId) && !courses.has(courseId))
        courses.set(courseId, entry.course);
    }
    return courses;
  }, [selectedSlots, mandatoryCourses, includedMandatory]);

  const sumHours = (courses) =>
    courses.reduce((total, course) => total + Number(course?.creditHours ?? 0), 0);
  const totalCreditHours = sumHours([...selectedCourses.values()]);
  const mandatoryHours = sumHours(
    [...selectedCourses.entries()]
      .filter(([courseId]) => mandatoryIds.has(courseId))
      .map(([, course]) => course),
  );

  // REQ-73: the limit is the allowance plus any active extra hours
  const extraHours = data?.creditHours?.extra ?? 0;
  const hourLimit = allowance === null ? null : allowance + extraHours;
  // REQ-60: with the project, at most 4 courses (2 core, 2 humanities)
  const bachelorCounts = companionCounts([...selectedCourses.values()]);

  function handleMandatoryToggle(courseId, include) {
    setIncludedMandatoryIds((current) =>
      include ? [...new Set([...current, courseId])] : current.filter((id) => id !== courseId),
    );
    // Leaving a mandatory course out also drops the groups picked for it
    if (!include)
      setSelectedSlotIds((current) =>
        current.filter((slotId) => {
          const slot = slotPool.find((candidate) => String(candidate._id) === slotId);
          return String(slot?.course?._id) !== courseId;
        }),
      );
  }

  async function handleSave() {
    setSaving(true);

    try {
      const response = await schedulesApi.saveAdvising(id, {
        slotIds: selectedSlotIds,
        courseIds: includedMandatoryIds,
        bachelorProject: bachelorSeason ? { season: bachelorSeason } : null, // REQ-60
        ...(version !== undefined ? { version } : {}),
      });

      setVersion(response.data?.schedule?.version);
      toast.success('Draft saved. You can continue editing it later');
      // Reload so seat counts, the saved groups and the lock state match the server
      await loadPage();
    } catch (requestError) {
      // the http client rejects with an ApiError whose message is the server's reason
      toast.error(requestError?.message ?? 'Failed to save the advising schedule');
    } finally {
      setSaving(false);
    }
  }

  // REQ-62
  // REQ-71 (Person 8): add an eligible course to the draft; its groups are chosen next
  async function handleAddCourse(course) {
    try {
      const response = await schedulesApi.addAdvisingCourse(
        id,
        course._id,
        data?.schedule?.version,
      );
      toast.success(response.message ?? `${course.code} added`);
    } catch (requestError) {
      toast.error(requestError?.message ?? 'Failed to add the course');
    }
    await loadPage();
  }

  async function handleCreateDraft() {
    setCreating(true);
    try {
      await schedulesApi.createAdvisingDraft(id);
      toast.success('Draft schedule created');
      await loadPage();
    } catch (requestError) {
      toast.error(requestError?.message ?? 'Failed to create the draft schedule');
    } finally {
      setCreating(false);
    }
  }

  // Arriving from "Build a schedule" (?start=1): the draft is created straight away, so the
  // advisor lands in the builder and not on a page that asks for one more click
  const wantsStart = searchParams.get('start') === '1';
  useEffect(() => {
    if (!wantsStart || loading || error) return;
    setSearchParams({}, { replace: true });
    if (data?.schedule || data?.lock) return;
    const timeoutId = setTimeout(() => void handleCreateDraft(), 0);
    return () => clearTimeout(timeoutId);
    // runs once per arrival: the parameter is removed above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsStart, loading, error]);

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

  // REQ-74: an unfinished draft can be saved; the button wakes up once something changed
  const saveButton = hasDraft && !readOnly && !loading && !error && (
    <>
      {hasUnsavedChanges && <StatusChip status="PENDING" label="Unsaved changes" size="small" />}
      <Button
        variant="contained"
        onClick={handleSave}
        disabled={saving || !hasUnsavedChanges}
        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
      >
        Save draft
      </Button>
    </>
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

  return (
    <PageLayout
      title={
        hasDraft
          ? `${readOnly ? '' : 'Build '}${student?.fullName?.split(' ')[0] ?? 'the student'}’s schedule`
          : 'Advising schedule'
      }
      subtitle={[
        profile?.studentId,
        labelFor(profile?.major),
        profile?.currentSemester && `semester ${profile.currentSemester}`,
        term && `${labelFor(term.season)} ${term.academicYear}`,
        term?.advisingDeadline && `advising closes ${formatDateTime(term.advisingDeadline)}`,
      ]
        .filter(Boolean)
        .join(' · ')}
      breadcrumbs={breadcrumbs}
      actions={
        <>
          {(myStudents.data ?? []).length > 1 && (
            <TextField
              select
              size="small"
              value={(myStudents.data ?? []).some((s) => s._id === id) ? id : ''}
              onChange={(event) => navigate(`/advising-schedules/${event.target.value}?start=1`)}
              slotProps={{
                htmlInput: { 'aria-label': 'Switch student' },
                select: { displayEmpty: true },
              }}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="" disabled>
                Switch student
              </MenuItem>
              {(myStudents.data ?? []).map((s) => (
                <MenuItem key={s._id} value={s._id}>
                  {s.fullName} · {labelFor(s.studentProfile?.workflowStatus)}
                </MenuItem>
              ))}
            </TextField>
          )}
          {hasDraft && (
            <PillTabs
              label="View"
              value={view}
              onChange={setView}
              items={[
                { value: 'builder', label: 'Builder' },
                { value: 'details', label: 'Student and preferences' },
              ]}
              // drawn inside one track, so it reads as a switch between two views and the
              // selected one is not mistaken for a button
              sx={{
                p: '3px',
                borderRadius: 999,
                bgcolor: 'rgba(255,255,255,.6)',
                border: '1px solid rgba(255,255,255,.85)',
              }}
            />
          )}
          {view === 'details' && saveButton}
        </>
      }
    >
      {!hasDraft ? (
        // REQ-62: nothing to show yet, so the page is one card with the one action
        <Panel sx={{ maxWidth: 640 }}>
          <Typography sx={{ fontSize: 18, fontWeight: 600 }}>
            {student?.fullName ?? 'This student'} has no schedule yet
          </Typography>
          <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
            {lock ??
              `Start a draft for ${labelFor(term?.season)} ${term?.academicYear ?? ''}. The must-take courses come first; you then place each course's groups on the week.`}
          </Typography>
          {!lock && (
            <Button
              variant="contained"
              onClick={handleCreateDraft}
              disabled={creating}
              startIcon={creating ? <CircularProgress size={16} color="inherit" /> : null}
            >
              Create draft
            </Button>
          )}
        </Panel>
      ) : view === 'builder' ? (
        <Stack spacing={2}>
          {processedAt ? (
            <Alert severity="success">
              This schedule was processed on {formatDateTime(processedAt)}. It can no longer be
              edited.
            </Alert>
          ) : (
            lock && <Alert severity="warning">{lock}</Alert>
          )}
          <ScheduleBuilder
            studentId={id}
            data={data}
            mandatoryCourses={mandatoryCourses}
            validation={validation}
            hourLimit={hourLimit}
            readOnly={readOnly}
            onChanged={refreshDraft}
          />
        </Stack>
      ) : (
        <Stack spacing={2.5}>
          {term && (
            <Alert severity="info">
              {labelFor(term.season)} {term.academicYear}
              {term.advisingDeadline
                ? ` · Advising deadline: ${formatDateTime(term.advisingDeadline)}`
                : ''}
            </Alert>
          )}

          {processedAt ? (
            <Alert severity="success">
              This schedule was processed on {formatDateTime(processedAt)}. It can no longer be
              edited.
            </Alert>
          ) : (
            lock && <Alert severity="warning">{lock}</Alert>
          )}

          <DetailsCard
            title="Student"
            columns={2}
            items={[
              { label: 'Name', value: student?.fullName },
              { label: 'Student ID', value: profile?.studentId },
              { label: 'Major', value: labelFor(profile?.major) },
              { label: 'Semester', value: profile?.currentSemester },
              {
                label: 'Academic standing',
                value: profile?.academicStanding ? (
                  <StatusChip status={profile.academicStanding} size="small" />
                ) : (
                  '—'
                ),
              },
            ]}
          />

          <MandatoryCoursesCard
            courses={mandatoryCourses}
            includedIds={includedMandatory}
            onToggle={handleMandatoryToggle}
            mandatoryHours={mandatoryHours}
            allowance={hourLimit}
            readOnly={readOnly || !hasDraft}
          />

          {/* REQ-70: what else this student may take; "In draft" follows the picks live */}
          <EligibleCoursesCard
            studentId={id}
            draftCourseIds={selectedCourses}
            onAdd={hasDraft && !readOnly ? handleAddCourse : undefined}
          />

          {hasDraft && (
            // REQ-60
            <BachelorProjectCard
              eligibility={bachelorEligibility}
              season={bachelorSeason}
              onChange={setBachelorSeason}
              counts={bachelorCounts}
              readOnly={readOnly}
            />
          )}

          <Card>
            <CardContent>
              <Stack spacing={2}>
                <Typography variant="h6">Latest scheduling preferences</Typography>

                {!preference ? (
                  <Alert severity="info">
                    This student has not submitted any scheduling preferences. You can still create
                    a schedule.
                  </Alert>
                ) : (
                  <>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      Last updated: {formatDateTime(preference.updatedAt)}
                    </Typography>

                    {preference.note && (
                      <Alert severity="info">
                        <strong>Student note:</strong> {preference.note}
                      </Alert>
                    )}

                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }} useFlexGap>
                      {sortPreferences(preference.items).map((item) => (
                        <Chip
                          key={`${item.kind}-${item.value}-${item.priority}`}
                          label={`#${item.priority} ${preferenceLabel(item)}`}
                        />
                      ))}
                    </Stack>

                    <Alert severity="warning">
                      Student preferences are preferences only. They do not override mandatory
                      courses, prerequisites, offerings, capacity, clashes, credit-hour limits, or
                      approved extra-hour rules.
                    </Alert>
                  </>
                )}
              </Stack>
            </CardContent>
          </Card>

          {hasDraft && (
            // REQ-73: selected follows the picks live; allowed and extra come from the server
            <CreditHoursSummary
              selected={totalCreditHours}
              allowed={allowance}
              extra={extraHours}
              isOnProbation={data?.creditHours?.isOnProbation}
              semester={profile?.currentSemester}
            />
          )}

          {!hasDraft ? (
            // REQ-62: open an empty draft first; the preferences above stay in view while it's built
            <Card>
              <EmptyState
                icon={EditCalendarRounded}
                title="No draft schedule yet"
                description={
                  lock
                    ? lock
                    : `Create an open draft for ${labelFor(term?.season)} ${term?.academicYear ?? ''}, then add the mandatory courses first. Preferences are optional.`
                }
                action={
                  !lock && (
                    <Button
                      variant="contained"
                      onClick={handleCreateDraft}
                      disabled={creating}
                      startIcon={creating ? <CircularProgress size={16} color="inherit" /> : null}
                    >
                      Create draft
                    </Button>
                  )
                }
              />
            </Card>
          ) : null}

          {selectedSlots.length > 0 && (
            <Box>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Schedule preview
              </Typography>
              <WeeklySchedule items={selectedSlots.map(getSlotScheduleItem)} />
            </Box>
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
