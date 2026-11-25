// REQ-58
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Stack,
  Typography,
} from '@mui/material';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import { schedulesApi } from '../api.js';
import { advisorStudentsApi } from '../../advisorStudents/api.js';
import { useFetch } from '../../../hooks/useFetch.js';

import EligibleCoursesCard from '../components/advising/EligibleCoursesCard.jsx';
import ScheduleBuilder from '../components/advising/ScheduleBuilder';
import BachelorProjectCard from '../components/advising/BachelorProjectCard.jsx';
import { companionCounts } from '../components/advising/bachelorLimits.js';
import ErrorState from '../../../components/common/ErrorState.jsx';
import LoadingState from '../../../components/common/LoadingState.jsx';
import StatusChip from '../../../components/common/StatusChip.jsx';
import PageLayout from '../../../components/layout/PageLayout.jsx';
import { Facts, Panel, PanelTitle, PillTabs } from '../../../components/layout/surfaces.jsx';
import { ROLES } from '../../../constants/enums.js';
import { labelFor } from '../../../constants/labels.js';
import { useAuth } from '../../../hooks/useAuth.js';
import { useToast } from '../../../hooks/useToast.js';
import { formatDateTime } from '../../../utils/format.js';
import { preferenceLabel } from '../../preferences/preferenceLabels.js';

