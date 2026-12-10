import { labelFor } from '../../constants/labels.js';

// REQ-35–39: how a whole-schedule group is named and compared, from the data the API returns.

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

/** Older snapshots can lack a tutorial number. Never infer it from a course's slot number. */
export function groupTitle(group) {
  if (!group) return '—';
  const tutorial = group.tutorialNumber ? ` · Tutorial ${group.tutorialNumber}` : '';
  return `Group ${group.groupNumber}${tutorial}`;
}

export const cohortLabel = (group) =>
  group?.major && group?.semester ? `${group.major} · semester ${group.semester}` : '';

// REQ-35: each eligible tutorial has its own template ID, including tutorials in the same group.
export function toggleDestination(ids, templateId) {
  return ids.includes(templateId) ? ids.filter((id) => id !== templateId) : [...ids, templateId];
}

export function toggleDestinationPreview({ selectedIds, compareId }, id, defaultPreviewId) {
  const wasSelected = selectedIds.includes(id);
  const nextIds = toggleDestination(selectedIds, id);
  if (!wasSelected) return { selectedIds: nextIds, compareId: id };
  if (!nextIds.length) return { selectedIds: nextIds, compareId: null };
  return {
    selectedIds: nextIds,
    compareId: (compareId ?? defaultPreviewId) === id ? nextIds.at(-1) : compareId,
  };
}

/** Different cohorts may reuse a group and tutorial number in the same term. */
export function destinationTitle(group, alternatives) {
  const title = groupTitle(group);
  const cohort = cohortLabel(group);
  return cohort &&
    alternatives.some((other) => groupTitle(other) === title && cohortLabel(other) !== cohort)
    ? `${title} (${cohort})`
    : title;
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
