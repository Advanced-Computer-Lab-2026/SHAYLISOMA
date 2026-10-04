import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'registration-tests-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { signToken } = await import('../utils/token.js');
const { getRegisteredCourses } = await import('../services/registration.service.js');

test('REQ-32 HTTP registration contract and authorization', async (t) => {
  const normal = {
    _id: '000000000000000000000001',
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentType: 'NORMAL' },
  };
  const advising = {
    ...normal,
    _id: '000000000000000000000002',
    studentProfile: { studentType: 'ADVISING', workflowStatus: 'READY_FOR_STUDENT_REVIEW' },
  };
  const accounts = [
    normal,
    advising,
    ...['ADMIN', 'COORDINATOR', 'ADVISOR'].map((role, i) => ({
      ...normal,
      _id: `00000000000000000000001${i}`,
      role,
    })),
  ];
  const courses = [
    { _id: 'course1', code: 'CSEN 301', name: 'Data Structures', creditHours: 4 },
    { _id: 'course2', code: 'DMET 501', name: 'Graphics', creditHours: 2 },
  ];
  let term, schedule, studentMissing, dbError;
  const reset = () => {
    term = { _id: 'term1', season: 'WINTER', academicYear: '2026/2027' };
    schedule = {
      source: 'TEMPLATE',
      processedAt: new Date(),
      items: courses.map((course) => ({ course })),
    };
    studentMissing = false;
    dbError = null;
  };
  t.mock.method(User, 'findById', async (id) => accounts.find((a) => a._id === id));
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () =>
      studentMissing
        ? null
        : accounts.find((a) => a._id === String(filter._id) && a.role === filter.role),
  }));
  t.mock.method(AcademicTerm, 'findOne', (filter) => ({
    select: async () => {
      assert.deepEqual(filter, { isCurrent: true });
      if (dbError) throw dbError;
      return term;
    },
  }));
  let scheduleFilter;
  const read = t.mock.method(StudentSchedule, 'findOne', (filter) => {
    scheduleFilter = filter;
    return { select: () => ({ populate: async () => schedule }) };
  });
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(actor = normal, suffix = '', token) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/registrations/mine${suffix}`,
      {
        headers: actor ? { cookie: `token=${token ?? signToken(actor)}` } : {},
      },
    );
    return { status: response.status, body: await response.json() };
  }
  async function check(name, fn) {
    await t.test(name, async () => {
      reset();
      await fn();
    });
  }
  await check(
    'Normal Student receives codes, names, hours, total and a consistent envelope',
    async () => {
      const result = await request();
      assert.equal(result.status, 200);
      assert.deepEqual(result.body, {
        data: { term, hasSchedule: true, courses, totalCreditHours: 6 },
      });
      assert.deepEqual(scheduleFilter, { student: normal._id, term: term._id });
    },
  );
  await check('Advising Student can read a review-ready schedule', async () => {
    schedule.source = 'ADVISING';
    schedule.processedAt = null;
    assert.equal((await request(advising)).body.data.totalCreditHours, 6);
    assert.equal(scheduleFilter.student, advising._id);
  });
  await check('Processed Advising Student can read registration', async () => {
    schedule.source = 'ADVISING';
    const old = advising.studentProfile.workflowStatus;
    advising.studentProfile.workflowStatus = 'PROCESSED';
    try {
      assert.equal((await request(advising)).status, 200);
    } finally {
      advising.studentProfile.workflowStatus = old;
    }
  });
  await check('Zero courses returns zero total', async () => {
    schedule.items = [];
    assert.deepEqual((await request()).body.data, {
      term,
      hasSchedule: true,
      courses: [],
      totalCreditHours: 0,
    });
  });
  await check('Missing schedule returns an explicit empty result', async () => {
    schedule = null;
    assert.deepEqual((await request()).body.data, {
      term,
      hasSchedule: false,
      courses: [],
      totalCreditHours: 0,
    });
  });
  await check('Missing current term does not query another term', async () => {
    term = null;
    const count = read.mock.callCount();
    assert.deepEqual((await request()).body.data, {
      term: null,
      hasSchedule: false,
      courses: [],
      totalCreditHours: 0,
    });
    assert.equal(read.mock.callCount(), count);
  });
  await check('Unauthenticated and invalid sessions return 401', async () => {
    assert.equal((await request(null)).status, 401);
    assert.equal((await request(normal, '', 'invalid')).status, 401);
  });
  for (const actor of accounts.slice(2))
    await check(`${actor.role} is rejected`, async () => {
      assert.equal((await request(actor)).status, 403);
    });
  await check('Inactive student is rejected', async () => {
    normal.isActive = false;
    try {
      assert.equal((await request()).status, 401);
    } finally {
      normal.isActive = true;
    }
  });
  await check('Unknown student type is rejected', async () => {
    normal.studentProfile.studentType = 'OTHER';
    try {
      assert.equal((await request()).status, 403);
    } finally {
      normal.studentProfile.studentType = 'NORMAL';
    }
  });
  await check('IDs in query strings cannot change ownership', async () => {
    const result = await request(normal, `?studentId=${advising._id}&id=${advising._id}`);
    assert.equal(result.status, 200);
    assert.equal(scheduleFilter.student, normal._id);
  });
  await check('There is no student-ID registration route', async () => {
    assert.equal((await request(normal, `/${advising._id}`)).status, 404);
  });
  await check('Student removed after authentication returns 404', async () => {
    studentMissing = true;
    assert.deepEqual(await request(), { status: 404, body: { message: 'Student not found' } });
  });
  await check('Unprocessed normal schedule stays hidden', async () => {
    schedule.processedAt = null;
    assert.equal((await request()).status, 403);
  });
  await check('Advising drafts stay hidden', async () => {
    schedule.source = 'ADVISING';
    schedule.processedAt = null;
    const old = advising.studentProfile.workflowStatus;
    advising.studentProfile.workflowStatus = 'DRAFT';
    try {
      assert.equal((await request(advising)).status, 403);
    } finally {
      advising.studentProfile.workflowStatus = old;
    }
  });
  for (const course of [
    null,
    { ...courses[0], creditHours: undefined },
    { ...courses[0], creditHours: -1 },
    { ...courses[0], creditHours: NaN },
  ]) {
    await check(`Broken course or invalid hours: ${JSON.stringify(course)}`, async () => {
      schedule.items.push({ course });
      const result = await request();
      assert.equal(result.status, 409);
      assert.equal(typeof result.body.message, 'string');
      assert.equal(result.body.data, undefined);
    });
  }
  await check('Duplicate course references do not inflate totals', async () => {
    schedule.items.push({ course: { ...courses[0] } });
    assert.deepEqual((await request()).body.data.courses, courses);
    assert.equal((await request()).body.data.totalCreditHours, 6);
  });
  await check('Zero and fractional credit hours remain numeric; missing name is safe', async () => {
    schedule.items = [
      { course: { ...courses[0], name: undefined, creditHours: 0 } },
      { course: { ...courses[1], creditHours: 2.5 } },
    ];
    const { data } = (await request()).body;
    assert.equal(data.totalCreditHours, 2.5);
    assert.equal(data.courses[0].name, '');
  });
  await check('Database errors use the central 503 response', async () => {
    dbError = Object.assign(new Error('offline'), { name: 'MongoNetworkError' });
    assert.equal((await request()).status, 503);
  });
  await check('Unexpected API errors return 500', async () => {
    dbError = new Error('test failure');
    assert.equal((await request()).status, 500);
  });
  await check('Reads do not mutate the loaded schedule or course documents', async () => {
    const before = structuredClone(schedule);
    await request();
    await request();
    assert.deepEqual(schedule, before);
  });
  await check('Service also rejects absent or staff viewers', async () => {
    await assert.rejects(getRegisteredCourses(null), { status: 401 });
    await assert.rejects(getRegisteredCourses(accounts[2]), { status: 403 });
  });
});
