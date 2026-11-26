// REQ-70: the other courses an advising student is eligible to take in the draft's term.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { User } from '../models/User.js';
import { getEligibleCourses } from './advisingEligibility.service.js';

const advisor = { _id: 'a1', role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } };
const student = {
  _id: 's1',
  studentProfile: { major: 'CS', currentSemester: 5, studentType: 'ADVISING' },
};
const term = { _id: 't1', season: 'WINTER', academicYear: '2026/2027' };

const course = (code, overrides = {}) => ({
  _id: `id-${code}`,
  code,
  name: `Course ${code}`,
  creditHours: 4,
  type: 'CORE',
  majors: ['CS'],
  recommendedSemester: 5,
  offeringSeasons: ['WINTER', 'SPRING'],
  prerequisites: [],
  ...overrides,
});
const passed = course('CSEN 102', { recommendedSemester: 1 });
const taking = course('CSEN 401', { recommendedSemester: 4 });
const springOnly = course('CSEN 506', { offeringSeasons: ['SPRING'] });
const unpublished = course('CSEN 507');
const later = course('CSEN 701', { recommendedSemester: 7 });
const blocked = course('CSEN 503', { prerequisites: ['CSEN 102', 'CSEN 301'] });
const open = course('CSEN 501', { prerequisites: ['CSEN 102'] });
const failed = course('COMM 401', { recommendedSemester: 4 });
const elective = course('CSEN 905', { type: 'ELECTIVE', recommendedSemester: 9 });

const result = (c, status) => ({ course: c, status, academicYear: '2025/2026', period: 'SPRING' });
const offering = (c, semester, major = 'CS') => ({
  course: c,
  eligibleGroups: [{ major, semester }],
});

const chain = (value) => {
  const query = {
    select: () => query,
    populate: () => query,
    sort: () => query,
    lean: async () => value,
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return query;
};

function setup(t, approvedCourseIds = []) {
  t.mock.method(User, 'findOne', () => chain(student));
  t.mock.method(AcademicTerm, 'findOne', () => chain(term));
  t.mock.method(CourseResult, 'find', () =>
    chain([result(passed, 'PASSED'), result(taking, 'IN_PROGRESS'), result(failed, 'FAILED')]),
  );
  t.mock.method(MandatoryRemovalRequest, 'find', () =>
    chain(approvedCourseIds.map((course) => ({ course }))),
  );
  const offeringFind = t.mock.method(CourseOffering, 'find', () =>
    chain([
      offering(passed, 1),
      offering(taking, 4),
      offering(springOnly, 5),
      offering(later, 7),
      offering(blocked, 5),
      offering(open, 5),
      offering(failed, 4),
      // an elective open to CS from semester 5 (not in the CS curriculum list)
      {
        course: elective,
        eligibleGroups: [
          { major: 'DMET', semester: 3 },
          { major: 'CS', semester: 5 },
        ],
      },
    ]),
  );
  t.mock.method(Course, 'find', () =>
    chain([passed, taking, springOnly, unpublished, later, blocked, open, failed]),
  );
  return { offeringFind };
}

test('REQ-70 lists the eligible other courses and why each other course is left out', async (t) => {
  const { offeringFind } = setup(t);

  const data = await getEligibleCourses('s1', advisor);

  // only published offerings of the draft's term, open to the student's major
  assert.deepEqual(offeringFind.mock.calls[0].arguments[0], {
    term: 't1',
    isPublished: true,
    eligibleGroups: { $elemMatch: { major: 'CS' } },
  });
  assert.deepEqual(
    data.eligible.map((c) => [c.code, c.semester]),
    [
      ['CSEN 501', 5],
      ['CSEN 905', 5],
    ],
  );
  assert.deepEqual(Object.fromEntries(data.excluded.map((c) => [c.code, c.reason])), {
    'CSEN 102': 'COMPLETED',
    'CSEN 401': 'IN_PROGRESS',
    'CSEN 506': 'NOT_OFFERED_IN_SEASON',
    'CSEN 507': 'NO_PUBLISHED_OFFERING',
    'CSEN 503': 'MISSING_PREREQUISITES',
    'CSEN 701': 'LATER_SEMESTER',
  });
  assert.deepEqual(data.excluded.find((c) => c.code === 'CSEN 503').missingPrerequisites, [
    'CSEN 301',
  ]);
  // REQ-63: the mandatory (failed) course is shown with the mandatory courses, not here
  assert.equal(
    [...data.eligible, ...data.excluded].some((c) => c.code === 'COMM 401'),
    false,
  );
  assert.deepEqual(data.term, term);
});

test('REQ-70 only Advisors and Coordinators can view the eligible courses', async (t) => {
  setup(t);
  for (const role of ['STUDENT', 'ADMIN'])
    await assert.rejects(getEligibleCourses('s1', { role }), { status: 403 });
});

test('REQ-69 an approved exception stops masking a failed course from eligibility', async (t) => {
  setup(t, [failed._id]);

  const data = await getEligibleCourses('s1', advisor);
  assert.ok(data.eligible.some((entry) => entry.code === 'COMM 401'));
});
