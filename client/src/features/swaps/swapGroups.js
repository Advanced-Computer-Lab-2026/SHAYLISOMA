import { labelFor } from '../../constants/labels';

// REQ-35–39: how a whole-schedule group is named and compared, from the data the API returns.
// Swap snapshots (my current schedule, a request's groups) store no tutorial number, so a label
// never claims one it does not have: the group number, then the session groups its slots really
// use (e.g. "Lecture 1 · Tutorial 2").

const TYPES = ['LECTURE', 'TUTORIAL', 'LAB'];
const shortDay = (day) => labelFor(day).slice(0, 3);

const slotsOf = (group) => (group?.items ?? []).flatMap((item) => item.slots ?? []).filter(Boolean);

/** "Lecture 1 · Tutorial 2": every session type the group has, with its real group numbers */
export function sessionSummary(group) {
  const slots = slotsOf(group);
  return TYPES.map((type) => {
    const numbers = [...new Set(slots.filter((s) => s.type === type).map((s) => s.groupNumber))]
      .filter((n) => n !== null && n !== undefined)
      .sort((a, b) => a - b);
    return numbers.length ? `${labelFor(type)} ${numbers.join(', ')}` : null;
  })
    .filter(Boolean)
    .join(' · ');
}

/**
 * "Group 92". A template's stored tutorial number is added only when it tells two options of the
 * same group apart (`withTutorial`), and only when the data has one.
 */
export function groupTitle(group, { withTutorial = false } = {}) {
  if (!group) return '—';
  const tutorial =
    withTutorial && group.tutorialNumber ? ` · Tutorial ${group.tutorialNumber}` : '';
  return `Group ${group.groupNumber}${tutorial}`;
}

export const cohortLabel = (group) =>
  group?.major && group?.semester ? `${group.major} · semester ${group.semester}` : '';

/** The group numbers that appear more than once in a list (their options need the tutorial) */
export function sharedGroupNumbers(groups) {
  const counts = new Map();
  for (const group of groups)
    counts.set(group.groupNumber, (counts.get(group.groupNumber) ?? 0) + 1);
  return new Set([...counts].filter(([, n]) => n > 1).map(([number]) => number));
}

export const meetingText = (meeting) =>
  `${shortDay(meeting.day)} ${meeting.startTime}–${meeting.endTime}${meeting.room ? ` · ${meeting.room}` : ''}`;

const sessionText = (slot) =>
  slot
    ? `${labelFor(slot.type)} ${slot.groupNumber} · ${(slot.meetings ?? []).map(meetingText).join(', ')}`
    : '—';

/**
 * Course by course, each session now and after the move. A session "changes" when its group or
 * any meeting time differs. Course sets match by REQ-34, so every course is on both sides.
 */
export function compareGroups(current, desired) {
  const byCode = (group) =>
    new Map(
      (group?.items ?? []).map((item) => [item.course?.code ?? String(item.course?._id), item]),
    );
  const now = byCode(current);
  const next = byCode(desired);
  const codes = [...new Set([...now.keys(), ...next.keys()])].sort();
  return codes.map((code) => {
    const from = now.get(code);
    const to = next.get(code);
    const types = TYPES.filter((type) =>
      [...(from?.slots ?? []), ...(to?.slots ?? [])].some((slot) => slot?.type === type),
    );
    return {
      code,
      name: from?.course?.name || to?.course?.name || '',
      sessions: types.map((type) => {
        const a = from?.slots?.find((slot) => slot?.type === type);
        const b = to?.slots?.find((slot) => slot?.type === type);
        return {
          type,
          from: sessionText(a),
          to: sessionText(b),
          changed: sessionText(a) !== sessionText(b),
        };
      }),
    };
  });
}

export const changeCount = (rows) =>
  rows.reduce((total, row) => total + row.sessions.filter((s) => s.changed).length, 0);
export const sessionCount = (rows) => rows.reduce((total, row) => total + row.sessions.length, 0);
