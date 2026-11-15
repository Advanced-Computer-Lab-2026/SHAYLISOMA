import assert from 'node:assert/strict';
import test from 'node:test';
import { COURSE_TYPES, MAJORS } from '../../constants/enums.js';
import { parseCourseCsv } from '../../services/courseImport.service.js';
import { createOfferingSchema } from '../../validators/courseOffering.validators.js';
import { COURSES, coursesCsv } from './courses.js';
import { STUDY_GROUPS_PER_COHORT, TUTORIALS_PER_GROUP, planWinterOfferings } from './offerings.js';

const FAKE_ID = '0123456789abcdef01234567';
const overlaps = (a, b) => a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime;
const plan = planWinterOfferings();

test('Evaluation DB: every curriculum course, 10 electives and the language courses pass the REQ-128 import rules', () => {
  const parsed = parseCourseCsv(Buffer.from(coursesCsv()));
  assert.equal(parsed.length, COURSES.length);
  assert.equal(COURSES.filter((c) => c.type === COURSE_TYPES.ELECTIVE).length, 10);
  for (const code of [
    'CSEN 102',
    'CHEMP 102',
    'PHYST 301',
    'DMET 502',
    'CSEN 1003',
    'DMET 1003',
    'SEM 1001',
    'DE 404',
    'AS 102',
  ]) {
    assert.ok(
      parsed.some((c) => c.code === code),
      `${code} is in the catalogue`,
    );
  }
  assert.equal(parsed.find((c) => c.code === 'DMET 502').creditHours, 6); // AGENTS.md §12
  // Req 60: humanities are German courses, Seminar, Introduction to Management and Project Management
  const humanities = parsed
    .filter((c) => c.type === 'HUMA')
    .map((c) => c.code)
    .sort();
  assert.deepEqual(humanities, [
    'DE 101',
    'DE 202',
    'DE 303',
    'DE 404',
    'HUMA 1001',
    'MNGT 601',
    'SEM 1001',
  ]);
  const codes = new Set(parsed.map((c) => c.code));
  for (const course of parsed) {
    for (const prerequisite of course.prerequisites)
      assert.ok(codes.has(prerequisite), `${course.code} needs ${prerequisite}`);
  }
});

test('REQ-22: every offering is valid input for POST /course-offerings', () => {
  assert.equal(plan.offerings.length, COURSES.length);
  for (const { courseCode: _code, ...offering } of plan.offerings) {
    createOfferingSchema.parse({ ...offering, course: FAKE_ID, term: FAKE_ID });
  }
  const unpublished = plan.offerings.filter((o) => !o.isPublished).map((o) => o.courseCode);
  assert.deepEqual(unpublished, ['DMET 911', 'DMET 913']);
});

test('REQ-22: no room is booked twice at the same time', () => {
  const meetings = plan.offerings.flatMap((o) =>
    o.slots.flatMap((s) =>
      s.meetings.map((m) => ({ ...m, who: `${o.courseCode} ${s.type} ${s.groupNumber}` })),
    ),
  );
  for (let i = 0; i < meetings.length; i += 1) {
    for (let j = i + 1; j < meetings.length; j += 1) {
      const [a, b] = [meetings[i], meetings[j]];
      assert.ok(
        !(a.room === b.room && overlaps(a, b)),
        `${a.who} and ${b.who} share ${a.room} on ${a.day} ${a.startTime}`,
      );
    }
  }
});

test('every study group has a clash-free week covering all its courses', () => {
  const semesters = [1, 2, 3, 4, 5, 6, 7, 9, 10];
  assert.equal(plan.studyGroups.length, 2 * semesters.length * STUDY_GROUPS_PER_COHORT);
  for (const group of plan.studyGroups) {
    const label = `${group.major} ${group.semester} group ${group.groupNumber} tutorial ${group.tutorialNumber}`;
    const meetings = group.slots.flatMap((s) => s.meetings.map((m) => ({ ...m, code: s.code })));
    for (let i = 0; i < meetings.length; i += 1) {
      for (let j = i + 1; j < meetings.length; j += 1) {
        assert.ok(
          !overlaps(meetings[i], meetings[j]),
          `${label}: ${meetings[i].code} clashes with ${meetings[j].code}`,
        );
      }
    }
    const semesterOf = (c) =>
      c.code === 'DMET 502' && group.major === MAJORS.CS ? 7 : c.recommendedSemester;
    const expected = COURSES.filter(
      (c) =>
        c.type !== COURSE_TYPES.ELECTIVE &&
        c.majors.includes(group.major) &&
        semesterOf(c) === group.semester,
    );
    for (const course of expected) {
      const types = new Set(group.slots.filter((s) => s.code === course.code).map((s) => s.type));
      if (course.lectureHours)
        assert.ok(types.has('LECTURE'), `${label} attends ${course.code} lectures`);
      if (course.tutorialHours)
        assert.ok(types.has('TUTORIAL'), `${label} has a ${course.code} tutorial`);
      if (course.labHours) assert.ok(types.has('LAB'), `${label} has a ${course.code} lab`);
    }
  }
});

test('a shared lecture never overlaps a tutorial or lab of the same offering (electives too)', () => {
  for (const offering of plan.offerings) {
    const lectures = offering.slots.filter(
      (s) =>
        s.type === 'LECTURE' &&
        s.groupNumber === 1 &&
        offering.slots.filter((x) => x.type === 'LECTURE').length === 1,
    );
    const groupClasses = offering.slots.filter((s) => s.type !== 'LECTURE');
    for (const lecture of lectures.flatMap((s) => s.meetings)) {
      for (const slot of groupClasses) {
        assert.ok(
          slot.meetings.every((m) => !overlaps(m, lecture)),
          `${offering.courseCode} ${slot.type} ${slot.groupNumber} clashes with its lecture`,
        );
      }
    }
  }
});

test('2 curriculum hours = 1 weekly meeting, and capacities fit the groups', () => {
  const mathOffering = plan.offerings.find((o) => o.courseCode === 'MATH 103'); // 4 lecture + 4 tutorial hours
  const lecture = mathOffering.slots.find((s) => s.type === 'LECTURE');
  assert.equal(lecture.meetings.length, 2);
  assert.equal(lecture.capacity, 2 * TUTORIALS_PER_GROUP * 25); // group 1's tutorials of CS + DMET share it
  assert.ok(
    mathOffering.slots
      .filter((s) => s.type === 'TUTORIAL')
      .every((s) => s.meetings.length === 2 && s.capacity === 25),
  );
  const graphics = plan.offerings.find((o) => o.courseCode === 'DMET 502');
  assert.deepEqual(graphics.eligibleGroups, [
    { major: 'CS', semester: 7 },
    { major: 'DMET', semester: 5 },
  ]);
});

test('every semester 9 and 10 study group can fit at least 2 electives (Elective I and II)', () => {
  const electives = plan.offerings.filter(
    (o) => COURSES.find((c) => c.code === o.courseCode).type === COURSE_TYPES.ELECTIVE,
  );
  for (const group of plan.studyGroups.filter((g) => g.semester >= 9)) {
    const mine = group.slots.flatMap((s) => s.meetings);
    const free = (meetings) => meetings.every((m) => !mine.some((x) => overlaps(m, x)));
    const fitting = electives.filter(
      (e) =>
        free(e.slots.find((s) => s.type === 'LECTURE').meetings) &&
        e.slots.some((s) => s.type === 'TUTORIAL' && free(s.meetings)),
    );
    assert.ok(
      fitting.length >= 2,
      `${group.major} ${group.semester} group ${group.groupNumber}: only ${fitting.length} electives fit`,
    );
  }
});
