// REQ-59: advising reason, credit-hour allowance, schedule status and bachelor-project eligibility.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

// Isolated HTTP tests use in-memory accounts and never connect to the configured database.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req59-tests-unused';
process.env.JWT_SECRET = 'req59-test-only-secret-with-at-least-32-characters';

const { createApp } = await import('../app.js');
const { Course } = await import('../models/Course.js');
const { CourseResult } = await import('../models/CourseResult.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');
const { bachelorEligibility, getAdvisingSummary } =
  await import('./advisingEligibility.service.js');

// A small CS curriculum: semesters 1–6 plus the English courses, a semester 7 course and the
// CS-semester-7 DMET 502 (curriculum sheet), which are not needed for the project
const course = (code, recommendedSemester, type = 'CORE') => ({
  code,
  name: `Course ${code}`,
  type,
  recommendedSemester,
});
const curriculum = [
  course('SM 101', 1),
  course('AS 102', 1),
  course('CSEN 102', 1),
  course('CSEN 202', 2),
  course('CSEN 301', 3),
  course('CPS 402', 4),
  course('RPW 401', 4),
  course('CSEN 501', 5),
  course('DMET 502', 5),
  course('CSEN 601', 6),
  course('CSEN 701', 7),
  course('CSEN 905', 9, 'ELECTIVE'),
];
const required = curriculum.filter((c) => c.recommendedSemester <= 6 && c.code !== 'DMET 502');
const result = (code, status) => ({ course: { code }, status });
const allPassed = (except = []) =>
  required.filter((c) => !except.includes(c.code)).map((c) => result(c.code, 'PASSED'));

test('REQ-59 eligible when every semester 1–6 course and every English course is complete', () => {
  const eligibility = bachelorEligibility('CS', curriculum, allPassed());
  assert.equal(eligibility.isEligible, true);
  // CS takes DMET 502 in semester 7, so it is not needed; semester 7 and electives neither
  assert.equal(eligibility.requiredCount, required.length);
  assert.equal(eligibility.completedCount, required.length);
  assert.ok(eligibility.english.every((english) => english.isComplete));
});

test('REQ-59 one or two failed semester 1–6 courses are allowed when English is complete', () => {
  const results = [
    ...allPassed(['CSEN 301', 'CSEN 601']),
    result('CSEN 301', 'FAILED'),
    result('CSEN 601', 'FAILED'),
  ];
  const eligibility = bachelorEligibility('CS', curriculum, results);
  assert.equal(eligibility.isEligible, true);
  assert.deepEqual(eligibility.failedCourses, ['CSEN 301', 'CSEN 601']);
  assert.match(eligibility.explanation, /only 2 semester 1–6 courses are failed/);
});

for (const [name, results, message] of [
  [
    'three failed semester 1–6 courses',
    [
      ...allPassed(['CSEN 202', 'CSEN 301', 'CSEN 601']),
      result('CSEN 202', 'FAILED'),
      result('CSEN 301', 'FAILED'),
      result('CSEN 601', 'FAILED'),
    ],
    /3 failed semester 1–6 courses .*at most 2 are allowed/,
  ],
  [
    'an English course (RPW) missing, even with only one failed course',
    [...allPassed(['RPW 401', 'CSEN 301']), result('CSEN 301', 'FAILED')],
    /English courses not complete: RPW 401/,
  ],
  [
    'a failed English course',
    [...allPassed(['CPS 402']), result('CPS 402', 'FAILED')],
    /English courses not complete: CPS 402/,
  ],
  [
    'an unattended semester 1–6 course (unattended is not "failed")',
    [...allPassed(['CSEN 501']), result('CSEN 501', 'UNATTENDED')],
    /Semester 1–6 courses not complete: CSEN 501/,
  ],
  [
    'a semester 1–6 course not taken yet',
    allPassed(['CSEN 601']),
    /Semester 1–6 courses not complete: CSEN 601/,
  ],
]) {
  test(`REQ-59 not eligible with ${name}`, () => {
    const eligibility = bachelorEligibility('CS', curriculum, results);
    assert.equal(eligibility.isEligible, false);
    assert.match(eligibility.explanation, message);
  });
}

