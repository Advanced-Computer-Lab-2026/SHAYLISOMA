// Sprint 3 seed timelines: a realistic timetable of quizzes, deadlines, midterms and finals for
// every seeded offering, built from the term's own dates.
//
// How the exams are laid out, and why:
// - One semester of one major sits its exams together, so inside a cohort there is never more
//   than one exam a day and always a free day between two exams (every other teaching day).
// - Midterms: neighbouring semesters use alternate days (even semesters Sat/Mon/Wed, odd ones
//   Sun/Tue/Thu), so a course repeated from the semester before puts exams on back-to-back
//   days. Semesters two apart share days but start at a different point of the window.
// - Finals: semesters share days in pairs (2-3, 4-5, 6-7 …) at different sittings, so a
//   course repeated from the semester before can put two finals on one day. A few pairs of
//   semesters further apart share both the day and the sitting: a real clash.
// So a student on their own semester's courses scores well, and the score drops for exactly
// the students it is for: the ones mixing semesters.
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { ASSESSMENT_TYPES, COURSE_TYPES } from '../../constants/enums.js';
import { TIMEZONE } from '../../constants/rules.js';
import { COURSES, SEMESTER_OVERRIDES } from './courses.js';
import { CourseOffering } from '../../models/CourseOffering.js';
import { timelineProblems } from '../../services/courseTimeline.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const SITTINGS = [
  ['09:00', '11:00'],
  ['12:00', '14:00'],
  ['15:00', '17:00'],
];
// Teaching days since the first teaching day, six to a week (Saturday to Thursday)
const WINDOWS = {
  // teaching weeks 7 to 9: nine every-other-day places
  [ASSESSMENT_TYPES.MIDTERM]: { start: 36, places: 9 },
  // the four exam weeks after the 15 teaching weeks: twelve places
  [ASSESSMENT_TYPES.FINAL]: { start: 90, places: 12 },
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
  const pool = coursePool(major, semester);
  const rank = pool.findIndex((candidate) => candidate.code === course.code);
  // a course outside the catalogue (a demo elective) goes after the cohort's own courses
  return rank >= 0 ? rank : pool.length + (hashOf(course.code) % 2);
}

function exam(course, type, term, major, semester) {
  const isFinal = type === ASSESSMENT_TYPES.FINAL;
  const { start, places } = WINDOWS[type];
  const rank = rankFor(course, major, semester) % (places * 2);
  // Which of the two alternating day sets this semester uses. Midterms alternate semester by
  // semester; finals alternate in pairs (2-3, 4-5, 6-7 …), so the semester before shares days.
  const parity = (isFinal ? Math.floor(semester / 2) : semester) % 2;
  // where in the window this semester starts, so semesters sharing days do not line up
  const turn = Math.floor(semester / 2) * 2 + (isFinal ? 3 : 0);
  // a cohort with more courses than places spills onto the other day set
  const spill = rank >= places;
  const place = ((spill ? rank - places : rank) + turn) % places;
  const day = start + place * 2 + (spill ? 1 - parity : parity);
  const sitting =
    ((isFinal ? semester : Math.floor(semester / 2)) + (major === 'DMET' ? 1 : 0)) %
    SITTINGS.length;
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

// Runs last. Several seeders create their own published offerings after the main one (demo
// electives, evaluation fixtures); this gives a timeline to every published offering that
// still has no midterm or final, so no seeded schedule shows "Not enough data".
export const courseTimelinesSeeder = {
  name: 'Course timelines',

  async run() {
    const offerings = await CourseOffering.find({ isPublished: true })
      .populate('course', 'code majors recommendedSemester labHours')
      .populate('term', 'startDate endDate teachingStartDate');
    let filled = 0;
    let complete = 0;
    for (const offering of offerings) {
      if (!offering.course || !offering.term) continue;
      if (!timelineProblems(offering.assessments, offering.term).length) {
        complete += 1;
        continue;
      }
      const timeline = buildCourseTimeline(offering.course, offering.term, offering.eligibleGroups);
      // a term too short for the standard layout keeps what it has
      if (timelineProblems(timeline, offering.term).length) continue;
      offering.assessments = timeline;
      await offering.save();
      filled += 1;
    }
    return `${complete + filled} of ${offerings.length} published offerings have a timeline (${filled} filled in here)`;
  },
};
