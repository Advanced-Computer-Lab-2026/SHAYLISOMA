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

  const [data, setData] = useState(null);
  const [options, setOptions] = useState([]);
  const [mandatoryCourses, setMandatoryCourses] = useState([]);
  const [allowance, setAllowance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [selectedSlotIds, setSelectedSlotIds] = useState([]);
  const [version, setVersion] = useState(undefined);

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
  const hasUnsavedChanges = useMemo(() => {
    const saved = new Set(savedSlotIds);
    return (
      selectedSlotIds.length !== saved.size || selectedSlotIds.some((slotId) => !saved.has(slotId))
    );
  }, [savedSlotIds, selectedSlotIds]);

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
          selectedCourseIds={selectedCourseIds}
          readOnly={readOnly}
        />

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

                <Alert
                  severity={allowance !== null && totalCreditHours > allowance ? 'warning' : 'info'}
                >
                  Selected credit hours: <strong>{totalCreditHours}</strong>
                  {allowance !== null && <> of {allowance} allowed</>}
                </Alert>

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
                          const selectedSlot = selectedSlots.find(
                            (slot) =>
                              String(slot.course?._id) === String(course?._id) &&
                              slot.type === componentType,
                          );
                          const labelId = `group-${course?._id}-${componentType}`;

                          return (
                            <FormControl key={labelId} fullWidth disabled={readOnly}>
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