test('REQ-59 a missing English course is reported once, on its own line', () => {
  const results = [...allPassed(['CPS 402', 'CSEN 601']), result('CPS 402', 'FAILED')];
  const eligibility = bachelorEligibility('CS', curriculum, results);
  assert.deepEqual(eligibility.failedCourses, []);
  assert.deepEqual(eligibility.incompleteCourses, ['CSEN 601']);
  assert.equal(eligibility.explanation.match(/CPS 402/g).length, 1);
});

test('REQ-59 a failed course passed on a later attempt counts as complete', () => {
  const results = [...allPassed(), result('CSEN 301', 'FAILED')];
  assert.equal(bachelorEligibility('CS', curriculum, results).failedCourses.length, 0);
});

// query chains: every method returns the chain, awaiting it (or .lean()) resolves `value`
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

const advisingStudent = (studentProfile) => ({
  _id: 's1',
  fullName: 'Farida Samir',
  email: 'farida@student.guc.edu.eg',
  studentProfile: {
    studentId: '55-2001',
    studentType: 'ADVISING',
    major: 'CS',
    currentSemester: 7,
    gpa: 3.82,
    completedHours: 142,
    academicStanding: 'PROBATION',
    advisingReason: 'PROBATION',
    assignedAdvisor: { _id: 'a1', fullName: 'Mona Hassan', email: 'advisor1@guc.edu.eg' },
    workflowStatus: 'DRAFT',
    blockingStep: 'Advisor draft',
    workflowUpdatedAt: new Date('2026-10-13T15:54:00Z'),
    ...studentProfile,
  },
});

function mockSummaryData(t, studentProfile = {}) {
  t.mock.method(User, 'findOne', () => chain(advisingStudent(studentProfile)));
  t.mock.method(CourseResult, 'find', () => chain(allPassed()));
  t.mock.method(Course, 'find', () => chain(curriculum));
}

test('REQ-59 summary: reason, system-calculated allowance, derived status and eligibility', async (t) => {
  mockSummaryData(t);
  const summary = await getAdvisingSummary('s1', { role: 'ADMIN' });

  assert.equal(summary.advisingReason, 'PROBATION');
  // semester 7 is 28 hours; probation is 25% fewer, rounded up (21), with no increase allowed
  assert.deepEqual(summary.creditHourAllowance, {
    allowed: 21,
    standard: 28,
    isOnProbation: true,
    canReceiveExtraHours: false,
    fromSemester: 7,
    toSemester: 7,
  });
  assert.deepEqual(summary.scheduleStatus, {
    workflowStatus: 'DRAFT',
    blockingStep: 'Advisor draft',
    updatedAt: new Date('2026-10-13T15:54:00Z'),
  });
  assert.equal(summary.bachelorProject.isEligible, true);
  assert.equal(summary.student.assignedAdvisor.fullName, 'Mona Hassan');
});

test('REQ-59 "semester 8 and above" has no upper bound in the allowance band', async (t) => {
  mockSummaryData(t, { currentSemester: 9, gpa: 2.1, academicStanding: 'GOOD_STANDING' });
  const { creditHourAllowance } = await getAdvisingSummary('s1', { role: 'COORDINATOR' });
  assert.deepEqual(
    [creditHourAllowance.allowed, creditHourAllowance.fromSemester, creditHourAllowance.toSemester],
    [24, 8, null],
  );
  assert.equal(creditHourAllowance.canReceiveExtraHours, true);
});

