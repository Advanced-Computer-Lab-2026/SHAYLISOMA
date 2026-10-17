// REQ-58
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControl,
  InputLabel,
  MenuItem,
  Pagination,
  Select,
  Stack,
  Typography,
} from '@mui/material';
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
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { ROLES } from '../../../constants/enums.js';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { Stagger, StaggerItem } from '../../../motion/index.js';
import { liquid, monoFamily, sessionTone } from '../../../theme/tokens.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';
import { preferenceLabel } from '../../preferences/preferenceLabels.js';

function sortPreferences(items = []) {
  return [...items].sort((a, b) => a.priority - b.priority);
}

const COURSES_PER_PAGE = 10;

// A glass pill inside a card (preferences, chosen groups)
const pill = {
  ...liquid.tile,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1,
  pl: 0.75,
  pr: 1.5,
  py: 0.625,
  borderRadius: 999,
  fontSize: '0.875rem',
  fontWeight: 500,
};

// A small glossy bead: the preference's priority, or a group's session colour
function Bead({ children, type }) {
  const tone = type ? sessionTone(type) : null;
  return (
    <Box
      component="span"
      sx={{
        minWidth: 24,
        height: 24,
        px: 0.75,
        borderRadius: 999,
        display: 'inline-grid',
        placeItems: 'center',
        fontFamily: monoFamily,
        fontSize: '0.75rem',
        fontWeight: 600,
        color: tone ? tone.fg : 'common.white',
        bgcolor: tone ? tone.bg : 'grey.900',
        backgroundImage: liquid.gloss,
        boxShadow: liquid.glossInset,
      }}
    >
      {children}
    </Box>
  );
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
              <Typography variant="h5" component="h2">
                Latest scheduling preferences
              </Typography>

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
                      <Box
                        key={`${item.kind}-${item.value}-${item.priority}`}
                        sx={pill}
                        aria-label={`Priority ${item.priority}: ${preferenceLabel(item)}`}
                      >
                        <Bead>{item.priority}</Bead>
                        {preferenceLabel(item)}
                      </Box>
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

        <Card>
          <CardContent>
            <Stack spacing={2.5}>
              <Box>
                <Typography variant="h5" component="h2">
                  {processedAt ? 'Processed schedule' : 'Draft schedule'}
                </Typography>
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                  {readOnly
                    ? `The groups in the ${processedAt ? 'processed schedule' : 'draft'}.`
                    : 'Pick the lecture, tutorial and lab group for each course. Full groups can’t be picked.'}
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
                <Stagger key={currentCoursePage} sx={{ display: 'grid', gap: 1.5 }}>
                  {shownOptions.map(({ course, slots }, index) => (
                    <StaggerItem
                      key={String(course?._id)}
                      index={index}
                      variant="drop"
                      sx={{ ...liquid.tile, p: 2.5, borderRadius: '20px' }}
                    >
                      <Stack spacing={2}>
                        <Box
                          sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 1.25,
                          }}
                        >
                          <Box sx={{ minWidth: 0, mr: 'auto' }}>
                            <Typography sx={{ fontSize: '1.0625rem', fontWeight: 600 }}>
                              {course?.name}
                            </Typography>
                            <Typography
                              variant="mono"
                              component="p"
                              sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}
                            >
                              {course?.code} · {course?.creditHours ?? '—'} credit hours
                            </Typography>
                          </Box>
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
                    </StaggerItem>
                  ))}
                </Stagger>
              )}

              {coursePages > 1 && (
                <Pagination
                  count={coursePages}
                  page={currentCoursePage}
                  onChange={(_event, next) => setCoursePage(next)}
                  sx={{ '& ul': { justifyContent: 'center' } }}
                />
              )}

              <Divider />

              <Box>
                <Typography variant="h6" component="h3">
                  Selected groups
                </Typography>

                {selectedSlots.length === 0 ? (
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem', mt: 0.5 }}>
                    No groups selected.
                  </Typography>
                ) : (
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mt: 1.25 }}>
                    {selectedSlots.map((slot) => (
                      <Box key={String(slot._id)} sx={pill}>
                        <Bead type={slot.type}>{slot.groupNumber}</Bead>
                        {slotShortLabel(slot)}
                      </Box>
                    ))}
                  </Stack>
                )}
              </Box>

              {saveButton && <Box>{saveButton}</Box>}
            </Stack>
          </CardContent>
        </Card>

        {selectedSlots.length > 0 && (
          <Box>
            <Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>
              Schedule preview
            </Typography>
            <WeeklySchedule items={selectedSlots.map(getSlotScheduleItem)} />
          </Box>
        )}
      </Stack>
    </PageLayout>
  );
}
