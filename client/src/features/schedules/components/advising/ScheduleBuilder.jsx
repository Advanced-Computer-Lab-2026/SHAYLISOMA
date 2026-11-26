// Owner: Person 8 — the advisor's schedule builder (approved design "Advisor · Build a schedule").
// One screen, three steps: 1 the courses (must-take first), 2 the week, where the chosen course's
// open groups are placed by click or drag, 3 the checks and the send / process / reopen action.
// Every change is one request and is saved straight away, with the seat moving atomically.
// The page does not wait for the save: a click shows its result at once, the requests go out one
// after another behind it, and the server's answer replaces the guess when the last one lands:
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../components/common/FormDialog';
import StatusChip from '../../../../components/common/StatusChip';
import { InkPanel, Panel, PillTabs, Progress } from '../../../../components/layout/surfaces';
import { DAY_SLOTS } from '../../../../constants/app';
import { PREFERENCE_KINDS, ROLES } from '../../../../constants/enums';
import { labelFor } from '../../../../constants/labels';
import { useAuth } from '../../../../hooks/useAuth';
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
const sameId = (a, b) => String(a) === String(b);

// The draft with one course's entry changed (or dropped, when `change` returns null)
function withItem(draft, courseId, change) {
  if (!draft?.schedule) return draft;
  const items = [];
  for (const item of draft.schedule.items ?? []) {
    if (!sameId(item.course?._id, courseId)) items.push(item);
    else {
      const next = change(item);
      if (next) items.push(next);
    }
  }
  return { ...draft, schedule: { ...draft.schedule, items } };
}
const withCourse = (draft, course) =>
  !draft?.schedule || draft.schedule.items?.some((item) => sameId(item.course?._id, course._id))
    ? draft
    : {
        ...draft,
        schedule: {
          ...draft.schedule,
          // `saving`: the server has not confirmed the course (and its session types) yet
          items: [...(draft.schedule.items ?? []), { course, slots: [], saving: true }],
        },
      };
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
      {/* a long course name shortens with "…" and never runs under the action on the right */}
      <Typography
        component="h2"
        sx={{
          fontSize: 15,
          fontWeight: 600,
          minWidth: 0,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {children}
      </Typography>
      <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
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

// The builder's cards share one height: the screen under the page header, but never taller than
// 660px, so a big monitor does not stretch the week into tall empty rows
const BUILDER_HEIGHT = `clamp(480px, calc(${layout.screenHeight} - 236px), 660px)`;

export default function ScheduleBuilder({
  studentId,
  data,
  mandatoryCourses = [],
  validation,
  validationFresh = true,
  hourLimit,
  readOnly,
  onChanged,
  onLocal,
  onSynced,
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

  // ---- saving behind the page ----
  const draft = useRef(data); // the draft as shown, including changes still being saved
  const queue = useRef(Promise.resolve()); // saves go out one at a time, in click order
  const waiting = useRef(0); // saves not answered yet
  const round = useRef(0); // moves on when a save fails: saves queued behind it are dropped
  const latestVersion = useRef(version);
  const touched = useRef(new Set()); // courses whose seat counts changed in this burst
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (waiting.current === 0) {
      draft.current = data;
      latestVersion.current = version;
    }
  }, [data, version]);

  // REQ-75: each course's groups are fetched once and kept, so opening a course shows them at
  // once. Seat counts are refreshed quietly after a save; "placed" and "clashes" are worked out
  // below from the draft on screen, so they never wait for the server.
  const [groupCache, setGroupCache] = useState({});
  const asked = useRef(new Set());
  const loadGroups = useCallback(
    (courseId) => {
      const mine = round.current;
      // after the saves already on their way, so the answer includes them
      queue.current
        // a save in front of it failed: the course may not be in the draft after all
        .then(() =>
          mine === round.current ? schedulesApi.advisingCourseSlots(studentId, courseId) : null,
        )
        .then((response) => {
          if (response && mine === round.current)
            setGroupCache((cache) => ({ ...cache, [courseId]: response.data }));
          else asked.current.delete(courseId);
        })
        .catch(() => asked.current.delete(courseId));
    },
    [studentId],
  );
  const courseIds = items.map((item) => String(item.course._id)).join(',');
  useEffect(() => {
    for (const courseId of courseIds ? courseIds.split(',') : []) {
      if (asked.current.has(courseId)) continue;
      asked.current.add(courseId);
      loadGroups(courseId);
    }
  }, [courseIds, loadGroups]);

  const assigned = activeItem?.slots.find((slot) => slot?.type === activeType) ?? null;
  const cachedGroups = groupCache[activeId]?.components?.find(
    (entry) => entry.type === activeType,
  )?.groups;
  const groupsLoading = Boolean(activeId) && !groupCache[activeId];
  const groups = (() => {
    // everything else in the week: a group cannot clash with the one it would replace
    const others = items.flatMap((item) =>
      (item.slots ?? [])
        .filter((slot) => slot && !(sameId(item.course._id, activeId) && slot.type === activeType))
        .map((slot) => ({ item, slot })),
    );
    const clashOf = (group) => {
      for (const meeting of group.meetings ?? [])
        for (const { item, slot } of others)
          if (
            (slot.meetings ?? []).some(
              (other) =>
                other.day === meeting.day &&
                other.startTime < meeting.endTime &&
                meeting.startTime < other.endTime,
            )
          )
            return `${item.course.code} ${labelFor(slot.type).toLowerCase()} ${slot.groupNumber} on ${labelFor(meeting.day)}`;
      return null;
    };
    return (cachedGroups ?? []).map((group) => {
      const held = Boolean(assigned) && sameId(assigned._id, group._id);
      // the student's own seat, where the cached count has not caught up with the click yet
      const remainingCapacity = Math.max(
        0,
        group.remainingCapacity + (group.held && !held ? 1 : 0) - (!group.held && held ? 1 : 0),
      );
      return {
        ...group,
        held,
        remainingCapacity,
        full: !held && remainingCapacity === 0,
        clashesWith: clashOf(group),
      };
    });
  })();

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
  const optionsByCell = (() => {
    const cells = new Map();
    if (readOnly) return cells;
    for (const group of groups) {
      // Only groups that can be placed go on the week. Full and clashing ones stay in the list
      // (with the reason), so a cell never fills up with boxes that cannot be clicked
      if (group.held || group.full || group.clashesWith) continue;
      for (const meeting of group.meetings ?? []) {
        const key = cellKey(meeting.day, periodOf(meeting));
        cells.set(key, [...(cells.get(key) ?? []), { group, meeting }]);
      }
    }
    return cells;
  })();

  // Small steps (add, place, move, remove) show their result on the page itself, so they stay
  // quiet and never block the next click. `change` is what the draft becomes; `request` saves it
  // (it gets the draft version the server last answered with). Errors always show.
  function save(courseId, change, request) {
    const next = change(draft.current);
    draft.current = next;
    onLocal?.(next);
    touched.current.add(String(courseId));
    waiting.current += 1;
    setSaving(true);
    const mine = round.current;
    queue.current = queue.current.then(async () => {
      try {
        if (mine !== round.current) return; // an earlier save failed: the page was reset
        const response = await request(latestVersion.current);
        let fresh = response?.data;
        if (fresh?.schedule) latestVersion.current = fresh.schedule.version;
        // More clicks are still being saved: keep what is on screen until the last one answers
        if (waiting.current > 1) return;
        // Most saves answer with the whole draft. The draft save (must-take courses) answers
        // without the course details, so the draft is read once after it
        const whole = (fresh?.schedule?.items ?? []).every((item) => item.course?.code);
        if (fresh?.schedule && whole) onSynced?.(fresh);
        else fresh = await onChanged();
        if (fresh?.schedule) {
          draft.current = fresh;
          latestVersion.current = fresh.schedule.version;
        }
        const inDraftNow = new Set(
          (fresh?.schedule?.items ?? []).map((item) => String(item.course?._id ?? item.course)),
        );
        for (const id of touched.current) if (inDraftNow.has(id)) loadGroups(id);
        touched.current = new Set();
      } catch (requestError) {
        // An outdated draft or a seat someone just took: show what the server has now
        round.current += 1;
        toast.error(requestError.message);
        const fresh = await onChanged();
        if (fresh?.schedule) {
          draft.current = fresh;
          latestVersion.current = fresh.schedule.version;
        }
        asked.current = new Set();
        touched.current = new Set();
        setGroupCache({});
      } finally {
        waiting.current -= 1;
        if (waiting.current === 0) setSaving(false);
      }
    });
  }

  // The big steps (send, process, reopen) wait for their answer and confirm with a toast
  async function run(action, success) {
    setBusy(true);
    try {
      await queue.current; // after any small save still on its way
      const response = await action(latestVersion.current);
      if (success) toast.success(response.message ?? success);
      await onChanged();
      return true;
    } catch (requestError) {
      toast.error(requestError.message);
      await onChanged();
      return false;
    } finally {
      setBusy(false);
    }
  }

  // REQ-76 / REQ-77
  const place = (group) => {
    if (!activeItem || readOnly || !open(group)) return;
    const [courseId, type] = [activeId, activeType];
    setPicked(null); // move on to the next course that still needs a group
    save(
      courseId,
      (current) =>
        withItem(current, courseId, (item) => ({
          ...item,
          slots: [
            ...item.slots.filter((slot) => slot?.type !== type),
            { _id: group._id, type, groupNumber: group.groupNumber, meetings: group.meetings },
          ],
        })),
      (v) => schedulesApi.assignAdvisingSlot(studentId, courseId, type, group._id, v),
    );
  };
  // REQ-78
  const unplace = () => {
    const [courseId, type] = [activeId, activeType];
    setPicked({ courseId, type }); // stay on this course: it needs a group again
    save(
      courseId,
      (current) =>
        withItem(current, courseId, (item) => ({
          ...item,
          slots: item.slots.filter((slot) => slot?.type !== type),
        })),
      (v) => schedulesApi.removeAdvisingSlot(studentId, courseId, type, v),
    );
  };
  // REQ-71
  const addCourse = (course) =>
    save(
      course._id,
      (current) => withCourse(current, course),
      (v) => schedulesApi.addAdvisingCourse(studentId, course._id, v),
    );
  // REQ-72
  const removeCourse = (course) =>
    save(
      course._id,
      (current) => withItem(current, course._id, () => null),
      (v) => schedulesApi.removeAdvisingCourse(studentId, course._id, v),
    );

  // REQ-63: a must-take course joins the draft through the draft save (the add-course action is
  // for the other courses), keeping every group already placed
  const addMustTake = (course) => {
    const current = (draft.current?.schedule?.items ?? []).filter((item) => item.course);
    const body = {
      slotIds: current.flatMap((item) => item.slots.map((slot) => String(slot._id))),
      courseIds: [
        ...current.map((item) => String(item.course._id)).filter((id) => mandatoryIds.has(id)),
        String(course._id),
      ],
      bachelorProject: schedule?.bachelorProject?.season
        ? { season: schedule.bachelorProject.season }
        : null,
    };
    save(
      course._id,
      (shown) => withCourse(shown, course),
      (v) =>
        schedulesApi.saveAdvising(studentId, {
          ...body,
          ...(v !== undefined ? { version: v } : {}),
        }),
    );
  };

  // REQ-60: the project's season is saved straight away through the draft save, like a
  // must-take course (the save keeps every course already in the draft, REQ-74)
  const bachelorSeason = schedule?.bachelorProject?.season ?? '';
  const bachelorCounts = companionCounts(items.map((item) => item.course));
  const setBachelorSeason = (season) => {
    const done = season
      ? `Bachelor project set for ${labelFor(season)}`
      : 'Bachelor project removed';
    // `current`: the draft version after any small save still on its way
    return run(async (current) => {
      const response = await schedulesApi.saveAdvising(studentId, {
        slotIds: items.flatMap((item) => item.slots.map((slot) => String(slot._id))),
        courseIds: items
          .map((item) => String(item.course._id))
          .filter((id) => mandatoryIds.has(id)),
        bachelorProject: season ? { season } : null,
        ...(current !== undefined ? { version: current } : {}),
      });
      // The draft save always answers "Advising schedule saved"; say what actually changed
      return { ...response, message: done };
    }, done);
  };

  // REQ-80–82
  async function act(request, success) {
    await run(request, success);
    // closed either way: a refusal is explained by its message and by the Check card
    setDialog(null);
    setReason('');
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
  const checked = validationFresh && !saving;
  // REQ-81: something still open that processing has to wait for
  const requestPending = validation?.processBlockers?.[0] ?? null;
  const waitingFor = WAITING_FOR[status] ?? requestPending;
  const canSend = Boolean(validation?.canMarkReady) && !deadlineLock && checked;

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
              color: left || item.saving ? 'text.secondary' : 'success.main',
              fontWeight: left || item.saving ? 400 : 600,
            }}
          >
            <SessionDots course={item.course} slots={item.slots} />
            {item.saving ? (
              'Adding…'
            ) : left ? (
              `${left} to place`
            ) : (
              <CheckRounded sx={{ fontSize: 15 }} />
            )}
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
            {item.saving || groupsLoading ? (
              <Typography sx={{ fontSize: 13, color: 'text.secondary', py: 1 }}>
                Loading the groups…
              </Typography>
            ) : groups.length === 0 ? (
              <Typography sx={{ fontSize: 13, color: 'warning.main', py: 1 }}>
                No published {labelFor(activeType).toLowerCase()} groups this term.
              </Typography>
            ) : (
              // A long list scrolls inside its own box, so the page keeps its height
              <Box sx={{ maxHeight: 232, overflowY: 'auto', mx: -0.5, px: 0.5 }}>
                {groups.map((group) => {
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
                      disabled={!usable}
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
                            (meeting) =>
                              `${shortDay(meeting.day)} · ${ORDINALS[periodOf(meeting)]}`,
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
                })}
              </Box>
            )}
            {!readOnly && (assigned || removable) && (
              <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
                {assigned && (
                  <Button size="small" variant="text" onClick={unplace}>
                    Remove this group
                  </Button>
                )}
                {removable && (
                  <Button
                    size="small"
                    variant="text"
                    color="error"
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
        alignItems: 'start',
        gridTemplateColumns: { xs: '1fr', lg: '320px minmax(0, 1fr) 264px' },
      }}
    >
      {/* 1 · courses: as tall as the week beside it, and a long course list scrolls inside */}
      <Panel
        sx={{
          display: 'flex',
          flexDirection: 'column',
          p: '18px',
          height: { lg: BUILDER_HEIGHT },
          overflowY: { lg: 'auto' },
        }}
      >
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
      <Panel
        sx={{
          height: { lg: BUILDER_HEIGHT },
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: '18px',
        }}
      >
        <StepTitle
          step={2}
          end={
            !readOnly &&
            bestFit && (
              <Button
                size="small"
                variant="contained"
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
            minHeight: 0,
            display: 'grid',
            gap: '5px',
            gridTemplateColumns: `44px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
            gridTemplateRows: `30px repeat(${scheduleDays.length}, minmax(0, 1fr))`,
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
                    minHeight: 0,
                    overflow: 'hidden',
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
                          p: '5px 8px',
                          fontSize: 12,
                          fontWeight: 600,
                          lineHeight: 1.2,
                          overflow: 'hidden',
                          ...(mine
                            ? { bgcolor: tone.bg, color: tone.fg }
                            : {
                                bgcolor: alpha(tone.bg, placedSlot.type === 'LECTURE' ? 0.1 : 0.28),
                                color: placedSlot.type === 'LAB' ? tone.fg : '#004499',
                                // a full outline in the session colour, not a stripe down one side
                                boxShadow: `inset 0 0 0 1.5px ${alpha(tone.bg, 0.6)}`,
                              }),
                          ...(collides && {
                            boxShadow: `inset 0 0 0 2px ${palette.accent[500]}, 0 0 0 4px ${alpha(palette.accent[500], 0.22)}`,
                          }),
                        }}
                      >
                        <Box
                          component="span"
                          // The cell is too narrow for a course name (it was cut mid-word), so the
                          // block carries the code; the name is beside it in the course list and
                          // on hover
                          title={`${item.course.code} · ${item.course.name}`}
                          sx={{ fontFamily: monoFamily, whiteSpace: 'nowrap' }}
                        >
                          {item.course.code}
                        </Box>
                        <Box
                          component="span"
                          sx={{
                            fontFamily: monoFamily,
                            fontSize: 10.5,
                            fontWeight: 500,
                            opacity: 0.85,
                            whiteSpace: 'nowrap',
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
                        disabled={!usable}
                        onClick={() => place(group)}
                        aria-label={`Place ${labelFor(activeType)} ${group.groupNumber} on ${labelFor(day)} ${ORDINALS[period]}`}
                        title={best ? 'Best fit for this student' : undefined}
                        sx={{
                          flex: 1,
                          minHeight: 0,
                          maxHeight: 40,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 0.75,
                          borderRadius: '9px',
                          px: 1,
                          fontSize: 12,
                          fontWeight: best ? 600 : 500,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          bgcolor: best ? palette.ember[100] : '#FFFFFF',
                          boxShadow: `inset 0 0 0 ${best ? 2 : 1.5}px ${best ? palette.ember[500] : 'rgba(29,29,31,.28)'}`,
                          transition: 'box-shadow 150ms',
                          ...(dragged && {
                            boxShadow: `inset 0 0 0 2px #30D158, 0 0 0 4px rgba(48,209,88,.22)`,
                          }),
                        }}
                      >
                        <span>
                          {labelFor(activeType)[0]}
                          {group.groupNumber}
                        </span>
                        <Box
                          component="span"
                          sx={{ fontFamily: monoFamily, fontSize: 10.5, color: 'text.secondary' }}
                        >
                          {group.remainingCapacity} seat{group.remainingCapacity === 1 ? '' : 's'}
                        </Box>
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

      {/* 3 · check and send. With the bachelor-project card the column can be taller than the
          week beside it: it then scrolls inside the builder's height, and the page does not */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          minWidth: 0,
          maxHeight: { lg: BUILDER_HEIGHT },
          overflowY: { lg: 'auto' },
          '& > *': { flexShrink: 0 },
        }}
      >
        {/* sized by its checks: never stretched with gaps between them */}
        <InkPanel sx={{ display: 'flex', flexDirection: 'column', p: '18px' }}>
          <StepTitle step={3} dark>
            Check
          </StepTitle>
          {/* on its own line: a long status ("Ready for Student Review") does not fit beside the title */}
          {status && (
            <Box sx={{ mt: 0.75 }}>
              <StatusChip status={status} size="small" />
            </Box>
          )}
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
                      : !checked && groupsLeft === 0
                        ? 'Checking the schedule…'
                        : `Fix the ${issues.length === 1 ? 'yellow check' : 'yellow checks'} to send`)}
                </Typography>
              </>
            )}
            {!processed && PROCESSABLE.includes(status) && !requestPending && (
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
            {!processed && waitingFor && (
              <>
                <Typography sx={{ fontSize: 13, color: 'rgba(255,255,255,.75)' }}>
                  {WAITING_FOR[status]
                    ? `${waitingFor} The schedule can be processed after that.`
                    : waitingFor}
                </Typography>
                {(requestPending || status === 'CHANGE_REQUEST_PENDING') && (
                  <Button
                    fullWidth
                    variant="contained"
                    component={RouterLink}
                    to="/advising-slot-change-requests"
                    sx={{
                      mt: 1.25,
                      bgcolor: palette.ember[500],
                      color: palette.ink[900],
                      '&:hover': { bgcolor: palette.ember[500] },
                    }}
                  >
                    Open slot-change requests
                  </Button>
                )}
              </>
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
            sx: {
              width: { xs: '100%', md: 760 },
              p: { xs: 2, md: 3 },
              // nearly solid: the black Check card behind the drawer showed through as a dark
              // smudge over the table
              bgcolor: 'rgba(244,246,251,.97)',
              backgroundImage: 'none',
            },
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
        onConfirm={() => {
          removeCourse(removing);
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
          act((v) => schedulesApi.markAdvisingReady(studentId, v), 'Sent to the student')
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
          act((v) => schedulesApi.processAdvising(studentId, v), 'Schedule processed')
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
          act((v) => schedulesApi.reopenAdvising(studentId, v, reason.trim()), 'Schedule reopened');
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
