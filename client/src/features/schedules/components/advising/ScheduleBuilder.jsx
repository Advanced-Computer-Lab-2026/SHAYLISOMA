// Owner: Person 8 — the advisor's schedule builder (approved design "Advisor · Build a schedule").
// One screen, three steps: 1 the courses (must-take first), 2 the week, where the chosen course's
// open groups are placed by click or drag, 3 the checks and the send / process / reopen action.
// Every change is one request and is saved straight away, with the seat moving atomically:
// REQ-71/72 add and remove a course, REQ-75 a course's groups, REQ-76–78 choose, change and
// remove a group, REQ-79 validation, REQ-80–82 ready, process, reopen.
import AddRounded from '@mui/icons-material/AddRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import TimerOffRounded from '@mui/icons-material/TimerOffRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { useCallback, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../components/common/FormDialog';
import StatusChip from '../../../../components/common/StatusChip';
import { InkPanel, Panel, PillTabs, Progress } from '../../../../components/layout/surfaces';
import { DAY_SLOTS } from '../../../../constants/app';
import { PREFERENCE_KINDS, ROLES } from '../../../../constants/enums';
import { labelFor } from '../../../../constants/labels';
import { useAuth } from '../../../../hooks/useAuth';
import { useFetch } from '../../../../hooks/useFetch';
import { useToast } from '../../../../hooks/useToast';
import { MotionBox, spring } from '../../../../motion';
import {
  displayFamily,
  layout,
  monoFamily,
  palette,
  sessionTone,
  tones,
} from '../../../../theme/tokens';
import { schedulesApi } from '../../api';
import { minutesFromTime, scheduleDays } from '../../scheduleCalendar';
import BachelorProjectCard from './BachelorProjectCard';
import { companionCounts } from './bachelorLimits';
import EligibleCoursesCard from './EligibleCoursesCard';
import StudentPreferences from './StudentPreferences';

const COMPONENTS = [
  ['LECTURE', 'lectureHours'],
  ['TUTORIAL', 'tutorialHours'],
  ['LAB', 'labHours'],
];
const requiredTypes = (course) =>
  COMPONENTS.filter(([, field]) => (course?.[field] ?? 0) > 0).map(([type]) => type);

const EDITABLE = ['NOT_STARTED', 'DRAFT', 'REOPENED'];
const PROCESSABLE = [
  'READY_FOR_STUDENT_REVIEW',
  'READY_TO_PROCESS',
  'DEFERRED_TO_NEXT_INSTALLMENT',
];
// REQ-81: what processing is waiting for in each blocked status
const WAITING_FOR = {
  CHANGE_REQUEST_PENDING: 'A slot-change request is pending. Decide it before processing.',
  PENDING_APPROVAL: 'A request is waiting for coordinator approval.',
  AWAITING_PAYMENT_CHOICE: 'The student hasn’t chosen how to pay for the extra hours yet.',
};
const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th'];
const hairline = '1px solid rgba(17,17,17,.07)';

// The period (column) a meeting falls in: the standard slot that starts closest to it
function periodOf(meeting) {
  const start = minutesFromTime(meeting.startTime);
  let best = 0;
  DAY_SLOTS.forEach((slot, index) => {
    if (
      Math.abs(minutesFromTime(slot.startTime) - start) <
      Math.abs(minutesFromTime(DAY_SLOTS[best].startTime) - start)
    )
      best = index;
  });
  return best;
}
const cellKey = (day, period) => `${day}-${period}`;
const shortDay = (day) => labelFor(day).slice(0, 3);

function StepTitle({ step, children, end, dark = false }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 30 }}>
      <Box
        aria-hidden
        sx={{
          width: 22,
          height: 22,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          fontFamily: displayFamily,
          fontSize: 12,
          fontWeight: 600,
          bgcolor: dark ? '#FFFFFF' : palette.ink[900],
          color: dark ? palette.ink[900] : '#FFFFFF',
        }}
      >
        {step}
      </Box>
      <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600, whiteSpace: 'nowrap' }}>
        {children}
      </Typography>
      <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        {end}
      </Box>
    </Box>
  );
}

// One small square per session the course needs: filled once its group is placed
function SessionDots({ course, slots }) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', gap: '3px' }} aria-hidden>
      {requiredTypes(course).map((type) => {
        const placed = slots.some((slot) => slot?.type === type);
        return (
          <Box
            key={type}
            component="span"
            sx={{
              width: 9,
              height: 9,
              borderRadius: '3px',
              ...(placed
                ? { bgcolor: sessionTone(type).bg }
                : { boxShadow: 'inset 0 0 0 1.5px rgba(17,17,17,.35)' }),
            }}
          />
        );
      })}
    </Box>
  );
}

function CheckRow({ ok, children, value }) {
  return (
    <Box
      sx={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        gap: 1.25,
        py: 1,
        minHeight: 38,
        fontSize: 13,
        borderTop: '1px solid rgba(255,255,255,.1)',
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: 18,
          height: 18,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          color: palette.ink[900],
          bgcolor: ok ? '#30D158' : palette.ember[500],
        }}
      >
        {ok ? (
          <CheckRounded sx={{ fontSize: 13 }} />
        ) : (
          <PriorityHighRounded sx={{ fontSize: 13 }} />
        )}
      </Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        {children}
      </Box>
      {value && (
        <Box component="b" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
          {value}
        </Box>
      )}
    </Box>
  );
}

