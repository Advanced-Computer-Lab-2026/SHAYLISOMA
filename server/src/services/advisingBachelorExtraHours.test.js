// REQ-60: courses taken with the bachelor project are treated as extra hours, so the draft can't
// be sent (REQ-80) or processed (REQ-81) until extra hours cover them (REQ-83–92).
import assert from 'node:assert/strict';
import test from 'node:test';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { collectIssues, ISSUE_CODES } from './advisingScheduleActions.service.js';

// Every query in collectIssues finds nothing: no mandatory courses, no passed prerequisites
function emptyQueries(t) {
  const query = {
    populate: () => query,
    select: () => query,
    session: () => query,
    lean: async () => [],
  };
  t.mock.method(CourseResult, 'find', () => query);
  t.mock.method(CourseOffering, 'find', () => query);
}

const term = { _id: 'term' };
const student = (gpa) => ({
  _id: 'mariam',
  studentProfile: { major: 'CS', currentSemester: 9, gpa, academicStanding: 'GOOD_STANDING' },
});
const course = (code, creditHours) => ({
  _id: code,
  code,
  creditHours,
  type: 'CORE',
  lectureHours: 0,
  tutorialHours: 0,
  labHours: 0,
  prerequisites: [],
});
const draft = (bachelorProject, courses) => ({
  bachelorProject,
  items: courses.map((c) => ({ course: c, slots: [] })),
});
const companions = [course('CSEN 901', 4), course('CSEN 1001', 3)];
const bachelorIssues = ({ issues }) =>
  issues.filter((found) => found.code === ISSUE_CODES.BACHELOR_EXTRA_HOURS);

test('REQ-60 companion courses without extra hours block the schedule', async (t) => {
  emptyQueries(t);
  const result = await collectIssues(student(2.1), term, draft({ season: 'WINTER' }, companions), {
    extraHours: 3,
  });
  const [found] = bachelorIssues(result);
  assert.ok(found, 'expected a bachelor extra-hours issue');
  assert.match(found.message, /7 needed, 3 approved/);
});

test('REQ-60 companion courses covered by active extra hours are fine', async (t) => {
  emptyQueries(t);
  const result = await collectIssues(student(2.1), term, draft({ season: 'WINTER' }, companions), {
    extraHours: 7,
  });
  assert.equal(bachelorIssues(result).length, 0);
});

test('REQ-60 a probation student cannot take courses with the project', async (t) => {
  emptyQueries(t);
  const result = await collectIssues(student(3.8), term, draft({ season: 'SPRING' }, companions), {
    extraHours: 0,
  });
  const [found] = bachelorIssues(result);
  assert.ok(found);
  assert.match(found.message, /probation students cannot get extra hours/);
});

test('REQ-60 the extra-hours rule only applies with the project', async (t) => {
  emptyQueries(t);
  const withoutProject = await collectIssues(student(2.1), term, draft(null, companions), {
    extraHours: 0,
  });
  assert.equal(bachelorIssues(withoutProject).length, 0);

  const projectAlone = await collectIssues(student(2.1), term, draft({ season: 'WINTER' }, []), {
    extraHours: 0,
  });
  assert.equal(bachelorIssues(projectAlone).length, 0);
});
