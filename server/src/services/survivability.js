// Sprint 3 · Survivability score. How hard a schedule's term will be, read from the timelines
// of its courses: exams that collide, exams on one day, exams with no day between them, and
// weeks where too much is due at once. Pure functions (no database): the service loads the
// courses and their timelines, this file does the arithmetic.
//
// The score is guidance for the advisor and the student. It never blocks sending or processing
// a schedule; it says what the term will feel like and names the reasons.
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import { ASSESSMENT_TYPES } from '../constants/enums.js';
import { REQUIRED_TO_PUBLISH, assessmentName, cairoDay } from './courseTimeline.js';

dayjs.extend(utc);

const { QUIZ, MIDTERM, FINAL, PROJECT, ANNOUNCEMENT } = ASSESSMENT_TYPES;
const EXAMS = [MIDTERM, FINAL];

// How much one item weighs on its week. A week above WEEK_LIMIT points is a heavy week: two
// exams fit (8), two exams and a quiz do not. A final weighs the same as a midterm on purpose:
// finals always fall in the few exam weeks, so two of them in one week is normal, not a warning.
export const LOAD = { [QUIZ]: 1, [PROJECT]: 2, [MIDTERM]: 4, [FINAL]: 4 };
export const WEEK_LIMIT = 8;
// The parts of the score and their share of it
const SHARE = { examDays: 0.4, rest: 0.25, weeks: 0.35 };
// Where each part reaches zero. They are fixed counts, not shares of the schedule's size, so
// adding a course can add problems but can never make the score go up.
const SAME_DAY_FLOOR = 3; // pairs of exams sharing a day
const NO_REST_FLOOR = 6; // exam days straight after another exam day
const OVERLOAD_FLOOR = 30; // points over the weekly limit, summed over the term
// A schedule with two exams at the same time can never score above this
const BLOCKED_CAP = 40;

export const BANDS = Object.freeze({
  COMFORTABLE: 'COMFORTABLE',
  MANAGEABLE: 'MANAGEABLE',
  TOUGH: 'TOUGH',
  VERY_TOUGH: 'VERY_TOUGH',
  NOT_POSSIBLE: 'NOT_POSSIBLE',
});
const bandFor = (score) =>
  score >= 80
    ? BANDS.COMFORTABLE
    : score >= 60
      ? BANDS.MANAGEABLE
      : score >= 40
        ? BANDS.TOUGH
        : BANDS.VERY_TOUGH;

const day = (date) => dayjs.utc(`${date}T00:00:00Z`);
const longDate = (date) => day(date).format('ddd D MMM');
const overlaps = (a, b) =>
  a.startTime && b.startTime && a.startTime < b.endTime && b.startTime < a.endTime;
const names = (events) => events.map((event) => `${event.code} ${assessmentName(event.type)}`);

/**
 * Scores one set of courses.
 *
 *   term     { startDate }             week 1 starts on the term's first day
 *   courses  [{ _id, code, name, assessments }]   `assessments` is the offering's timeline,
 *            or null / [] when the course has no offering or no timeline this term
 *
 * Returns { score, band, complete, missing, blocked, parts, reasons, weeks, events }.
 * `complete` is false when a course has no midterm or final on record: the number then covers
 * only what is known, and the page must say so instead of presenting it as the score.
 */
