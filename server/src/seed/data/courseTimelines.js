// Sprint 3 seed timelines. Cross-semester CS examples intentionally included:
// - CSEN 301 (semester 3) and CSEN 401 (semester 4) finals share a sitting.
// - CSEN 403 (semester 4) and CSEN 501 (semester 5) finals share a day at different times.
// - CSEN 503 (semester 5) and CSEN 701 (semester 7) finals are on consecutive days.
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { ASSESSMENT_TYPES, COURSE_TYPES } from '../../constants/enums.js';
import { TIMEZONE } from '../../constants/rules.js';
import { COURSES, SEMESTER_OVERRIDES } from './courses.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const SITTINGS = [
  ['09:00', '11:00'],
  ['12:00', '14:00'],
  ['15:00', '17:00'],
];
const EXAM_OVERRIDES = {
  'CSEN 301': { day: 100, sitting: 0 },
  'CSEN 401': { day: 100, sitting: 0 },
  'CSEN 403': { day: 101, sitting: 0 },
  'CSEN 501': { day: 101, sitting: 1 },
  'CSEN 503': { day: 100, sitting: 0 },
  'CSEN 701': { day: 101, sitting: 0 },
};

const hashOf = (value) =>
  [...String(value)].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 7);
const semesterOf = (course, major) =>
  SEMESTER_OVERRIDES[course.code]?.[major] ?? course.recommendedSemester;
const dayAt = (term, weeks, day) =>
  dayjs(term.teachingStartDate)
    .tz(TIMEZONE)
    .startOf('day')
    .add(weeks * 7 + day, 'day')
    .format('YYYY-MM-DD');
const gucDayAt = (term, offset) => dayAt(term, Math.floor(offset / 6), offset % 6);
const coursePool = (major, semester) =>
  COURSES.filter(
    (candidate) =>
      candidate.majors.includes(major) &&
      (semesterOf(candidate, major) === semester ||
        (candidate.type === COURSE_TYPES.ELECTIVE && semester >= 9)),
  ).sort((a, b) => a.code.localeCompare(b.code));

function rankFor(course, major, semester) {
  const rank = coursePool(major, semester).findIndex((candidate) => candidate.code === course.code);
  return rank >= 0 ? rank : hashOf(`${course.code}:${major}:${semester}`) % 12;
}

function exam(course, type, term, major, semester) {
  const override = type === ASSESSMENT_TYPES.FINAL ? EXAM_OVERRIDES[course.code] : null;
  const rank = rankFor(course, major, semester);
  const day = override?.day ?? (type === ASSESSMENT_TYPES.MIDTERM ? 36 + rank : 90 + rank);
  const sitting =
    override?.sitting ?? (hashOf(`${course.code}:${type}`) + semester) % SITTINGS.length;
  const [startTime, endTime] = SITTINGS[sitting];
  return { date: gucDayAt(term, day), startTime, endTime };
}

// Pure and deterministic: all calendar dates come from the supplied term, never from today.
export function buildCourseTimeline(course, term, eligibleGroups = []) {
  const cohort = eligibleGroups[0] ?? {
    major: course.majors[0],
    semester: course.recommendedSemester,
  };
  const major = cohort.major;
  const semester = Number(cohort.semester);
  const seed = hashOf(course.code);
  const midterm = exam(course, ASSESSMENT_TYPES.MIDTERM, term, major, semester);
  const final = exam(course, ASSESSMENT_TYPES.FINAL, term, major, semester);
  const quizzes = 2 + (seed % 2);
  const timeline = Array.from({ length: quizzes }, (_, index) => ({
    type: ASSESSMENT_TYPES.QUIZ,
    title: `Quiz ${index + 1}`,
    date: dayAt(term, 2 + index * 4 + (seed % 2), (seed + index) % 6),
    startTime: null,
    endTime: null,
    weight: 5,
    isTentative: false,
  }));
  timeline.push({
    type: ASSESSMENT_TYPES.MIDTERM,
    title: 'Midterm',
    ...midterm,
    weight: 25 + (seed % 6),
    isTentative: false,
  });
  if (course.labHours > 0) {
    timeline.push(
      {
        type: ASSESSMENT_TYPES.PROJECT,
        title: 'Project proposal',
        date: dayAt(term, 9, seed % 6),
        startTime: null,
        endTime: null,
        weight: 10,
        isTentative: false,
      },
      {
        type: ASSESSMENT_TYPES.PROJECT,
        title: 'Project deadline',
        date: dayAt(term, 12, (seed + 2) % 6),
        startTime: null,
        endTime: null,
        weight: 15,
        isTentative: false,
      },
    );
  }
  timeline.push({
    type: ASSESSMENT_TYPES.FINAL,
    title: 'Final exam',
    ...final,
    weight: 40,
    isTentative: false,
  });
  if (seed % 2 === 0)
    timeline.push({
      type: ASSESSMENT_TYPES.ANNOUNCEMENT,
      title: 'Project teams announced',
      date: dayAt(term, 5, (seed + 3) % 6),
      startTime: null,
      endTime: null,
      weight: null,
      isTentative: false,
    });
  return timeline;
}