function sortPreferences(items = []) {
  return [...items].sort((a, b) => a.priority - b.priority);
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
  // the draft version those checks were worked out for: a newer draft means they are not in yet
  const [validatedVersion, setValidatedVersion] = useState(undefined);
  // The builder is the page; the student's details, preferences and the bachelor project sit
  // one tab away
  const [view, setView] = useState('builder');
  const [showEligible, setShowEligible] = useState(false);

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
      // Everything the page needs is asked for at once. The checks are asked for too, before
      // knowing whether there is a draft: without one they are simply not used
      const [scheduleResponse, optionsResponse, summaryResponse, checks] = await Promise.all([
        schedulesApi.advising(id),
        schedulesApi.advisingOptions(id),
        schedulesApi.advisingSummary(id),
        schedulesApi.advisingValidation(id).catch(() => null),
      ]);
      if (ticket !== latestLoad.current) return;
      const validationResponse = scheduleResponse.data?.schedule ? checks : null;

      loadedFor.current = id;
      setValidation(validationResponse?.data ?? null);
      setValidatedVersion(scheduleResponse.data?.schedule?.version);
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
      setValidatedVersion(scheduleResponse.data?.schedule?.version);
      setVersion(scheduleResponse.data?.schedule?.version);
      const existingItems = scheduleResponse.data?.schedule?.items ?? [];
      setSelectedSlotIds(
        existingItems.flatMap((item) => (item.slots ?? []).map((slot) => String(slot._id ?? slot))),
      );
      return scheduleResponse.data;
    } catch (requestError) {
      if (ticket === latestLoad.current) setError(requestError);
    }
    return null;
  }, [id]);

  // The builder shows a change the moment it is clicked and saves it behind the scenes.
  // `patchDraft` puts that expected draft on screen; `applyDraft` swaps in the server's answer to
  // the save (every save answers with the whole draft, so nothing is loaded a second time) and
  // fetches the checks without holding the page up.
  const currentId = useRef(id);
  useEffect(() => {
    currentId.current = id;
  }, [id]);
  const latestCheck = useRef(0);
  const patchDraft = useCallback((next) => setData(next), []);
  const applyDraft = useCallback(
    (fresh) => {
      // an answer that arrives after the advisor moved to another student is dropped
      if (currentId.current !== id || !fresh?.schedule) return;
      setData(fresh);
      setVersion(fresh.schedule.version);
      setSelectedSlotIds(
        (fresh.schedule.items ?? []).flatMap((item) =>
          (item.slots ?? []).map((slot) => String(slot._id ?? slot)),
        ),
      );
      const ticket = ++latestCheck.current;
      schedulesApi
        .advisingValidation(id)
        .then((response) => {
          if (ticket !== latestCheck.current || currentId.current !== id) return;
          setValidation(response.data ?? null);
          setValidatedVersion(fresh.schedule.version);
        })
        .catch(() => {});
    },
    [id],
  );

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

  // REQ-73: the limit is the allowance plus any active extra hours
  const extraHours = data?.creditHours?.extra ?? 0;
  const hourLimit = allowance === null ? null : allowance + extraHours;
  // REQ-60: with the project, at most 4 courses (2 core, 2 humanities)
  const bachelorCounts = companionCounts([...selectedCourses.values()]);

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

  async function handleCreateDraft() {
    setCreating(true);
    try {
      // the answer is the new draft itself: the page is not loaded a second time
      const response = await schedulesApi.createAdvisingDraft(id);
      toast.success('Draft schedule created');
      if (response.data?.schedule) applyDraft(response.data);
      else await loadPage();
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

  // Saving from this view rebuilds the draft from its groups and must-take courses, so another
  // course that has no group yet would be lost. Find one, to stop that save and say why.
  const unplacedOther =
    (data?.schedule?.items ?? [])
      .filter((item) => item.course && !(item.slots ?? []).length)
      .map((item) => item.course)
      .find((course) => !mandatoryIds.has(String(course._id))) ?? null;

  // REQ-74: an unfinished draft can be saved; the button wakes up once something changed
  const saveButton = hasDraft && !readOnly && !loading && !error && (
    <>
      {hasUnsavedChanges && <StatusChip status="PENDING" label="Unsaved changes" size="small" />}
      <Button
        variant="contained"
        onClick={handleSave}
        disabled={saving || !hasUnsavedChanges || Boolean(unplacedOther)}
        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
      >
        Save bachelor project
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
      // the header already carries the student picker and the view switch; search stays on Ctrl K
      showSearch={false}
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
            key={id}
            studentId={id}
            data={data}
            mandatoryCourses={mandatoryCourses}
            validation={validation}
            validationFresh={validatedVersion === data?.schedule?.version}
            onLocal={patchDraft}
            onSynced={applyDraft}
            hourLimit={hourLimit}
            readOnly={readOnly}
            onChanged={refreshDraft}
          />
        </Stack>
      ) : (
        // The student at a glance, on one screen. Courses and groups are changed in the Builder;
        // here only the bachelor project is chosen (REQ-60).
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) minmax(0, 1fr)' },
          }}
        >
          {(processedAt || lock) && (
            <Alert sx={{ gridColumn: '1 / -1' }} severity={processedAt ? 'success' : 'warning'}>
              {processedAt
                ? `This schedule was processed on ${formatDateTime(processedAt)}. It can no longer be edited.`
                : lock}
            </Alert>
          )}
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            <Panel>
              <PanelTitle>Student</PanelTitle>
              <Facts
                columns={4}
                items={[
                  { label: 'Name', value: student?.fullName },
                  { label: 'Student ID', value: profile?.studentId },
                  {
                    label: 'Major · semester',
                    value: `${labelFor(profile?.major)} · ${profile?.currentSemester ?? '—'}`,
                  },
                  {
                    label: 'Academic standing',
                    value: profile?.academicStanding ? (
                      <StatusChip status={profile.academicStanding} size="small" />
                    ) : (
                      '—'
                    ),
                  },
                  profile?.advisingReason && {
                    label: 'Why advising',
                    value: labelFor(profile.advisingReason),
                    span: 2,
                  },
                ]}
              />
            </Panel>

            {/* REQ-73: selected follows the draft; allowed and extra come from the server */}
            <Panel>
              <PanelTitle>Credit hours</PanelTitle>
              <Facts
                columns={4}
                items={[
                  { label: 'Selected', value: totalCreditHours },
                  { label: 'Allowed', value: allowance ?? '—' },
                  { label: 'Extra', value: extraHours },
                  {
                    label: 'Remaining',
                    value: hourLimit === null ? '—' : Math.max(0, hourLimit - totalCreditHours),
                  },
                ]}
              />
              <Typography sx={{ mt: 1.25, fontSize: 13, color: 'text.secondary' }}>
                {data?.creditHours?.isOnProbation
                  ? 'On probation: the allowance is reduced by 25%.'
                  : `Standard allowance for semester ${profile?.currentSemester ?? '—'}.`}{' '}
                Extra hours count once they are approved and paid or deferred.
              </Typography>
            </Panel>

            {/* REQ-58: what the student asked for */}
            <Panel>
              <PanelTitle>Scheduling preferences</PanelTitle>
              {!preference ? (
                <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                  None submitted. You can still build the schedule.
                </Typography>
              ) : (
                <>
                  <Stack direction="row" spacing={0.75} sx={{ flexWrap: 'wrap' }} useFlexGap>
                    {sortPreferences(preference.items).map((item) => (
                      <Chip
                        key={`${item.kind}-${item.value}-${item.priority}`}
                        size="small"
                        label={`#${item.priority} ${preferenceLabel(item)}`}
                      />
                    ))}
                  </Stack>
                  {preference.note && (
                    <Typography sx={{ mt: 1.25, fontSize: 14 }}>“{preference.note}”</Typography>
                  )}
                  <Typography sx={{ mt: 1.25, fontSize: 13, color: 'text.secondary' }}>
                    Updated {formatDateTime(preference.updatedAt)}. Preferences never override
                    mandatory courses, prerequisites, capacity, clashes or the hour limit.
                  </Typography>
                </>
              )}
            </Panel>
          </Stack>

          <Stack spacing={2} sx={{ minWidth: 0 }}>
            {/* REQ-61/63: read-only here; courses are added and removed in the Builder */}
            <Panel>
              <PanelTitle>Must-take courses</PanelTitle>
              {mandatoryCourses.length === 0 ? (
                <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
                  No failed or unattended courses to repeat.
                </Typography>
              ) : (
                mandatoryCourses.map((entry) => {
                  const included = selectedCourses.has(String(entry.course?._id));
                  return (
                    <Box
                      key={entry.course?._id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        py: 0.875,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, fontSize: 14 }}>
                          {entry.course?.code} · {entry.course?.name}
                        </Typography>
                        <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                          {labelFor(entry.status)} in {labelFor(entry.period)} {entry.academicYear}{' '}
                          · {entry.course?.creditHours ?? '—'} credit hours
                        </Typography>
                      </Box>
                      <StatusChip
                        status={included ? 'APPROVED' : 'PENDING'}
                        label={included ? 'In the schedule' : 'Not added yet'}
                        size="small"
                        sx={{ flexShrink: 0 }}
                      />
                    </Box>
                  );
                })
              )}
            </Panel>

            {/* REQ-60 */}
            <BachelorProjectCard
              eligibility={bachelorEligibility}
              season={bachelorSeason}
              onChange={setBachelorSeason}
              counts={bachelorCounts}
              readOnly={readOnly}
            />
            {/* the one thing saved from this view; it appears once the choice changes */}
            {hasUnsavedChanges && (
              <Box
                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}
              >
                {saveButton}
              </Box>
            )}
            {!readOnly && unplacedOther && hasUnsavedChanges && (
              <Alert severity="warning">
                {unplacedOther.code} has no groups yet. Place its groups in the Builder (or remove
                it) before saving the bachelor project, so the course is not dropped.
              </Alert>
            )}

            {/* REQ-70: the full list of what else the student may take, on request */}
            <Button variant="outlined" onClick={() => setShowEligible(true)}>
              See the courses this student may take
            </Button>
          </Stack>

          <Dialog
            open={showEligible}
            onClose={() => setShowEligible(false)}
            maxWidth="md"
            fullWidth
          >
            <DialogTitle>
              Courses {student?.fullName?.split(' ')[0] ?? 'the student'} may take
            </DialogTitle>
            <DialogContent>
              <EligibleCoursesCard studentId={id} draftCourseIds={selectedCourses} />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setShowEligible(false)}>Close</Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}
    </PageLayout>
  );
}
