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
import EventAvailableRounded from '@mui/icons-material/EventAvailableRounded';
import EventBusyRounded from '@mui/icons-material/EventBusyRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import ScheduleRounded from '@mui/icons-material/ScheduleRounded';
import TimerOffRounded from '@mui/icons-material/TimerOffRounded';
import PriorityHighRounded from '@mui/icons-material/PriorityHighRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Collapse from '@mui/material/Collapse';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import ConfirmDialog from '../../../../components/common/ConfirmDialog';
import FormDialog from '../../../../components/common/FormDialog';
import StatusChip from '../../../../components/common/StatusChip';
import { Panel, PillTabs, Progress } from '../../../../components/layout/surfaces';
import { DAY_SLOTS } from '../../../../constants/app';
import { PREFERENCE_KINDS, ROLES } from '../../../../constants/enums';
import { labelFor } from '../../../../constants/labels';
import { useAuth } from '../../../../hooks/useAuth';
import { useToast } from '../../../../hooks/useToast';
import { duration, MotionBox, spring } from '../../../../motion';
import {
  displayFamily,
  liquid,
  monoFamily,
  palette,
  radius,
  sessionTone,
  tones,
} from '../../../../theme/tokens';
import { schedulesApi } from '../../api';
import { minutesFromTime, scheduleDays } from '../../scheduleCalendar';
import BachelorProjectCard from './BachelorProjectCard';
import { companionCounts } from './bachelorLimits';
import EligibleCoursesCard from './EligibleCoursesCard';
import StudentPreferences from './StudentPreferences';
import SurvivabilityCard from '../SurvivabilityCard';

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

function StepTitle({ step, children, end }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, minHeight: 30 }}>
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
          bgcolor: 'primary.main',
          color: 'common.white',
        }}
      >
        {step}
      </Box>
      <Typography
        component="h2"
        sx={{
          fontSize: 15,
          fontWeight: 600,
          flex: '1 1 130px',
          minWidth: 0,
          overflowWrap: 'anywhere',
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

// The summary line of a <details> disclosure (stash: light Check card)
const disclosureSummary = {
  cursor: 'pointer',
  fontSize: 14,
  fontWeight: 600,
  py: 1,
  '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500', borderRadius: 1 },
};

// Read by screen readers only
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
};

// One check on the Check card. A blocking issue can carry an action under its message
// (e.g. "Choose tutorial group"); `compact` is the tighter row used in the passed list.
function CheckRow({ ok, children, value, action, compact = false }) {
  return (
    <Box
      component="li"
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.25,
        py: compact ? 0.5 : 0.75,
        fontSize: compact ? 12.5 : 13,
        lineHeight: 1.4,
        color: compact ? 'text.secondary' : 'inherit',
        borderTop: compact ? 'none' : hairline,
      }}
    >
      <Box
        aria-hidden
        sx={{
          width: compact ? 16 : 18,
          height: compact ? 16 : 18,
          mt: '1px',
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          color: ok ? 'success.main' : 'warning.main',
          bgcolor: 'action.hover',
        }}
      >
        {ok ? (
          <CheckRounded sx={{ fontSize: compact ? 12 : 13 }} />
        ) : (
          <PriorityHighRounded sx={{ fontSize: 13 }} />
        )}
      </Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {/* the label is always in words; the icon colour is never the only signal */}
        <Box component="span" sx={visuallyHidden}>
          {ok ? 'Passed: ' : 'Issue: '}
        </Box>
        {children}
        {action && <Box sx={{ mt: 0.75 }}>{action}</Box>}
      </Box>
      {value && (
        <Box component="b" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
          {value}
        </Box>
      )}
    </Box>
  );
}

function isExternalVersionConflict(error) {
  return (
    error.status === 409 && /updated by someone else|reload it|stale version/i.test(error.message)
  );
}

