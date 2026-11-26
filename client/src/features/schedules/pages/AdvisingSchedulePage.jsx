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
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from '@mui/material';
import EditCalendarRounded from '@mui/icons-material/EditCalendarRounded';
import { useParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';

import WeeklySchedule from '../components/WeeklySchedule.jsx';
import MandatoryCoursesCard from '../components/advising/MandatoryCoursesCard.jsx';
import EligibleCoursesCard from '../components/advising/EligibleCoursesCard.jsx';
import CreditHoursSummary from '../components/advising/CreditHoursSummary.jsx';
import BachelorProjectCard from '../components/advising/BachelorProjectCard.jsx';
import { BACHELOR_LIMITS, companionCounts } from '../components/advising/bachelorLimits.js';
import {
  componentOrder,
  isFull,
  slotOptionLabel,
  slotShortLabel,
} from '../components/advising/slotOptions.js';
import DetailsCard from '../../../components/common/DetailsCard.jsx';
import EmptyState from '../../../components/common/EmptyState.jsx';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { COURSE_TYPES, ROLES } from '../../../constants/enums.js';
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

  // Each load gets a ticket; answers for an older load (another student, or a reload that was
  // overtaken) are ignored so one student's data can never show on another's page
  const latestLoad = useRef(0);

  const loadPage = useCallback(async () => {
    const ticket = ++latestLoad.current;
    setLoading(true);
    setError(null);
    try {
      const [scheduleResponse, optionsResponse, summaryResponse] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
        schedulesApi.advisingSummary(id),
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

  // REQ-63: other courses wait until every mandatory course offered this term is ticked, and
  // until the mandatory courses leave some of the allowance (more needs approved extra hours)
  const missingMandatory = mandatoryCourses.filter(
    (entry) => entry.offered && !includedMandatory.has(String(entry.course?._id)),
  );
  // REQ-73: the limit is the allowance plus any active extra hours
  const extraHours = data?.creditHours?.extra ?? 0;
  const hourLimit = allowance === null ? null : allowance + extraHours;
  const remainingHours = hourLimit === null ? null : hourLimit - totalCreditHours;

  const otherCoursesLock =
    missingMandatory.length > 0
      ? `Select the mandatory courses first (${missingMandatory
          .map((entry) => entry.course?.code)
          .join(', ')}). Other courses can be added after them.`
      : hourLimit !== null && mandatoryHours >= hourLimit
        ? `Mandatory courses use all ${hourLimit} allowed credit hours. Other courses need approved extra hours.`
        : null;

  // REQ-60: with the project, at most 4 courses (2 core, 2 humanities)
  const bachelorCounts = companionCounts([...selectedCourses.values()]);
  const bachelorFull = (course) =>
    Boolean(bachelorSeason) &&
    (bachelorCounts.total >= BACHELOR_LIMITS.total ||
      (course?.type === COURSE_TYPES.HUMA
        ? bachelorCounts.humanities >= BACHELOR_LIMITS.humanities
        : bachelorCounts.core >= BACHELOR_LIMITS.core));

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

  function getSlotsForComponent(slots, type) {
    return slots
      .filter((slot) => slot.type === type)
      .sort((a, b) => Number(a.groupNumber ?? 0) - Number(b.groupNumber ?? 0));
  }

  function getComponentTypes(slots) {
    return [...new Set(slots.map((slot) => slot.type).filter(Boolean))].sort(
      (a, b) => componentOrder(a) - componentOrder(b),
    );
  }

  function handleComponentSlotChange(courseId, componentType, slotId) {
    // REQ-63: picking a group of a mandatory course includes that course
    if (slotId && mandatoryIds.has(String(courseId))) handleMandatoryToggle(String(courseId), true);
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
      title="Advising schedule"
      subtitle={`${processedAt ? 'The processed schedule' : readOnly ? 'The draft schedule' : 'Create or update the draft schedule'} for ${
        student?.fullName ?? 'this student'
      }.`}
      breadcrumbs={breadcrumbs}
      actions={saveButton}
    >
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
        <EligibleCoursesCard studentId={id} draftCourseIds={selectedCourses} />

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
                  This student has not submitted any scheduling preferences. You can still create a
                  schedule.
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
        ) : (
          <Card>
            <CardContent>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="h6">
                    {processedAt ? 'Processed schedule' : 'Draft schedule'}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                    {readOnly
                      ? `The groups in the ${processedAt ? 'processed schedule' : 'draft'}.`
                      : 'Pick the lecture, tutorial and lab group for each course. Full groups can’t be picked. You can save an unfinished draft and continue later.'}
                  </Typography>
                </Box>

                {/* REQ-73: repeated next to the group pickers, which can be far down the page */}
                <Alert
                  severity={remainingHours !== null && remainingHours < 0 ? 'warning' : 'info'}
                >
                  Selected credit hours: <strong>{totalCreditHours}</strong>
                  {hourLimit !== null && (
                    <>
                      {' '}
                      of {hourLimit} ·{' '}
                      {remainingHours < 0 ? (
                        <>
                          over by <strong>{-remainingHours}</strong>
                        </>
                      ) : (
                        <>
                          <strong>{remainingHours}</strong> remaining
                        </>
                      )}
                    </>
                  )}
                </Alert>

                {!readOnly && otherCoursesLock && <Alert severity="info">{otherCoursesLock}</Alert>}

                {groupedOptions.length === 0 ? (
                  <Alert severity="warning">
                    No published course groups are currently available for this student.
                  </Alert>
                ) : (
                  groupedOptions.map(({ course, slots }) => (
                    <Paper key={String(course?._id)} variant="outlined" sx={{ p: 2 }}>
                      <Stack spacing={2}>
                        <Box
                          sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 1,
                          }}
                        >
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            {course?.code} · {course?.name}
                          </Typography>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {course?.creditHours ?? '—'} credit hours
                          </Typography>
                          {mandatoryIds.has(String(course?._id)) && (
                            <StatusChip status="PENDING" label="Mandatory" size="small" />
                          )}
                        </Box>

                        {getComponentTypes(slots).map((componentType) => {
                          const componentSlots = getSlotsForComponent(slots, componentType);
                          // REQ-63: a course already in the draft stays editable (or removable)
                          const inDraft = selectedCourses.has(String(course?._id));
                          const locked =
                            (Boolean(otherCoursesLock) &&
                              !mandatoryIds.has(String(course?._id)) &&
                              !inDraft) ||
                            // REQ-60: no new course past the project's limits
                            (!inDraft && bachelorFull(course));
                          const selectedSlot = selectedSlots.find(
                            (slot) =>
                              String(slot.course?._id) === String(course?._id) &&
                              slot.type === componentType,
                          );
                          const labelId = `group-${course?._id}-${componentType}`;

                          return (
                            <FormControl key={labelId} fullWidth disabled={readOnly || locked}>
                              <InputLabel id={labelId}>{labelFor(componentType)}</InputLabel>
                              <Select
                                labelId={labelId}
                                label={labelFor(componentType)}
                                value={selectedSlot ? String(selectedSlot._id) : ''}
                                onChange={(event) =>
                                  handleComponentSlotChange(
                                    course?._id,
                                    componentType,
                                    event.target.value,
                                  )
                                }
                              >
                                <MenuItem value="">
                                  <em>Do not include</em>
                                </MenuItem>
                                {componentSlots.map((slot) => (
                                  <MenuItem
                                    key={String(slot._id)}
                                    value={String(slot._id)}
                                    // a full group can't be added, but one already chosen stays shown
                                    disabled={isFull(slot) && slot._id !== selectedSlot?._id}
                                    sx={{ whiteSpace: 'normal' }}
                                  >
                                    {slotOptionLabel(slot)}
                                  </MenuItem>
                                ))}
                              </Select>
                            </FormControl>
                          );
                        })}
                      </Stack>
                    </Paper>
                  ))
                )}

                <Divider />

                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                    Selected groups
                  </Typography>

                  {selectedSlots.length === 0 ? (
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      No groups selected.
                    </Typography>
                  ) : (
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1 }}>
                      {selectedSlots.map((slot) => (
                        <Chip
                          key={String(slot._id)}
                          label={slotShortLabel(slot)}
                          variant="outlined"
                        />
                      ))}
                    </Stack>
                  )}
                </Box>

                {saveButton && (
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                    {saveButton}
                  </Stack>
                )}
              </Stack>
            </CardContent>
          </Card>
        )}

        {selectedSlots.length > 0 && (
          <Box>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Schedule preview
            </Typography>
            <WeeklySchedule items={selectedSlots.map(getSlotScheduleItem)} />
          </Box>
        )}
      </Stack>
    </PageLayout>
  );
}
