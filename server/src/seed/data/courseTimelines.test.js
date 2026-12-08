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

test('timeline generation is deterministic and contains the documented cross-semester examples', () => {
  const twice = buildCourseTimeline(
    COURSES.find((course) => course.code === 'CSEN 301'),
    term,
    [{ major: 'CS', semester: 3 }],
  );
  assert.deepEqual(
    twice,
    buildCourseTimeline(
      COURSES.find((course) => course.code === 'CSEN 301'),
      term,
      [{ major: 'CS', semester: 3 }],
    ),
  );
  const finalOf = (code, semester) =>
    buildCourseTimeline(
      COURSES.find((course) => course.code === code),
      term,
      [{ major: 'CS', semester }],
    ).find((entry) => entry.type === 'FINAL');
  const sameTimeA = finalOf('CSEN 301', 3);
  const sameTimeB = finalOf('CSEN 401', 4);
  assert.deepEqual([sameTimeA.date, sameTimeA.startTime], [sameTimeB.date, sameTimeB.startTime]);
  const sameDayA = finalOf('CSEN 403', 4);
  const sameDayB = finalOf('CSEN 501', 5);
  assert.equal(sameDayA.date, sameDayB.date);
  assert.notEqual(sameDayA.startTime, sameDayB.startTime);
  const consecutiveA = finalOf('CSEN 503', 5);
  const consecutiveB = finalOf('CSEN 701', 7);
  assert.equal(
    new Date(`${consecutiveB.date}T00:00:00Z`) - new Date(`${consecutiveA.date}T00:00:00Z`),
    86400000,
  );
});