test('REQ-59 probation is decided by the GPA (3.70 or above), not by a stored flag', async (t) => {
  // A stored PROBATION flag with a good GPA is good standing, with the full allowance
  mockSummaryData(t, { currentSemester: 7, gpa: 3.42, academicStanding: 'PROBATION' });
  const good = await getAdvisingSummary('s1', { role: 'ADVISOR' });
  assert.equal(good.student.academicStanding, 'GOOD_STANDING');
  assert.equal(good.creditHourAllowance.isOnProbation, false);
  assert.equal(good.creditHourAllowance.allowed, 28);
  t.mock.restoreAll();

  // Exactly 3.70 is probation; the stored flag saying otherwise doesn't matter
  mockSummaryData(t, { currentSemester: 7, gpa: 3.7, academicStanding: 'GOOD_STANDING' });
  const probation = await getAdvisingSummary('s1', { role: 'ADVISOR' });
  assert.equal(probation.student.academicStanding, 'PROBATION');
  assert.equal(probation.creditHourAllowance.allowed, 21);
});

test('REQ-59 without a GPA yet, the stored standing is used', async (t) => {
  mockSummaryData(t, { currentSemester: 3, gpa: null, academicStanding: 'PROBATION' });
  const { student, creditHourAllowance } = await getAdvisingSummary('s1', { role: 'ADVISOR' });
  assert.equal(student.academicStanding, 'PROBATION');
  assert.equal(creditHourAllowance.allowed, 26); // 34 less 25%, rounded up
});

test('REQ-59 an unknown or non-advising student is not found', async (t) => {
  t.mock.method(User, 'findOne', () => chain(null));
  await assert.rejects(getAdvisingSummary('s1', { role: 'ADVISOR' }), { status: 404 });
});

test('REQ-59 HTTP: Advisor, Coordinator and Administrator may view; others may not', async (t) => {
  const accounts = new Map();
  for (const [index, [role, extra]] of [
    ['ADMIN', {}],
    ['COORDINATOR', {}],
    ['ADVISOR', { advisorProfile: { isInAdvisingSystem: true } }],
    ['ADVISOR', { advisorProfile: { isInAdvisingSystem: false } }],
    [
      'STUDENT',
      {
        studentProfile: {
          studentId: '64-12345',
          studentType: 'ADVISING',
          major: 'CS',
          currentSemester: 5,
        },
      },
    ],
  ].entries()) {
    const account = User.hydrate({
      _id: `00000000000000000000000${index + 1}`,
      fullName: `${role} ${index}`,
      email: role === 'STUDENT' ? 'student@student.guc.edu.eg' : `staff${index}@guc.edu.eg`,
      role,
      isActive: true,
      sessionVersion: 0,
      ...extra,
    });
    accounts.set(String(account._id), account);
  }
  const [admin, coordinator, advisor, removedAdvisor, student] = [...accounts.values()];
  t.mock.method(User, 'findById', async (id) => accounts.get(String(id)) ?? null);
  mockSummaryData(t);

  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const studentId = '0000000000000000000000aa';
  const get = async (path, actor) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      headers: { authorization: `Bearer ${signToken(actor)}` },
    });
    return { status: response.status, body: await response.json() };
  };

  for (const viewer of [admin, coordinator, advisor]) {
    const { status, body } = await get(`/advising-schedules/${studentId}/summary`, viewer);
    assert.equal(status, 200, `${viewer.role} should see the summary`);
    assert.equal(body.data.creditHourAllowance.allowed, 21);
  }
  assert.equal((await get(`/advising-schedules/${studentId}/summary`, student)).status, 403);
  // REQ-12: an Advisor removed from the advising system loses advising data
  assert.equal((await get(`/advising-schedules/${studentId}/summary`, removedAdvisor)).status, 403);
  // The Administrator's read access stops at the summary: the draft stays Advisor / Coordinator
  assert.equal((await get(`/advising-schedules/${studentId}`, admin)).status, 403);
  assert.equal((await get(`/advising-schedules/not-an-id/summary`, admin)).status, 400);
});