export default function ScheduleBuilder({
  studentId,
  data,
  mandatoryCourses = [],
  validation,
  hourLimit,
  readOnly,
  onChanged,
  bachelorEligibility = null, // REQ-59/60
}) {
  const toast = useToast();
  const { user } = useAuth();
  const schedule = data?.schedule;
  const version = schedule?.version;
  const status = data?.student?.studentProfile?.workflowStatus;
  const firstName = data?.student?.fullName?.split(' ')[0] ?? 'the student';
  const processed = Boolean(schedule?.processedAt);
  const items = useMemo(
    () => (schedule?.items ?? []).filter((item) => item.course),
    [schedule?.items],
  );

  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState(null); // { courseId, type } chosen by hand
  const [dragging, setDragging] = useState(null); // group id being dragged
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null); // course
  const [dialog, setDialog] = useState(null); // 'ready' | 'process' | 'reopen'
  const [reason, setReason] = useState('');

  // ---- step 1: the courses, must-take first (REQ-61/63) ----
  const mandatoryIds = useMemo(
    () => new Set(mandatoryCourses.map((entry) => String(entry.course?._id))),
    [mandatoryCourses],
  );
  const inDraft = useMemo(() => new Set(items.map((item) => String(item.course._id))), [items]);
  const mustTake = mandatoryCourses.filter((entry) => entry.course);
  const missingMustTake = mustTake.filter(
    (entry) => entry.offered !== false && !inDraft.has(String(entry.course._id)),
  );
  const otherItems = items.filter((item) => !mandatoryIds.has(String(item.course._id)));
  // REQ-63: must-take courses consume the allowance first; once they use all of it, nothing else
  // fits without approved extra hours (hourLimit already includes active extra hours)
  const mustTakeHours = items
    .filter((item) => mandatoryIds.has(String(item.course._id)))
    .reduce((total, item) => total + Number(item.course.creditHours ?? 0), 0);
  const mustTakeFillsAllowance =
    typeof hourLimit === 'number' && hourLimit > 0 && mustTakeHours >= hourLimit;
  // REQ-70/71: why eligible courses can be viewed but not added right now
  const addBlockedReason = readOnly
    ? 'This schedule is read-only, so courses can’t be added now.'
    : missingMustTake.length
      ? `Add the must-take courses first (${missingMustTake.map((entry) => entry.course.code).join(', ')}).`
      : null;
  const toPlace = (item) =>
    requiredTypes(item.course).filter((type) => !item.slots.some((slot) => slot?.type === type));
  const groupsLeft = items.reduce((total, item) => total + toPlace(item).length, 0);

  // The course being worked on: the one picked by hand, else the first with a group to place
  const fallback = items.find((item) => toPlace(item).length);
  const activeItem =
    items.find((item) => String(item.course._id) === picked?.courseId) ?? fallback ?? null;
  const activeTypes = activeItem ? requiredTypes(activeItem.course) : [];
  const activeType =
    (picked?.courseId === String(activeItem?.course._id) && activeTypes.includes(picked?.type)
      ? picked.type
      : null) ?? (activeItem ? (toPlace(activeItem)[0] ?? activeTypes[0]) : null);
  const activeId = activeItem ? String(activeItem.course._id) : null;

  // REQ-75: the active course's groups, refreshed after every saved change
  const slots = useFetch(
    () => (activeId ? schedulesApi.advisingCourseSlots(studentId, activeId) : { data: null }),
    [studentId, activeId, version],
  );
  const component = slots.data?.components?.find((entry) => entry.type === activeType);
  const groups = useMemo(() => component?.groups ?? [], [component]);
  const assigned = activeItem?.slots.find((slot) => slot?.type === activeType) ?? null;

  // ---- what the student asked for (REQ-58): days off are hatched, the best fit avoids them ----
  const preferenceItems = useMemo(() => data?.preference?.items ?? [], [data?.preference]);
  const daysOff = useMemo(
    () =>
      new Set(
        preferenceItems
          .filter((item) =>
            [PREFERENCE_KINDS.AVOIDED_DAY, PREFERENCE_KINDS.DAY_OFF].includes(item.kind),
          )
          .map((item) => String(item.value).toUpperCase()),
      ),
    [preferenceItems],
  );
  const preferredDays = useMemo(
    () =>
      new Set(
        preferenceItems
          .filter((item) => item.kind === PREFERENCE_KINDS.PREFERRED_DAY)
          .map((item) => String(item.value).toUpperCase()),
      ),
    [preferenceItems],
  );
  // REQ-62: the periods (columns) that overlap a preferred or avoided time range ("HH:mm-HH:mm"),
  // each with the ranges that caused it, for the column marks and their tooltips
  const timePeriods = useCallback(
    (kind) => {
      const periods = new Map();
      for (const item of preferenceItems.filter((entry) => entry.kind === kind)) {
        const [start, end] = String(item.value).split('-');
        if (!start || !end) continue;
        DAY_SLOTS.forEach((slot, index) => {
          if (slot.startTime < end && start < slot.endTime)
            periods.set(index, [...(periods.get(index) ?? []), item.value.replace('-', '–')]);
        });
      }
      return periods;
    },
    [preferenceItems],
  );
  const avoidedPeriods = useMemo(() => timePeriods(PREFERENCE_KINDS.AVOIDED_TIME), [timePeriods]);
  const preferredPeriods = useMemo(
    () => timePeriods(PREFERENCE_KINDS.PREFERRED_TIME),
    [timePeriods],
  );
  const open = (group) => !group.full && !group.clashesWith && !group.held;
  // Lower is better: not on a day off or at an avoided time, on a preferred day or time,
  // earlier in the day, more seats
  const fitScore = (group) =>
    (group.meetings ?? []).reduce(
      (score, meeting) =>
        score +
        (daysOff.has(meeting.day) ? 100 : 0) +
        (avoidedPeriods.has(periodOf(meeting)) ? 50 : 0) -
        (preferredDays.has(meeting.day) ? 10 : 0) -
        (preferredPeriods.has(periodOf(meeting)) ? 5 : 0) +
        periodOf(meeting),
      0,
    ) -
    group.remainingCapacity / 1000;
  const bestFit = groups.filter(open).sort((a, b) => fitScore(a) - fitScore(b))[0] ?? null;

  // ---- the week: what is placed, and where the active course's groups would go ----
  const placedByCell = useMemo(() => {
    const cells = new Map();
    for (const item of items)
      for (const slot of item.slots ?? [])
        for (const meeting of slot?.meetings ?? []) {
          const key = cellKey(meeting.day, periodOf(meeting));
          cells.set(key, [...(cells.get(key) ?? []), { item, slot, meeting }]);
        }
    return cells;
  }, [items]);
  const optionsByCell = useMemo(() => {
    const cells = new Map();
    if (readOnly) return cells;
    for (const group of groups) {
      if (group.held) continue;
      for (const meeting of group.meetings ?? []) {
        const key = cellKey(meeting.day, periodOf(meeting));
        cells.set(key, [...(cells.get(key) ?? []), { group, meeting }]);
      }
    }
    return cells;
  }, [groups, readOnly]);

  async function run(action, success) {
    setBusy(true);
    try {
      const response = await action();
      toast.success(response.message ?? success);
      await onChanged();
      return true;
    } catch (requestError) {
      toast.error(requestError.message);
      // An outdated draft or a seat someone just took: show what the server has now
      await onChanged();
      return false;
    } finally {
      setBusy(false);
    }
  }

  // REQ-76 / REQ-77
  const place = (group) => {
    if (!activeItem || busy || readOnly || !open(group)) return;
    setPicked(null); // move on to the next course that still needs a group
    return run(
      () => schedulesApi.assignAdvisingSlot(studentId, activeId, activeType, group._id, version),
      `${labelFor(activeType)} ${group.groupNumber} placed`,
    );
  };
  // REQ-78
  const unplace = () =>
    run(
      () => schedulesApi.removeAdvisingSlot(studentId, activeId, activeType, version),
      'Group removed',
    );
  // REQ-71
  const addCourse = (course) =>
    run(
      () => schedulesApi.addAdvisingCourse(studentId, course._id, version),
      `${course.code} added`,
    );

  // REQ-63: a must-take course joins the draft through the draft save (the add-course action is
  // for the other courses), keeping every group already placed
  const addMustTake = (course) =>
    run(
      () =>
        schedulesApi.saveAdvising(studentId, {
          slotIds: items.flatMap((item) => item.slots.map((slot) => String(slot._id))),
          courseIds: [
            ...items.map((item) => String(item.course._id)).filter((id) => mandatoryIds.has(id)),
            String(course._id),
          ],
          bachelorProject: schedule?.bachelorProject?.season
            ? { season: schedule.bachelorProject.season }
            : null,
          ...(version !== undefined ? { version } : {}),
        }),
      `${course.code} added`,
    );

  // REQ-60: the project's season is saved straight away through the draft save, like a
  // must-take course (the save keeps every course already in the draft, REQ-74)
  const bachelorSeason = schedule?.bachelorProject?.season ?? '';
  const bachelorCounts = companionCounts(items.map((item) => item.course));
  const setBachelorSeason = (season) => {
    const done = season
      ? `Bachelor project set for ${labelFor(season)}`
      : 'Bachelor project removed';
    return run(async () => {
      const response = await schedulesApi.saveAdvising(studentId, {
        slotIds: items.flatMap((item) => item.slots.map((slot) => String(slot._id))),
        courseIds: items
          .map((item) => String(item.course._id))
          .filter((id) => mandatoryIds.has(id)),
        bachelorProject: season ? { season } : null,
        ...(version !== undefined ? { version } : {}),
      });
      // The draft save always answers "Advising schedule saved"; say what actually changed
      return { ...response, message: done };
    }, done);
  };

  // REQ-80–82
  async function act(request, success) {
    const done = await run(request, success);
    if (done) {
      setDialog(null);
      setReason('');
    }
  }

  // ---- step 3: the checks, from the server's validation (REQ-79) ----
  const issues = validation?.issues ?? [];
  const has = (code) => issues.some((issue) => issue.code === code);
  const otherIssues = issues.filter(
    (issue) =>
      !['MISSING_MANDATORY', 'MISSING_SLOT', 'PREREQUISITE', 'CLASH', 'CREDIT_HOURS'].includes(
        issue.code,
      ),
  );
  const hours = items.reduce((total, item) => total + Number(item.course.creditHours ?? 0), 0);
  // REQ-73: the allowance and active extra hours come from the server's credit-hour summary
  const allowedHours = data?.creditHours?.allowed ?? null;
  const extraHours = data?.creditHours?.extra ?? 0;
  const isOnProbation = Boolean(data?.creditHours?.isOnProbation);
  const deadlineLock = data?.lock && EDITABLE.includes(status) ? data.lock : null;
  const canSend = Boolean(validation?.canMarkReady) && !deadlineLock;

  const courseRow = (item, { removable, mandatory = false }) => {
    const id = String(item.course._id);
    const active = id === activeId;
    const left = toPlace(item).length;
    return (
      <Box
        key={id}
        sx={{
          borderRadius: '14px',
          mx: -1,
          ...(active
            ? { bgcolor: '#FFFFFF', boxShadow: `inset 0 0 0 1.5px ${palette.ink[900]}`, p: 1.5 }
            : { borderTop: hairline }),
        }}
      >
        <ButtonBase
          onClick={() => setPicked({ courseId: id, type: toPlace(item)[0] })}
          aria-pressed={active}
          sx={{
            display: 'flex',
            width: '100%',
            alignItems: 'center',
            gap: 1.25,
            textAlign: 'left',
            borderRadius: '12px',
            ...(active ? {} : { px: 1.25, py: 1.1 }),
            '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25 }}>
              {item.course.name}
            </Typography>
            <Typography sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}>
              {item.course.code} · {item.course.creditHours} hrs
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              fontSize: 12,
              whiteSpace: 'nowrap',
              color: left ? 'text.secondary' : 'success.main',
              fontWeight: left ? 400 : 600,
            }}
          >
            <SessionDots course={item.course} slots={item.slots} />
            {left ? `${left} to place` : <CheckRounded sx={{ fontSize: 15 }} />}
          </Box>
        </ButtonBase>

        {active && (
          <Box sx={{ mt: 1.25 }}>
            {activeTypes.length > 1 && (
              <PillTabs
                label="Session"
                value={activeType}
                onChange={(type) => setPicked({ courseId: id, type })}
                items={activeTypes.map((type) => ({ value: type, label: labelFor(type) }))}
                sx={{ mb: 1 }}
              />
            )}
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 0.5 }}>
              {labelFor(activeType)} groups
              {assigned ? ` · now in group ${assigned.groupNumber}` : ''}
            </Typography>
            {slots.loading && !slots.data ? (
              <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1 }}>
                Loading the groups…
              </Typography>
            ) : groups.length === 0 ? (
              <Typography sx={{ fontSize: 13, color: 'warning.main', py: 1 }}>
                No published {labelFor(activeType).toLowerCase()} groups this term.
              </Typography>
            ) : (
              groups.map((group) => {
                const usable = open(group) && !readOnly;
                const best = bestFit?._id === group._id;
                const note = group.held
                  ? 'Placed'
                  : group.full
                    ? 'Full'
                    : group.clashesWith
                      ? 'Clashes'
                      : `${group.remainingCapacity} seat${group.remainingCapacity === 1 ? '' : 's'}`;
                return (
                  <ButtonBase
                    key={group._id}
                    disabled={!usable || busy}
                    title={group.clashesWith ? `Clashes with ${group.clashesWith}` : undefined}
                    draggable={usable}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', String(group._id));
                      event.dataTransfer.effectAllowed = 'move';
                      setDragging(String(group._id));
                    }}
                    onDragEnd={() => setDragging(null)}
                    onClick={() => place(group)}
                    sx={{
                      display: 'flex',
                      width: '100%',
                      alignItems: 'center',
                      gap: 1.25,
                      mt: 0.5,
                      px: 1.25,
                      py: 0.9,
                      borderRadius: '10px',
                      fontSize: 13,
                      textAlign: 'left',
                      cursor: usable ? 'grab' : 'default',
                      bgcolor: group.held ? alpha(sessionTone(activeType).bg, 0.16) : 'grey.50',
                      ...(best && {
                        bgcolor: '#FFFFFF',
                        boxShadow: `inset 0 0 0 1.5px ${palette.ink[900]}`,
                      }),
                      '&.Mui-disabled': { color: group.held ? 'text.primary' : 'text.disabled' },
                      '&:hover': usable ? { bgcolor: '#FFFFFF' } : undefined,
                    }}
                  >
                    <Box component="b" sx={{ fontWeight: 600, width: 28 }}>
                      {labelFor(activeType)[0]}
                      {group.groupNumber}
                    </Box>
                    <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                      {(group.meetings ?? [])
                        .map(
                          (meeting) => `${shortDay(meeting.day)} · ${ORDINALS[periodOf(meeting)]}`,
                        )
                        .join(', ') || 'Time pending'}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        fontSize: 12,
                        color: group.full || group.clashesWith ? 'error.main' : 'text.secondary',
                      }}
                    >
                      {note}
                    </Box>
                    {best && (
                      <Box
                        component="span"
                        sx={{
                          borderRadius: 999,
                          px: 1,
                          py: '2px',
                          fontSize: 11,
                          fontWeight: 600,
                          bgcolor: palette.ember[500],
                          color: palette.ink[900],
                        }}
                      >
                        Best fit
                      </Box>
                    )}
                  </ButtonBase>
                );
              })
            )}
            {!readOnly && (assigned || removable) && (
              <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                {assigned && (
                  <Button size="small" variant="text" disabled={busy} onClick={unplace}>
                    Remove this group
                  </Button>
                )}
                {removable && (
                  <Button
                    size="small"
                    variant="text"
                    color="error"
                    disabled={busy}
                    onClick={() => setRemoving(item.course)}
                    sx={{ ml: 'auto' }}
                  >
                    Remove course
                  </Button>
                )}
              </Box>
            )}
            {/* REQ-61/64: a must-take course has no Remove; only an approved removal request
                takes it out, so say so instead of leaving the advisor looking for the button */}
            {mandatory && (
              <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 1 }}>
                Must-take course: it stays in the draft unless a mandatory-course removal request is
                approved.
              </Typography>
            )}
          </Box>
        )}
      </Box>
    );
  };

  const groupTitle = (text, end) => (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 1,
        mt: 1.75,
        mb: 0.25,
        fontSize: 12,
        fontWeight: 600,
        color: 'text.secondary',
      }}
    >
      <span>{text}</span>
      {end}
    </Box>
  );

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        alignItems: 'stretch',
        gridTemplateColumns: { xs: '1fr', lg: '320px minmax(0, 1fr) 264px' },
        // Fills the screen under the page header; the week grid takes the leftover height
        minHeight: { lg: `calc(${layout.screenHeight} - 236px)` },
      }}
    >
      {/* 1 · courses */}
      <Panel sx={{ display: 'flex', flexDirection: 'column', p: '18px' }}>
        <StepTitle
          step={1}
          end={
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', whiteSpace: 'nowrap' }}>
              {hours} of {hourLimit ?? '—'} hours
            </Typography>
          }
        >
          Courses
        </StepTitle>

        {mustTake.length > 0 && (
          <>
            {groupTitle(
              'Must take first',
              <Box
                component="span"
                sx={{ color: missingMustTake.length ? 'warning.main' : 'success.main' }}
              >
                {mustTake.length - missingMustTake.length} of {mustTake.length} added
                {/* REQ-63: must-take courses use the allowed hours first */}
                {typeof hourLimit === 'number' && ` · ${mustTakeHours} of ${hourLimit} hours`}
              </Box>,
            )}
            {mustTakeFillsAllowance && (
              <Typography sx={{ fontSize: 12.5, color: 'warning.main', mb: 0.5 }}>
                The must-take courses use all {hourLimit} allowed hours. Other courses need approved
                extra hours.
              </Typography>
            )}
            {mustTake.map((entry) => {
              const id = String(entry.course._id);
              const item = items.find((candidate) => String(candidate.course._id) === id);
              if (item) return courseRow(item, { removable: false, mandatory: true });
              return (
                <Box
                  key={id}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.25,
                    px: 1.25,
                    py: 1.1,
                    mx: -1,
                    borderTop: hairline,
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25 }}>
                      {entry.course.name}
                    </Typography>
                    <Typography
                      sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}
                    >
                      {entry.course.code} · {entry.course.creditHours} hrs ·{' '}
                      {labelFor(entry.status).toLowerCase()}
                    </Typography>
                  </Box>
                  {entry.offered === false ? (
                    // REQ-61: no published group this term, so it can't be added yet
                    <StatusChip status="NOT_STARTED" label="No group this term" size="small" />
                  ) : (
                    !readOnly && (
                      // Outlined: "Send to …" stays the one filled action on the page
                      <Button
                        size="small"
                        variant="outlined"
                        disabled={busy}
                        onClick={() => addMustTake(entry.course)}
                        aria-label={`Add ${entry.course.code}`}
                      >
                        Add
                      </Button>
                    )
                  )}
                </Box>
              );
            })}
          </>
        )}

        {groupTitle(
          mustTake.length ? 'Other courses' : 'Courses',
          missingMustTake.length > 0 && (
            <Box component="span" sx={{ fontWeight: 400, color: 'warning.main' }}>
              unlock after the must-take ones
            </Box>
          ),
        )}
        {otherItems.length === 0 && (
          <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1 }}>
            {missingMustTake.length
              ? 'Add the must-take courses above first.'
              : 'No other courses yet.'}
          </Typography>
        )}
        {otherItems.map((item) => courseRow(item, { removable: true }))}

        <Box sx={{ flex: 1, minHeight: 12 }} />
        {/* REQ-70: viewing the eligible courses is always possible, read-only included; only
            adding them waits (the reason is shown under the button and in the drawer) */}
        <Button
          fullWidth
          variant="outlined"
          startIcon={<AddRounded />}
          onClick={() => setAdding(true)}
        >
          View eligible courses
          {typeof hourLimit === 'number' ? ` · ${Math.max(0, hourLimit - hours)} hours left` : ''}
        </Button>
        {/* Why adding waits, as text: a tooltip never reaches touch or keyboard users */}
        {addBlockedReason && (
          <Typography
            sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.75, textAlign: 'center' }}
          >
            {addBlockedReason}
          </Typography>
        )}
      </Panel>

      {/* 2 · the week */}
      <Panel sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: '18px' }}>
        <StepTitle
          step={2}
          end={
            !readOnly &&
            bestFit && (
              <Button
                size="small"
                variant="contained"
                disabled={busy}
                onClick={() => place(bestFit)}
                sx={{
                  bgcolor: palette.ember[500],
                  color: palette.ink[900],
                  '&:hover': { bgcolor: palette.ember[500] },
                }}
              >
                Use best fit
              </Button>
            )
          }
        >
          {readOnly || !activeItem ? 'The week' : `Place the ${labelFor(activeType).toLowerCase()}`}
          {activeItem && !readOnly && (
            <Box
              component="span"
              sx={{ ml: 1, fontWeight: 400, fontSize: 13, color: 'text.secondary' }}
            >
              {activeItem.course.name}
            </Box>
          )}
        </StepTitle>

        {/* REQ-62: everything the student asked for stays in view while the groups are placed */}
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {firstName} asked for
          </Typography>
          <StudentPreferences preference={data?.preference} />
        </Box>

        <Box
          role="grid"
          aria-label="Week"
          sx={{
            flex: 1,
            minHeight: 400,
            display: 'grid',
            gap: '5px',
            gridTemplateColumns: `44px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
            gridTemplateRows: `30px repeat(${scheduleDays.length}, minmax(60px, 1fr))`,
          }}
        >
          <span />
          {DAY_SLOTS.map((slot, index) => {
            // REQ-62: a period the student asked to avoid (or prefers) is marked on its header
            const avoided = avoidedPeriods.get(index);
            const preferred = !avoided && preferredPeriods.get(index);
            const note = avoided
              ? `${firstName} asked to avoid ${avoided.join(', ')}`
              : preferred
                ? `${firstName} prefers ${preferred.join(', ')}`
                : null;
            return (
              <Box
                key={slot.startTime}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 0.5,
                  fontSize: 11.5,
                  color: 'text.secondary',
                  lineHeight: 1.2,
                }}
              >
                <Box sx={{ textAlign: 'center' }}>
                  <b>{ORDINALS[index]}</b>
                  <br />
                  {slot.startTime}
                </Box>
                {note && (
                  <Tooltip title={note}>
                    {avoided ? (
                      <TimerOffRounded
                        role="img"
                        aria-label={note}
                        sx={{ fontSize: 16, color: 'warning.main' }}
                      />
                    ) : (
                      <ScheduleRounded
                        role="img"
                        aria-label={note}
                        sx={{ fontSize: 16, color: 'success.main' }}
                      />
                    )}
                  </Tooltip>
                )}
              </Box>
            );
          })}
          {scheduleDays.map((day) => [
            // REQ-62: a day the student asked to keep free (or prefers) is marked on its name with
            // an icon that has a spoken label and a tooltip, not by a pattern alone
            <Box
              key={day}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 0.25,
                fontSize: 12.5,
                fontWeight: 600,
              }}
            >
              {shortDay(day)}
              {daysOff.has(day) ? (
                <Tooltip title={`${firstName} asked to keep ${labelFor(day)} free`}>
                  <EventBusyRounded
                    role="img"
                    aria-label={`${firstName} asked to keep ${labelFor(day)} free`}
                    sx={{ fontSize: 16, color: 'warning.main' }}
                  />
                </Tooltip>
              ) : (
                preferredDays.has(day) && (
                  <Tooltip title={`${firstName} prefers ${labelFor(day)}`}>
                    <EventAvailableRounded
                      role="img"
                      aria-label={`${firstName} prefers ${labelFor(day)}`}
                      sx={{ fontSize: 16, color: 'success.main' }}
                    />
                  </Tooltip>
                )
              )}
            </Box>,
            ...DAY_SLOTS.map((slot, period) => {
              const key = cellKey(day, period);
              const placed = placedByCell.get(key) ?? [];
              const options = optionsByCell.get(key) ?? [];
              return (
                <Box
                  key={key}
                  role="gridcell"
                  onDragOver={(event) =>
                    options.some(({ group }) => open(group)) && event.preventDefault()
                  }
                  onDrop={(event) => {
                    event.preventDefault();
                    const id = event.dataTransfer.getData('text/plain');
                    const target =
                      options.find(({ group }) => String(group._id) === id) ??
                      options.find(({ group }) => open(group));
                    setDragging(null);
                    if (target) place(target.group);
                  }}
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '3px',
                    minWidth: 0,
                    borderRadius: '10px',
                    // A day the student asked to keep free: a light warning tint on its row
                    bgcolor: daysOff.has(day)
                      ? alpha(tones.warning.solid, 0.08)
                      : 'rgba(17,17,17,.035)',
                  }}
                >
                  {placed.map(({ item, slot: placedSlot }) => {
                    const tone = sessionTone(placedSlot.type);
                    const mine = String(item.course._id) === activeId;
                    // While a group is dragged, the block it would collide with glows red
                    const collides =
                      dragging &&
                      options.some(
                        ({ group }) => String(group._id) === dragging && group.clashesWith,
                      );
                    return (
                      <MotionBox
                        key={`${placedSlot._id}-${key}`}
                        layout
                        initial={{ scale: 0.86, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={spring.snappy}
                        sx={{
                          flex: 1,
                          minHeight: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          borderRadius: '10px',
                          p: '7px 8px 7px 11px',
                          fontSize: 12,
                          fontWeight: 600,
                          lineHeight: 1.2,
                          overflow: 'hidden',
                          ...(mine
                            ? { bgcolor: tone.bg, color: tone.fg }
                            : {
                                bgcolor: alpha(tone.bg, placedSlot.type === 'LECTURE' ? 0.1 : 0.28),
                                color: placedSlot.type === 'LAB' ? tone.fg : '#004499',
                                boxShadow: `inset 4px 0 0 ${tone.bg}`,
                              }),
                          ...(collides && {
                            boxShadow: `inset 0 0 0 2px ${palette.accent[500]}, 0 0 0 4px ${alpha(palette.accent[500], 0.22)}`,
                          }),
                        }}
                      >
                        <span>{item.course.name}</span>
                        <Box
                          component="span"
                          sx={{
                            fontFamily: monoFamily,
                            fontSize: 10.5,
                            fontWeight: 500,
                            opacity: 0.85,
                          }}
                        >
                          {labelFor(placedSlot.type)} {placedSlot.groupNumber}
                        </Box>
                      </MotionBox>
                    );
                  })}
                  {options.map(({ group }) => {
                    const usable = open(group);
                    const best = bestFit?._id === group._id;
                    const dragged = dragging === String(group._id);
                    return (
                      <ButtonBase
                        key={group._id}
                        disabled={!usable || busy}
                        onClick={() => place(group)}
                        aria-label={`Place ${labelFor(activeType)} ${group.groupNumber} on ${labelFor(day)} ${ORDINALS[period]}`}
                        sx={{
                          flex: 1,
                          minHeight: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          borderRadius: '10px',
                          p: '7px 8px',
                          fontSize: 12,
                          fontWeight: best ? 600 : 500,
                          textAlign: 'left',
                          bgcolor: '#FFFFFF',
                          boxShadow: `inset 0 0 0 ${best ? 2 : 1.5}px ${best ? palette.ink[900] : 'rgba(17,17,17,.3)'}`,
                          transition: 'box-shadow 150ms',
                          ...(dragged && {
                            boxShadow: `inset 0 0 0 2px #30D158, 0 0 0 4px rgba(48,209,88,.22)`,
                          }),
                          '&.Mui-disabled': {
                            bgcolor: 'transparent',
                            color: 'text.disabled',
                            boxShadow: `inset 0 0 0 1px ${group.clashesWith ? alpha(palette.accent[500], 0.5) : 'rgba(17,17,17,.14)'}`,
                          },
                        }}
                      >
                        <span>
                          {labelFor(activeType)[0]}
                          {group.groupNumber}
                        </span>
                        <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 10.5 }}>
                          {group.full
                            ? 'Full'
                            : group.clashesWith
                              ? 'Clashes'
                              : `${group.remainingCapacity} seat${group.remainingCapacity === 1 ? '' : 's'}`}
                        </Box>
                        {best && (
                          <Box
                            component="span"
                            sx={{
                              borderRadius: 999,
                              px: 1,
                              fontSize: 10.5,
                              fontWeight: 600,
                              bgcolor: palette.ember[500],
                              color: palette.ink[900],
                            }}
                          >
                            Best fit
                          </Box>
                        )}
                      </ButtonBase>
                    );
                  })}
                </Box>
              );
            }),
          ])}
        </Box>

        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            columnGap: 1.75,
            rowGap: 0.5,
            fontSize: 12,
            color: 'text.secondary',
          }}
        >
          {COMPONENTS.map(([type]) => (
            <Box
              key={type}
              component="span"
              sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}
            >
              <Box
                component="span"
                sx={{ width: 9, height: 9, borderRadius: '3px', bgcolor: sessionTone(type).bg }}
              />
              {labelFor(type)}
            </Box>
          ))}
          {!readOnly && (
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <Box
                component="span"
                sx={{
                  width: 9,
                  height: 9,
                  borderRadius: '3px',
                  boxShadow: 'inset 0 0 0 1.5px rgba(17,17,17,.35)',
                }}
              />
              Open group: click it, or drag it from the list
            </Box>
          )}
        </Box>
      </Panel>

      {/* 3 · check and send */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <InkPanel sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: '18px' }}>
          <StepTitle step={3} dark end={status && <StatusChip status={status} size="small" />}>
            Check
          </StepTitle>
          <Box
            sx={{
              mt: 1.5,
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 34,
              letterSpacing: '-0.04em',
              lineHeight: 1.1,
            }}
          >
            {hours}{' '}
            <Box
              component="span"
              sx={{
                fontFamily: 'inherit',
                fontSize: 15,
                fontWeight: 500,
                color: 'rgba(255,255,255,.6)',
                letterSpacing: 0,
              }}
            >
              of {hourLimit ?? '—'} hours
            </Box>
          </Box>
          <Progress dark value={hourLimit ? hours / hourLimit : 0} sx={{ height: 6, my: 1 }} />
          {/* REQ-73: selected, allowed, extra and remaining hours while the draft is built.
              Over the limit says so in words, not only in colour */}
          <Box
            component="dl"
            aria-label="Credit hours"
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 1,
              m: 0,
              mb: 1,
            }}
          >
            {[
              { label: 'Selected', value: hours },
              {
                label: 'Allowed',
                value: allowedHours ?? '—',
                help: isOnProbation
                  ? 'Probation: 25% fewer hours than the standard, rounded up.'
                  : 'The standard allowance for this semester.',
              },
              {
                label: 'Extra',
                value: extraHours,
                help: isOnProbation
                  ? 'Probation students cannot get extra hours.'
                  : 'Approved extra hours, once paid or deferred.',
              },
              {
                label: 'Remaining',
                value:
                  typeof hourLimit !== 'number'
                    ? '—'
                    : hourLimit - hours < 0
                      ? `Over by ${hours - hourLimit}`
                      : hourLimit - hours,
                over: typeof hourLimit === 'number' && hourLimit - hours < 0,
              },
            ].map((fact) => (
              <Tooltip key={fact.label} title={fact.help ?? ''} arrow>
                <Box sx={{ minWidth: 0 }} tabIndex={fact.help ? 0 : undefined}>
                  <Box
                    component="dt"
                    sx={{ fontSize: 11.5, color: 'rgba(255,255,255,.6)', whiteSpace: 'nowrap' }}
                  >
                    {fact.label}
                  </Box>
                  <Box
                    component="dd"
                    sx={{
                      m: 0,
                      fontSize: fact.over ? 13 : 16,
                      fontWeight: 600,
                      lineHeight: 1.3,
                      color: fact.over ? tones.red.solid : 'inherit',
                    }}
                  >
                    {fact.value}
                  </Box>
                </Box>
              </Tooltip>
            ))}
          </Box>

          <CheckRow ok={!has('MISSING_MANDATORY')}>Must-take courses in</CheckRow>
          <CheckRow ok={!has('CREDIT_HOURS')}>Within allowed hours</CheckRow>
          <CheckRow ok={!has('CLASH')}>No time clashes</CheckRow>
          <CheckRow ok={!has('PREREQUISITE')}>Prerequisites met</CheckRow>
          <CheckRow
            ok={groupsLeft === 0 && items.length > 0}
            value={groupsLeft ? `${groupsLeft} left` : undefined}
          >
            Groups placed
          </CheckRow>
          {otherIssues.map((issue, index) => (
            <CheckRow key={`${issue.code}-${index}`} ok={false}>
              {issue.message}
            </CheckRow>
          ))}

          <Box sx={{ mt: 1.5 }}>
            {!processed && EDITABLE.includes(status) && (
              <>
                <Button
                  fullWidth
                  variant="contained"
                  disabled={!canSend || busy}
                  onClick={() => setDialog('ready')}
                  sx={{
                    bgcolor: palette.ember[500],
                    color: palette.ink[900],
                    '&:hover': { bgcolor: palette.ember[500] },
                    '&.Mui-disabled': {
                      bgcolor: 'rgba(255,255,255,.16)',
                      color: 'rgba(255,255,255,.55)',
                    },
                  }}
                >
                  Send to {firstName}
                </Button>
                <Typography
                  sx={{
                    mt: 0.75,
                    fontSize: 12,
                    textAlign: 'center',
                    color: 'rgba(255,255,255,.65)',
                  }}
                >
                  {deadlineLock ??
                    (canSend
                      ? 'Marks it Ready for Student Review'
                      : `Fix the ${issues.length === 1 ? 'yellow check' : 'yellow checks'} to send`)}
                </Typography>
              </>
            )}
            {!processed && PROCESSABLE.includes(status) && (
              <Button
                fullWidth
                variant="contained"
                disabled={busy}
                onClick={() => setDialog('process')}
                sx={{
                  bgcolor: palette.ember[500],
                  color: palette.ink[900],
                  '&:hover': { bgcolor: palette.ember[500] },
                }}
              >
                Process schedule
              </Button>
            )}
            {!processed && WAITING_FOR[status] && (
              <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.75)' }}>
                {WAITING_FOR[status]} The schedule can be processed after that.
              </Typography>
            )}
            {processed && (
              <Button
                fullWidth
                variant="outlined"
                disabled={busy}
                onClick={() => setDialog('reopen')}
                sx={{ color: '#FFFFFF', borderColor: 'rgba(255,255,255,.3)' }}
              >
                Reopen schedule
              </Button>
            )}
          </Box>
        </InkPanel>

        {/* REQ-60: next to the checks, so the companion limits are seen while building */}
        {(bachelorEligibility || bachelorSeason) && (
          <BachelorProjectCard
            eligibility={bachelorEligibility}
            season={bachelorSeason}
            counts={bachelorCounts}
            onChange={setBachelorSeason}
            readOnly={readOnly}
            busy={busy}
            // REQ-60: the courses with the project count as extra hours
            companionHours={hours}
            extraHours={extraHours}
            isOnProbation={isOnProbation}
          />
        )}

        {user?.role === ROLES.ADVISOR && !readOnly && (
          <Panel sx={{ p: '16px 18px' }}>
            <Typography sx={{ fontSize: 13, fontWeight: 600 }}>Need more room?</Typography>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.5, mb: 1.25 }}>
              {firstName} is allowed {hourLimit ?? '—'} hours this term.
            </Typography>
            <Button
              fullWidth
              size="small"
              variant="outlined"
              component={RouterLink}
              to="/extra-hours-requests/new"
            >
              Request extra hours
            </Button>
          </Panel>
        )}
      </Box>

      {/* REQ-70 / REQ-71: the other courses the student may take, in a side drawer so the
          draft and its hours stay in view while courses are added. X or Esc closes it. */}
      <Drawer
        anchor="right"
        open={adding}
        onClose={() => setAdding(false)}
        slotProps={{
          paper: {
            'aria-labelledby': 'eligible-courses-title',
            sx: { width: { xs: '100%', md: 760 }, p: { xs: 2, md: 3 } },
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography id="eligible-courses-title" variant="h5" component="h2">
              Eligible courses
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              {firstName}
              {typeof hourLimit === 'number'
                ? ` · ${hours} of ${hourLimit} hours used · ${Math.max(0, hourLimit - hours)} left`
                : ''}
            </Typography>
          </Box>
          <IconButton onClick={() => setAdding(false)} aria-label="Close" sx={{ ml: 'auto' }}>
            <CloseRounded />
          </IconButton>
        </Box>
        <EligibleCoursesCard
          studentId={studentId}
          draftCourseIds={inDraft}
          onAdd={addBlockedReason ? undefined : addCourse}
          blockedReason={addBlockedReason}
          showHeading={false}
        />
      </Drawer>

      <ConfirmDialog
        open={Boolean(removing)}
        title={`Remove ${removing?.code ?? 'this course'}?`}
        message="The course and its groups leave the draft, and the seats are released."
        confirmLabel="Remove course"
        destructive
        loading={busy}
        onConfirm={async () => {
          await run(
            () => schedulesApi.removeAdvisingCourse(studentId, removing._id, version),
            'Course removed',
          );
          setRemoving(null);
          setPicked(null);
        }}
        onClose={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={dialog === 'ready'}
        title="Send the schedule to the student?"
        message="The student will see it read-only and can request slot changes before it is processed. You can't edit it while it is with them."
        confirmLabel="Mark ready"
        loading={busy}
        onConfirm={() =>
          act(() => schedulesApi.markAdvisingReady(studentId, version), 'Sent to the student')
        }
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'process'}
        title="Process this schedule?"
        message="This finalises the schedule. The student can download it and can no longer request slot changes."
        confirmLabel="Process"
        loading={busy}
        onConfirm={() =>
          act(() => schedulesApi.processAdvising(studentId, version), 'Schedule processed')
        }
        onClose={() => setDialog(null)}
      />
      <FormDialog
        open={dialog === 'reopen'}
        title="Reopen this schedule?"
        description="It goes back to a draft and is hidden from the student until it is ready again. The reason is kept in the schedule history."
        submitLabel="Reopen"
        loading={busy}
        onSubmit={() => {
          if (!reason.trim()) return;
          act(
            () => schedulesApi.reopenAdvising(studentId, version, reason.trim()),
            'Schedule reopened',
          );
        }}
        onClose={() => setDialog(null)}
      >
        <TextField
          label="Reason"
          required
          multiline
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={dialog === 'reopen' && reason.length > 0 && !reason.trim()}
          helperText="For example: wrong lab group"
          autoFocus
        />
      </FormDialog>
    </Box>
  );
}