export default function ScheduleBuilder({
  studentId,
  api = schedulesApi,
  coverage = false,
  onCoverageSent,
  data,
  mandatoryCourses = [],
  validation,
  validationFresh = true,
  hourLimit,
  readOnly,
  onChanged,
  onLocal,
  onSynced,
  onSaveStatus,
  saveControlRef,
  reconnectingRef,
  reconnecting,
  onConnectionFailure,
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
  const [showPassed, setShowPassed] = useState(false); // REQ-79: the passed checks, folded away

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
  const hours = items.reduce((total, item) => total + Number(item.course.creditHours ?? 0), 0);
  const remainingHours = typeof hourLimit === 'number' ? hourLimit - hours : undefined;
  // REQ-63/70/71: the course list is still available when adding is blocked.
  const addBlockedReason = readOnly
    ? 'This schedule is read-only, so courses can’t be added now.'
    : missingMustTake.length
      ? `Add the must-take courses first (${missingMustTake.map((entry) => entry.course.code).join(', ')}).`
      : mustTakeFillsAllowance
        ? 'Mandatory courses use all available hours. Other courses need approved extra hours.'
        : remainingHours <= 0
          ? 'This draft has no credit hours left for other courses.'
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
  const acknowledged = useRef(data);
  const failed = useRef(null);
  const deferred = useRef(null);
  const mounted = useRef(true);
  const touched = useRef(new Set()); // courses whose seat counts changed in this burst
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (waiting.current === 0 && !failed.current && !deferred.current) {
      draft.current = data;
      acknowledged.current = data;
      latestVersion.current = version;
    }
  }, [data, version]);

  // REQ-75: each course's groups are fetched once and kept, so opening a course shows them at
  // once. Seat counts are refreshed quietly after a save; "placed" and "clashes" are worked out
  // below from the draft on screen, so they never wait for the server.
  const [groupCache, setGroupCache] = useState({});
  const asked = useRef(new Set());
  const groupRequests = useRef(new Map());
  const groupRefresh = useRef(null);
  const loadGroups = useCallback(
    (courseId) => {
      if (reconnectingRef.current || groupRequests.current.has(courseId)) return;
      const mine = round.current;
      // after the saves already on their way, so the answer includes them
      const request = queue.current
        // a save in front of it failed: the course may not be in the draft after all
        .then(() => (mine === round.current ? api.advisingCourseSlots(studentId, courseId) : null))
        .then((response) => {
          if (response && mine === round.current)
            setGroupCache((cache) => ({ ...cache, [courseId]: response.data }));
          else asked.current.delete(courseId);
        })
        .catch((error) => {
          onConnectionFailure(error);
          asked.current.delete(courseId);
        })
        .finally(() => groupRequests.current.delete(courseId));
      groupRequests.current.set(courseId, request);
    },
    [api, studentId, onConnectionFailure, reconnectingRef],
  );
  // REQ-58 · Score the persisted draft version, after the pending edits have settled.
  const [scoreState, setScoreState] = useState({ result: null, error: null });
  const [scoreAttempt, setScoreAttempt] = useState(0);
  const scoring =
    saving || reconnecting || scoreState.version !== version || scoreState.attempt !== scoreAttempt;
  useEffect(() => {
    if (saving || reconnecting) return undefined;
    let active = true;
    queue.current
      .then(() => (active && !reconnectingRef.current ? api.survivability(studentId) : null))
      .then((response) => {
        if (!active || !response) return;
        if (response.data.version !== version) {
          throw new Error('The draft changed. Refresh it to see its score.');
        }
        setScoreState({ version, attempt: scoreAttempt, result: response.data, error: null });
      })
      .catch((error) => {
        if (active) {
          onConnectionFailure(error);
          setScoreState((last) => ({ ...last, version, attempt: scoreAttempt, error }));
        }
      });
    return () => {
      active = false;
    };
  }, [
    api,
    studentId,
    version,
    saving,
    scoreAttempt,
    reconnecting,
    reconnectingRef,
    onConnectionFailure,
  ]);

  async function retryScore() {
    setScoreAttempt((attempt) => attempt + 1);
    await onChanged();
  }
  const activeCoursePending = Boolean(activeItem?.saving);
  useEffect(() => {
    if (reconnecting || !activeId || activeCoursePending || asked.current.has(activeId)) return;
    asked.current.add(activeId);
    loadGroups(activeId);
  }, [activeId, activeCoursePending, loadGroups, reconnecting]);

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
  const notifySave = useCallback(
    (status) => {
      setSaving(status !== 'saved');
      onSaveStatus(status);
    },
    [onSaveStatus],
  );

  const enqueue = useCallback(
    (job) => {
      waiting.current += 1;
      notifySave('saving');
      queue.current = queue.current.then(async () => {
        try {
          if (!mounted.current) return;
          if (failed.current) {
            failed.current.jobs.push(job);
            return;
          }
          if (reconnectingRef.current) {
            failed.current = { conflict: false, jobs: [job] };
            draft.current = acknowledged.current;
            onLocal(draft.current);
            return;
          }
          const baseVersion = latestVersion.current;
          const response = await job.request(baseVersion, acknowledged.current);
          if (!mounted.current) return;
          let fresh = response?.data;
          const whole =
            fresh?.schedule && (fresh.schedule.items ?? []).every((item) => item.course?.code);
          if (!whole) fresh = await onChanged();
          if (!fresh?.schedule) {
            throw Error('The saved schedule could not be confirmed. Reload the draft.');
          }
          // An external edit can land after our commit and before the server reads the response.
          if (fresh.schedule.version !== baseVersion + 1) {
            throw Object.assign(
              new Error('The advising schedule was updated by someone else. Reload the draft.'),
              { status: 409 },
            );
          }
          latestVersion.current = fresh.schedule.version;
          acknowledged.current = fresh;
          touched.current.add(String(job.courseId));
          if (waiting.current > 1 || deferred.current) return;
          draft.current = fresh;
          onSynced(fresh);
          const inDraft = new Set(fresh.schedule.items.map((item) => String(item.course?._id)));
          clearTimeout(groupRefresh.current);
          groupRefresh.current = setTimeout(() => {
            for (const id of touched.current) {
              asked.current.delete(id);
              if (id === activeId && inDraft.has(id)) loadGroups(id);
            }
            touched.current.clear();
          }, 650);
        } catch (error) {
          if (!mounted.current) return;
          onConnectionFailure(error);
          const conflict = isExternalVersionConflict(error);
          round.current += 1;
          failed.current = { conflict, jobs: [job] };
          clearTimeout(deferred.current?.timer);
          draft.current = acknowledged.current;
          onLocal(draft.current);
          clearTimeout(groupRefresh.current);
          touched.current.clear();
          toast.error(error.message);
          if (coverage && [401, 403, 404].includes(error.status)) {
            setGroupCache({});
            await onChanged();
          } else if (
            draft.current.schedule.items.some(
              (item) => String(item.course._id) === String(job.courseId),
            )
          ) {
            loadGroups(String(job.courseId));
          }
        } finally {
          waiting.current -= 1;
          if (mounted.current && waiting.current === 0) {
            notifySave(
              failed.current
                ? failed.current.conflict
                  ? 'conflict'
                  : 'failed'
                : deferred.current
                  ? 'unsaved'
                  : 'saved',
            );
          }
        }
      });
    },
    [
      coverage,
      activeId,
      loadGroups,
      notifySave,
      onChanged,
      onLocal,
      onSynced,
      toast,
      reconnectingRef,
      onConnectionFailure,
    ],
  );

  const flush = useCallback(() => {
    if (deferred.current) {
      const { timer, jobs } = deferred.current;
      clearTimeout(timer);
      deferred.current = null;
      for (const job of jobs) enqueue(job);
    }
    return queue.current;
  }, [enqueue]);

  function save(courseId, change, request, debounce = false) {
    if (failed.current || busy || reconnectingRef.current) return;
    if (!debounce) flush();
    draft.current = change(draft.current);
    onLocal(draft.current);
    const job = { courseId, request };
    if (debounce) {
      clearTimeout(deferred.current?.timer);
      deferred.current = {
        jobs: [...(deferred.current?.jobs ?? []), job],
        timer: setTimeout(flush, 900),
      };
      notifySave('unsaved');
    } else {
      enqueue(job);
    }
  }

  useEffect(() => {
    saveControlRef.current = async (discard = false) => {
      await queue.current;
      if (reconnectingRef.current) return;
      if (!failed.current) return flush();
      const previous = failed.current;
      const delayed = deferred.current?.jobs ?? [];
      deferred.current = null;
      if (previous.conflict || discard) {
        const fresh = await onChanged();
        if (!fresh?.schedule) return;
        failed.current = null;
        acknowledged.current = fresh;
        draft.current = fresh;
        latestVersion.current = fresh.schedule.version;
        onSynced(fresh);
        notifySave('saved');
        return;
      }
      failed.current = null;
      for (const job of [...previous.jobs, ...delayed]) enqueue(job);
      return queue.current;
    };
    return () => {
      saveControlRef.current = null;
    };
  }, [enqueue, flush, notifySave, onChanged, onSynced, saveControlRef, reconnectingRef]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(deferred.current?.timer);
      clearTimeout(groupRefresh.current);
    };
  }, []);

  // The big steps (send, process, reopen) wait for their answer and confirm with a toast
  async function run(action, success) {
    setBusy(true);
    try {
      await flush();
      if (failed.current || reconnectingRef.current) return false;
      clearTimeout(groupRefresh.current);
      const response = await action(latestVersion.current);
      if (success) toast.success(response.message ?? success);
      api.invalidateEligible();
      if (!coverage || dialog !== 'ready') await onChanged();
      else onCoverageSent();
      return true;
    } catch (requestError) {
      toast.error(requestError.message);
      if (onConnectionFailure(requestError)) return false;
      if (isExternalVersionConflict(requestError)) {
        failed.current = { conflict: true, jobs: [] };
        notifySave('conflict');
      } else await onChanged();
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
      (v) => api.assignAdvisingSlot(studentId, courseId, type, group._id, v),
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
      (v) => api.removeAdvisingSlot(studentId, courseId, type, v),
    );
  };
  // REQ-71
  const addCourse = (course) =>
    save(
      course._id,
      (current) => withCourse(current, course),
      (v) => api.addAdvisingCourse(studentId, course._id, v),
    );
  // REQ-72
  const removeCourse = (course) =>
    save(
      course._id,
      (current) => withItem(current, course._id, () => null),
      (v) => api.removeAdvisingCourse(studentId, course._id, v),
    );

  // REQ-63: a must-take course joins the draft through the draft save (the add-course action is
  // for the other courses), keeping every group already placed
  const addMustTake = (course) => {
    save(
      course._id,
      (shown) => withCourse(shown, course),
      (version, current) => {
        const items = current.schedule.items;
        return api.saveAdvising(studentId, {
          slotIds: items.flatMap((item) => item.slots.map((slot) => String(slot._id))),
          courseIds: [
            ...items.map((item) => String(item.course._id)).filter((id) => mandatoryIds.has(id)),
            String(course._id),
          ],
          version,
        });
      },
      true,
    );
  };

  // REQ-60: preserve the latest acknowledged courses and groups in a draft-only save.
  const bachelorSeason = schedule?.bachelorProject?.season ?? '';
  const bachelorCounts = companionCounts(items.map((item) => item.course));
  const setBachelorSeason = (season) =>
    save(
      null,
      (shown) => ({
        ...shown,
        schedule: { ...shown.schedule, bachelorProject: season ? { season } : null },
      }),
      (version, current) =>
        api.saveAdvising(studentId, {
          slotIds: current.schedule.items.flatMap((item) =>
            item.slots.map((slot) => String(slot._id)),
          ),
          courseIds: current.schedule.items
            .map((item) => String(item.course._id))
            .filter((id) => mandatoryIds.has(id)),
          bachelorProject: season ? { season } : null,
          version,
        }),
      true,
    );

  async function act(request, success) {
    await run(request, success);
    // closed either way: a refusal is explained by its message and by the Check card
    setDialog(null);
    setReason('');
  }

  // ---- step 3: the checks, from the server's validation (REQ-79) ----
  const issues = validation?.issues ?? [];
  const has = (code) => issues.some((issue) => issue.code === code);
  // One row per problem. A missing group comes from the draft on screen (it updates the moment a
  // group is placed, before the server answers), so the server's MISSING_SLOT copies are dropped;
  // every other issue is the server's own, shown once even if it is repeated.
  const missingGroups = items.flatMap((item) =>
    item.saving ? [] : toPlace(item).map((type) => ({ course: item.course, type })),
  );
  const seen = new Set();
  const serverBlockers = issues.filter((issue) => {
    const key = `${issue.code}|${issue.message}`;
    if (issue.code === 'MISSING_SLOT' || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const blockerCount = serverBlockers.length + missingGroups.length;
  // The standard checks that passed; a failed one is already a blocking row with its reason
  const passedChecks = [
    !has('MISSING_MANDATORY') && 'All must-take courses are in the schedule',
    !has('CREDIT_HOURS') && 'Credit hours are within the limit',
    !has('CLASH') && 'No time clashes between groups',
    !has('PREREQUISITE') && 'All prerequisites are met',
    items.length > 0 && groupsLeft === 0 && 'Every course has its groups placed',
  ].filter(Boolean);
  // REQ-76/79: open the course in step 1 on the missing session, so its groups are listed there
  const chooseGroup = (courseId, type) => {
    setPicked({ courseId: String(courseId), type });
    requestAnimationFrame(() =>
      document
        .getElementById(`draft-course-${courseId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
    );
  };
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
  const readiness = processed
    ? 'Processed'
    : readOnly
      ? 'Read-only'
      : !checked
        ? 'Checking schedule'
        : canSend
          ? 'Ready to send'
          : validation
            ? 'Needs review'
            : 'Checks unavailable';

  const courseRow = (item, { removable, mandatory = false }) => {
    const id = String(item.course._id);
    const active = id === activeId;
    const required = requiredTypes(item.course).length;
    const placed = required - toPlace(item).length;
    return (
      <Box
        key={id}
        id={`draft-course-${id}`}
        sx={{
          ...(active ? liquid.tile : { border: '1px solid transparent', borderTop: hairline }),
          borderRadius: active ? `${radius.tile}px` : 0,
          my: active ? 0.5 : 0,
        }}
      >
        <ButtonBase
          onClick={() => setPicked({ courseId: id, type: toPlace(item)[0] })}
          aria-pressed={active}
          sx={{
            display: 'flex',
            width: '100%',
            alignItems: 'baseline',
            flexWrap: 'wrap',
            columnGap: 1,
            rowGap: 0.375,
            textAlign: 'left',
            borderRadius: `${radius.tile}px`,
            px: 1.25,
            py: 0.875,
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-focusVisible': {
              outline: '2px solid',
              outlineColor: 'accent.500',
              outlineOffset: -2,
            },
          }}
        >
          <Box sx={{ flex: '1 1 170px', minWidth: 0 }}>
            <Typography
              sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.25, overflowWrap: 'anywhere' }}
            >
              {item.course.name}
            </Typography>
            <Typography sx={{ fontFamily: monoFamily, fontSize: 12, color: 'text.secondary' }}>
              {item.course.code} · {item.course.creditHours} hrs
            </Typography>
          </Box>
          <Typography
            component="span"
            variant="caption"
            sx={{
              color:
                !item.saving && required > 0 && placed === required
                  ? 'success.main'
                  : 'text.secondary',
            }}
          >
            {/* `saving`: the server has not confirmed the course and its sessions yet */}
            {item.saving
              ? 'Adding…'
              : `${placed} of ${required} ${required === 1 ? 'group' : 'groups'} placed`}
          </Typography>
        </ButtonBase>

        {active && (
          <Box sx={{ mx: 1.25, pb: 0.75, pt: 0.75, borderTop: hairline }}>
            {activeTypes.length > 1 && (
              <PillTabs
                label="Session"
                value={activeType}
                onChange={(type) => setPicked({ courseId: id, type })}
                items={activeTypes.map((type) => ({ value: type, label: labelFor(type) }))}
                sx={{
                  mb: 0.625,
                  gap: 0.5,
                  '& [role="tab"]': { px: 1.25, height: 30, fontSize: 12 },
                }}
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
              <Box sx={{ maxHeight: 236, overflowY: 'auto', scrollbarGutter: 'stable' }}>
                {groups.map((group) => {
                  const usable = open(group) && !readOnly;
                  const best = bestFit?._id === group._id;
                  const capacity =
                    typeof group.capacity === 'number'
                      ? `${group.remainingCapacity}/${group.capacity} seats open`
                      : `${group.remainingCapacity} seats open`;
                  const state = group.held
                    ? 'Placed'
                    : group.full
                      ? 'Full'
                      : group.clashesWith
                        ? 'Clashes'
                        : '';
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
                        display: 'grid',
                        gridTemplateColumns: 'minmax(0, 1fr) auto',
                        width: '100%',
                        alignItems: 'start',
                        columnGap: 0.75,
                        rowGap: 0.125,
                        px: 0.75,
                        py: 0.625,
                        borderTop: hairline,
                        borderRadius: 1,
                        fontSize: 12,
                        textAlign: 'left',
                        cursor: usable ? 'grab' : 'default',
                        bgcolor: group.held ? 'action.selected' : 'transparent',
                        '&.Mui-disabled': { color: group.held ? 'text.primary' : 'text.secondary' },
                        '&:hover': usable ? { bgcolor: 'action.hover' } : undefined,
                        '&.Mui-focusVisible': {
                          outline: '2px solid',
                          outlineColor: 'accent.500',
                          outlineOffset: -2,
                        },
                      }}
                    >
                      <Box component="span" sx={{ fontWeight: 600 }}>
                        Group {group.groupNumber}
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          color: group.held
                            ? 'success.main'
                            : state
                              ? 'error.main'
                              : 'text.secondary',
                          textAlign: 'right',
                        }}
                      >
                        {state || (best ? 'Best fit' : '')}
                      </Box>
                      <Box
                        component="span"
                        sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                      >
                        {(group.meetings ?? []).map((meeting) => (
                          <Box
                            component="span"
                            key={`${meeting.day}-${meeting.startTime}-${meeting.endTime}`}
                            sx={{ display: 'block' }}
                          >
                            {shortDay(meeting.day)}{' '}
                            {meeting.startTime && meeting.endTime
                              ? `${meeting.startTime}–${meeting.endTime}`
                              : 'Time pending'}
                          </Box>
                        ))}
                        {!group.meetings?.length && 'Time pending'}
                      </Box>
                      <Box
                        component="span"
                        sx={{
                          color: 'text.secondary',
                          textAlign: 'right',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {capacity}
                      </Box>
                    </ButtonBase>
                  );
                })}
              </Box>
            )}
            {!readOnly && (assigned || removable) && (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5 }}>
                {assigned && (
                  <Button size="small" variant="text" onClick={unplace}>
                    Remove this group
                  </Button>
                )}
                {removable && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setRemoving(item.course)}
                    sx={{
                      ml: 'auto',
                      px: 0.75,
                      color: 'text.secondary',
                      '&:hover': { color: 'error.main' },
                    }}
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
    // One screen, no page scroll: courses, the week, and the checks with the survivability score
    // sit side by side and share the height left under the page header (PageLayout gives it to
    // `.page-fill`). A long course list or a long list of issues scrolls inside its own column.
    <Box
      className="page-fill"
      sx={{
        display: 'grid',
        gap: 2,
        alignItems: { xs: 'start', lg: 'stretch' },
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr)',
          lg: '300px minmax(0, 1fr) 332px',
        },
        gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        flex: { md: '1 1 0' },
        minHeight: 0,
        // below the three-column width the steps stack and scroll inside the page's frame
        overflowY: { md: 'auto', lg: 'visible' },
      }}
    >
      {/* 1 · courses */}
      <Panel
        sx={{
          display: 'flex',
          flexDirection: 'column',
          p: '18px',
          minHeight: 0,
          minWidth: 0,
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

        <Box sx={{ mt: 1 }} />
        {/* REQ-70: viewing the eligible courses is always possible, read-only included; only
            adding them waits (the reason is shown here and in the dialog) */}
        <Button
          fullWidth
          variant="outlined"
          startIcon={addBlockedReason ? undefined : <AddRounded />}
          disabled={reconnecting}
          onClick={() => setAdding(true)}
        >
          {addBlockedReason ? 'View eligible courses' : 'Add eligible courses'}
          {!readOnly && typeof hourLimit === 'number'
            ? ` · ${Math.max(0, hourLimit - hours)} hours left`
            : ''}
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
          minWidth: 0,
          minHeight: 0,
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
            Scheduling preferences
          </Typography>
          {data?.preference ? (
            <StudentPreferences preference={data.preference} />
          ) : (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              No preferences submitted.
            </Typography>
          )}
        </Box>

        <Box
          role="grid"
          aria-label="Week"
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gap: '5px',
            gridTemplateColumns: {
              xs: `25px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
              sm: `44px repeat(${DAY_SLOTS.length}, minmax(0, 1fr))`,
            },
            // on a wide screen the days share the card's height; stacked, they keep a fixed one
            gridTemplateRows: {
              xs: `44px repeat(${scheduleDays.length}, minmax(${items.length ? 62 : 34}px, auto))`,
              lg: `30px repeat(${scheduleDays.length}, minmax(0, 1fr))`,
            },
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
                  flexDirection: { xs: 'column', sm: 'row' },
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 0,
                  gap: 0.5,
                  fontSize: { xs: 10, sm: 11.5 },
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
                          p: { xs: '4px 3px', sm: '5px 8px' },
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
                          sx={{
                            fontFamily: monoFamily,
                            fontSize: { xs: 10, sm: 12 },
                            overflowWrap: 'anywhere',
                          }}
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
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                            {labelFor(placedSlot.type)} {placedSlot.groupNumber}
                          </Box>
                          <Box
                            component="span"
                            aria-label={labelFor(placedSlot.type) + ' ' + placedSlot.groupNumber}
                            sx={{ display: { xs: 'inline', sm: 'none' } }}
                          >
                            {{ LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' }[placedSlot.type]}{' '}
                            {placedSlot.groupNumber}
                          </Box>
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
                        aria-label={`Place ${labelFor(activeType)} ${group.groupNumber} on ${labelFor(day)} ${ORDINALS[period]}, ${group.remainingCapacity} seats available`}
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
                          sx={{
                            display: { xs: 'none', sm: 'inline' },
                            fontFamily: monoFamily,
                            fontSize: 10.5,
                            color: 'text.secondary',
                          }}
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

      {/* 3 · check and send, with the survivability score: the third column */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          minWidth: 0,
          minHeight: 0,
          overflowY: { lg: 'auto' },
          '& > *': { flexShrink: 0 },
        }}
      >
        <Box id="draft-survivability" tabIndex={-1} sx={{ scrollMarginTop: 16 }}>
          <SurvivabilityCard
            result={scoreState.result}
            loading={scoring}
            error={scoreState.error}
            onRetry={retryScore}
            compact
          />
        </Box>
        <Panel sx={{ p: { xs: 1.75, sm: 2.25 }, minWidth: 0 }}>
          <StepTitle
            step={3}
            end={
              <StatusChip
                status={canSend ? 'APPROVED' : readOnly ? 'NOT_STARTED' : 'PENDING'}
                label={readiness}
                size="small"
              />
            }
          >
            Check
          </StepTitle>
          {/* REQ-73: the hours in one sentence, from the draft and the server's limit */}
          <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
            {typeof hourLimit === 'number'
              ? `${hours} of ${hourLimit} credit hours used`
              : `${hours} credit hours selected`}
          </Typography>
          <Progress value={hourLimit ? hours / hourLimit : 0} sx={{ height: 5, my: 1 }} />
          {/* REQ-73: selected, allowed, extra and remaining hours while the draft is built.
              Over the limit says so in words, not only in colour */}
          <Box
            component="dl"
            aria-label="Credit hours"
            sx={{
              display: 'grid',
              // four across when the card is wide (stacked layout), two by two in the column
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(4, minmax(0, 1fr))',
                lg: 'repeat(2, minmax(0, 1fr))',
              },
              gap: 1,
              m: 0,
              mb: 1,
            }}
          >
            {[
              { label: 'Selected hours', value: hours },
              {
                label: 'Standard allowance',
                value: allowedHours ?? '—',
                help: isOnProbation
                  ? 'Probation: 25% fewer hours than the standard, rounded up.'
                  : 'The standard allowance for this semester.',
              },
              {
                label: 'Approved extra',
                value: extraHours,
                help: isOnProbation
                  ? 'Probation students cannot get extra hours.'
                  : 'Approved extra hours, once paid or deferred.',
              },
              typeof hourLimit === 'number' && hourLimit - hours < 0
                ? { label: 'Hours over limit', value: hours - hourLimit, over: true }
                : {
                    label: 'Hours left',
                    value: typeof hourLimit === 'number' ? hourLimit - hours : '—',
                  },
            ].map((fact) => (
              <Tooltip key={fact.label} title={fact.help ?? ''} arrow>
                <Box sx={{ minWidth: 0 }} tabIndex={fact.help ? 0 : undefined}>
                  <Box
                    component="dt"
                    sx={{ fontSize: 12, color: fact.over ? 'error.main' : 'text.secondary' }}
                  >
                    {fact.label}
                  </Box>
                  <Box
                    component="dd"
                    sx={{
                      m: 0,
                      fontSize: 16,
                      fontWeight: 600,
                      lineHeight: 1.3,
                      color: fact.over ? 'error.main' : 'inherit',
                    }}
                  >
                    {fact.value}
                  </Box>
                </Box>
              </Tooltip>
            ))}
          </Box>

          {/* REQ-79: every blocking issue once, counted, then the passed checks folded away */}
          <Box
            role="status"
            aria-live="polite"
            sx={{ display: 'flex', alignItems: 'baseline', gap: 1, pt: 1, pb: 0.5 }}
          >
            <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
              {blockerCount
                ? `${blockerCount} ${blockerCount === 1 ? 'issue' : 'issues'} to fix`
                : 'No issues'}
            </Typography>
            {!checked && (
              <Typography variant="body2" sx={{ color: 'text.secondary', ml: 'auto' }}>
                Checking…
              </Typography>
            )}
          </Box>
          {blockerCount > 0 && (
            <Box
              component="ul"
              aria-label="Issues to fix"
              sx={{
                listStyle: 'none',
                m: 0,
                p: 0,
                // Scroll long issue lists within the column so the Send button stays visible.
                maxHeight: { lg: 116 },
                overflowY: { lg: 'auto' },
              }}
            >
              {missingGroups.map(({ course, type }) => (
                <CheckRow
                  key={`group-${course._id}-${type}`}
                  ok={false}
                  action={
                    !readOnly && (
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => chooseGroup(course._id, type)}
                      >
                        Choose {labelFor(type).toLowerCase()} group
                      </Button>
                    )
                  }
                >
                  <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 12 }}>
                    {course.code}
                  </Box>{' '}
                  needs a {labelFor(type).toLowerCase()} group
                </CheckRow>
              ))}
              {serverBlockers.map((issue, index) => (
                <CheckRow key={`${issue.code}-${index}`} ok={false}>
                  {issue.message}
                </CheckRow>
              ))}
            </Box>
          )}
          {passedChecks.length > 0 && (
            <Box sx={{ borderTop: hairline }}>
              <ButtonBase
                onClick={() => setShowPassed((shown) => !shown)}
                aria-expanded={showPassed}
                aria-controls="schedule-passed-checks"
                sx={{
                  display: 'flex',
                  width: '100%',
                  alignItems: 'center',
                  gap: 1,
                  py: 1,
                  borderRadius: 1,
                  fontSize: 13,
                  color: 'text.secondary',
                  '&:hover': { color: 'text.primary' },
                  '&.Mui-focusVisible': {
                    outline: '2px solid',
                    outlineColor: 'accent.500',
                    outlineOffset: -2,
                  },
                }}
              >
                <CheckRounded sx={{ fontSize: 15, color: 'success.main' }} />
                {passedChecks.length} {passedChecks.length === 1 ? 'check' : 'checks'} passed
                <ExpandMoreRounded
                  sx={{
                    ml: 'auto',
                    fontSize: 18,
                    transition: `transform ${duration.fast}s`,
                    transform: showPassed ? 'rotate(180deg)' : 'none',
                  }}
                />
              </ButtonBase>
              <Collapse in={showPassed}>
                <Box
                  component="ul"
                  id="schedule-passed-checks"
                  aria-label="Passed checks"
                  sx={{ listStyle: 'none', m: 0, p: 0, pb: 0.5 }}
                >
                  {passedChecks.map((label) => (
                    <CheckRow key={label} ok compact>
                      {label}
                    </CheckRow>
                  ))}
                </Box>
              </Collapse>
            </Box>
          )}

          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: 1,
              pt: 1.25,
              borderTop: hairline,
            }}
          >
            {!processed && EDITABLE.includes(status) && (
              <>
                <Typography variant="body2" sx={{ color: 'text.secondary', flex: '1 1 230px' }}>
                  {deadlineLock ??
                    (canSend
                      ? 'Marks it Ready for Student Review'
                      : !checked && groupsLeft === 0
                        ? 'Checking the schedule…'
                        : blockerCount
                          ? `Fix the ${blockerCount === 1 ? 'issue' : `${blockerCount} issues`} above to send`
                          : 'Checking the schedule…')}
                </Typography>
                <Button
                  variant={canSend ? 'contained' : 'outlined'}
                  disabled={!canSend || busy}
                  onClick={() => setDialog('ready')}
                >
                  Send to {firstName}
                </Button>
              </>
            )}
            {!coverage && !processed && PROCESSABLE.includes(status) && !requestPending && (
              <Button variant="contained" disabled={busy} onClick={() => setDialog('process')}>
                Process schedule
              </Button>
            )}
            {!coverage && !processed && waitingFor && (
              <>
                <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                  {WAITING_FOR[status]
                    ? `${waitingFor} The schedule can be processed after that.`
                    : waitingFor}
                </Typography>
                {(requestPending || status === 'CHANGE_REQUEST_PENDING') && (
                  <Button
                    variant="outlined"
                    component={RouterLink}
                    to="/advising-slot-change-requests"
                  >
                    Open slot-change requests
                  </Button>
                )}
              </>
            )}
            {!coverage && processed && (
              <Button variant="outlined" disabled={busy} onClick={() => setDialog('reopen')}>
                Reopen schedule
              </Button>
            )}
          </Box>
        </Panel>

        {/* REQ-60: next to the checks, so the companion limits are seen while building */}
        {!coverage && (bachelorEligibility || bachelorSeason) && (
          <Box component="details">
            <Box component="summary" sx={disclosureSummary}>
              Bachelor project{bachelorSeason ? ' · ' + labelFor(bachelorSeason) : ''}
            </Box>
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
          </Box>
        )}

        {user?.role === ROLES.ADVISOR && !readOnly && (
          <Box component="details">
            <Box component="summary" sx={disclosureSummary}>
              Extra hours
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, pb: 1 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {firstName} is allowed {hourLimit ?? '—'} hours this term, including {extraHours}{' '}
                active extra hours.
              </Typography>
              <Button
                size="small"
                variant="outlined"
                component={RouterLink}
                to="/extra-hours-requests/new"
              >
                Request extra hours
              </Button>
            </Box>
          </Box>
        )}
      </Box>

      {/* REQ-70 / REQ-71: the other courses the student may take, in a dialog over the builder.
          Close or Esc closes it */}
      {adding && (
        <EligibleCoursesCard
          api={api}
          onConnectionFailure={onConnectionFailure}
          studentId={studentId}
          studentName={data?.student?.fullName}
          remainingHours={remainingHours}
          draftCourseIds={inDraft}
          draftVersion={version}
          draftSaving={saving || reconnecting}
          onRefreshDraft={onChanged}
          bachelorCounts={bachelorSeason ? bachelorCounts : null}
          onAdd={addBlockedReason ? undefined : addCourse}
          blockedReason={addBlockedReason}
          onClose={() => setAdding(false)}
        />
      )}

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
        onConfirm={() => act((v) => api.markAdvisingReady(studentId, v), 'Sent to the student')}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'process'}
        title="Process this schedule?"
        message="This finalises the schedule. The student can download it and can no longer request slot changes."
        confirmLabel="Process"
        loading={busy}
        onConfirm={() => act((v) => api.processAdvising(studentId, v), 'Schedule processed')}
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
          act((v) => api.reopenAdvising(studentId, v, reason.trim()), 'Schedule reopened');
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
