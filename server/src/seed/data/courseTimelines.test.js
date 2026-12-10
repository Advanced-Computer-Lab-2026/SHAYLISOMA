import assert from 'node:assert/strict';
import test from 'node:test';
import { timelineProblems } from '../../services/courseTimeline.js';
import { createOfferingSchema } from '../../validators/courseOffering.validators.js';
import { COURSES, SEMESTER_OVERRIDES } from './courses.js';
import { termCalendar } from './calendar.js';
import { buildCourseTimeline } from './courseTimelines.js';

const ID = '0123456789abcdef01234567';
const term = termCalendar(new Date('2026-10-11T12:00:00Z'));
const semesterOf = (course, major) =>
  SEMESTER_OVERRIDES[course.code]?.[major] ?? course.recommendedSemester;

test('generated published timelines are valid, dated in term, and avoid Fridays', () => {
  for (const course of COURSES) {
    const groups = course.majors.map((major) => ({ major, semester: semesterOf(course, major) }));
    const timeline = buildCourseTimeline(course, term, groups);
    assert.deepEqual(timelineProblems(timeline, term), []);
    createOfferingSchema.parse({
      course: ID,
      term: ID,
      eligibleGroups: groups,
      assessments: timeline,
    });
    for (const entry of timeline) {
      const weekday = new Date(`${entry.date}T00:00:00Z`).getUTCDay();
      assert.notEqual(weekday, 5, `${course.code} has a Friday entry`);
      if (entry.type === 'MIDTERM' || entry.type === 'FINAL')
        assert.ok(entry.startTime && entry.endTime);
    }
  }
});

test('same major and semester never have two midterms or finals on one day', () => {
  for (const major of ['CS', 'DMET']) {
    for (let semester = 1; semester <= 10; semester += 1) {
      const exams = COURSES.filter(
        (course) => course.majors.includes(major) && semesterOf(course, major) === semester,
      ).flatMap((course) =>
        buildCourseTimeline(course, term, [{ major, semester }]).filter((entry) =>
          ['MIDTERM', 'FINAL'].includes(entry.type),
        ),
      );
      for (const type of ['MIDTERM', 'FINAL']) {
        const dates = exams.filter((entry) => entry.type === type).map((entry) => entry.date);
        assert.equal(new Set(dates).size, dates.length, `${major} ${semester} has a ${type} clash`);
      }
    }
  }
});

test('timeline generation is deterministic', () => {
  const course = COURSES.find((candidate) => candidate.code === 'CSEN 301');
  const groups = [{ major: 'CS', semester: 3 }];
  assert.deepEqual(
    buildCourseTimeline(course, term, groups),
    buildCourseTimeline(course, term, groups),
  );
});

const DAY = 86400000;
const stamp = (entry) => new Date(`${entry.date}T00:00:00Z`).getTime();
const csExams = (semester) =>
  COURSES.filter((course) => course.majors.includes('CS') && semesterOf(course, 'CS') === semester)
    .flatMap((course) => buildCourseTimeline(course, term, [{ major: 'CS', semester }]))
    .filter((entry) => ['MIDTERM', 'FINAL'].includes(entry.type));

test('inside a semester there is a free day between any two exams', () => {
  for (let semester = 1; semester <= 8; semester += 1) {
    const days = csExams(semester)
      .map(stamp)
      .sort((x, y) => x - y);
    days.forEach((day, index) => {
      if (index) assert.ok(day - days[index - 1] >= 2 * DAY, `CS ${semester} exams back to back`);
    });
  }
});

test('repeating a course from the semester before: midterms back to back, finals can share a day', () => {
  const of = (semester, type) => csExams(semester).filter((entry) => entry.type === type);
  const shared = (a, b, type) => {
    const days = new Set(of(a, type).map((entry) => entry.date));
    return of(b, type).filter((entry) => days.has(entry.date)).length;
  };
  for (let semester = 1; semester < 8; semester += 1)
    assert.equal(shared(semester, semester + 1, 'MIDTERM'), 0, `CS ${semester} midterms`);
  const backToBack = of(4, 'MIDTERM').some((exam) =>
    of(5, 'MIDTERM').some((other) => Math.abs(stamp(exam) - stamp(other)) === DAY),
  );
  assert.ok(backToBack, 'CS 4 and 5 have midterms on consecutive days');
  assert.ok(shared(4, 5, 'FINAL') > 0, 'CS 4 and 5 share at least one final day');
  assert.ok(shared(3, 5, 'MIDTERM') > 0, 'CS 3 and 5 share at least one midterm day');
});

test('some cross-semester pairs sit at the same time, and some only share the day', () => {
  let sameTime = 0;
  let sameDayOnly = 0;
  for (let a = 1; a <= 10; a += 1)
    for (let b = a + 1; b <= 10; b += 1)
      for (const first of csExams(a))
        for (const second of csExams(b)) {
          if (first.date !== second.date) continue;
          if (first.startTime === second.startTime) sameTime += 1;
          else sameDayOnly += 1;
        }
  assert.ok(sameTime > 0, 'no real clash anywhere in the seed');
  assert.ok(sameDayOnly > sameTime, 'same-time clashes should be the rarer case');
});