export function scoreSchedule(term, courses) {
  const missing = courses
    .filter((course) =>
      REQUIRED_TO_PUBLISH.some(
        (type) => !(course.assessments ?? []).some((entry) => entry.type === type),
      ),
    )
    .map((course) => ({ _id: course._id, code: course.code, name: course.name }));

  const firstDay = day(cairoDay(term.startDate));
  const events = courses
    .flatMap((course) =>
      (course.assessments ?? [])
        .filter((entry) => entry.type !== ANNOUNCEMENT)
        .map((entry) => ({
          courseId: course._id,
          code: course.code,
          type: entry.type,
          title: entry.title,
          date: entry.date,
          startTime: entry.startTime ?? null,
          endTime: entry.endTime ?? null,
          weight: entry.weight ?? null,
          isTentative: Boolean(entry.isTentative),
          week: Math.floor(day(entry.date).diff(firstDay, 'day') / 7) + 1,
        })),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''),
    );
  const exams = events.filter((event) => EXAMS.includes(event.type));
  const reasons = [];

  // 1. exams on the same day: at the same time (cannot be sat) or one after another
  const examsByDay = new Map();
  for (const exam of exams) examsByDay.set(exam.date, [...(examsByDay.get(exam.date) ?? []), exam]);
  let sameTime = 0;
  let sameDay = 0;
  for (const [date, list] of examsByDay) {
    if (list.length < 2) continue;
    const clashing = list.filter((exam) =>
      list.some((other) => other !== exam && overlaps(exam, other)),
    );
    if (clashing.length) {
      sameTime += clashing.length - 1;
      reasons.push({
        kind: 'SAME_TIME',
        severity: 3,
        week: list[0].week,
        text: `${names(clashing).join(' and ')} are at the same time on ${longDate(date)}`,
      });
    }
    const separate = list.length - 1 - Math.max(0, clashing.length - 1);
    if (separate > 0) {
      sameDay += separate;
      if (!clashing.length || list.length > clashing.length)
        reasons.push({
          kind: 'SAME_DAY',
          severity: 2,
          week: list[0].week,
          text: `${list.length} exams on ${longDate(date)}: ${names(list).join(', ')}`,
        });
    }
  }

  // 2. no day to rest: an exam day straight after another exam day
  const examDays = [...examsByDay.keys()].sort();
  let noRest = 0;
  examDays.forEach((date, index) => {
    if (!index || day(date).diff(day(examDays[index - 1]), 'day') !== 1) return;
    noRest += 1;
    reasons.push({
      kind: 'NO_REST',
      severity: 1,
      week: examsByDay.get(date)[0].week,
      text: `No day between ${names(examsByDay.get(examDays[index - 1])).join(', ')} (${longDate(examDays[index - 1])}) and ${names(examsByDay.get(date)).join(', ')} (${longDate(date)})`,
    });
  });

  // 3. heavy weeks
  const byWeek = new Map();
  for (const event of events) byWeek.set(event.week, [...(byWeek.get(event.week) ?? []), event]);
  const weeks = [...byWeek.entries()]
    .sort(([a], [b]) => a - b)
    .map(([week, list]) => {
      const load = list.reduce((total, event) => total + (LOAD[event.type] ?? 0), 0);
      return {
        week,
        startsOn: firstDay.add((week - 1) * 7, 'day').format('YYYY-MM-DD'),
        load,
        heavy: load > WEEK_LIMIT,
        events: list,
      };
    });
  let overload = 0;
  for (const entry of weeks) {
    if (!entry.heavy) continue;
    overload += entry.load - WEEK_LIMIT;
    reasons.push({
      kind: 'HEAVY_WEEK',
      severity: entry.load - WEEK_LIMIT >= 6 ? 2 : 1,
      week: entry.week,
      text: `Week ${entry.week} is heavy: ${names(entry.events).join(', ')}`,
    });
  }

  const share = (value) => Math.round(100 * Math.max(0, Math.min(1, value)));
  const parts = {
    examDays: share(1 - (sameDay + sameTime) / SAME_DAY_FLOOR),
    rest: share(1 - noRest / NO_REST_FLOOR),
    weeks: share(1 - overload / OVERLOAD_FLOOR),
  };
  let score = Math.round(
    SHARE.examDays * parts.examDays + SHARE.rest * parts.rest + SHARE.weeks * parts.weeks,
  );
  const blocked = sameTime > 0;
  if (blocked) score = Math.min(score, BLOCKED_CAP);

  return {
    score,
    band: blocked ? BANDS.NOT_POSSIBLE : bandFor(score),
    complete: missing.length === 0,
    missing,
    blocked,
    parts,
    counts: { courses: courses.length, exams: exams.length, sameTime, sameDay, noRest },
    reasons: reasons.sort((a, b) => b.severity - a.severity || a.week - b.week),
    weeks,
    events,
  };
}
