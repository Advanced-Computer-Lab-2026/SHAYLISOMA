import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused-extra-hours-tests';
process.env.JWT_SECRET = 'p6-extra-hours-test-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User, AcademicTerm, Course, CourseOffering, CourseResult, StudentSchedule, Slot } =
  await import('../models/index.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { signToken } = await import('../utils/token.js');

const id = (n) => n.toString(16).padStart(24, '0');
function query(resolve) {
  let populated = false;
  const chain = {
    select: () => chain,
    sort: () => chain,
    skip: () => chain,
    limit: () => chain,
    lean: () => chain,
    session: () => chain,
    populate: () => {
      populated = true;
      return chain;
    },
    then: (success, fail) =>
      Promise.resolve()
        .then(() => resolve(populated))
        .then(success, fail),
  };
  return chain;
}

test('REQ-83–85 real HTTP routes, stored request reload, search, authorization and isolation', async (t) => {
  const advisor = {
    _id: id(1),
    fullName: 'Advisor One',
    role: 'ADVISOR',
    isActive: true,
    advisorProfile: { isInAdvisingSystem: true },
  };
  const coordinator = { _id: id(2), fullName: 'Coordinator', role: 'COORDINATOR', isActive: true };
  const student = {
    _id: id(3),
    fullName: 'Student One',
    role: 'STUDENT',
    isActive: true,
    studentProfile: {
      studentId: '64-12345',
      studentType: 'ADVISING',
      workflowStatus: 'DRAFT', // a saved draft (creating one sets Draft); REQ-90–92
      major: 'CS',
      currentSemester: 8,
      academicStanding: 'GOOD_STANDING',
      gpa: 2,
    },
  };
  const other = {
    ...student,
    _id: id(4),
    studentProfile: { ...student.studentProfile, studentId: '64-99999' },
  };
  const admin = { _id: id(5), role: 'ADMIN', isActive: true };
  const removed = { ...advisor, _id: id(6), advisorProfile: { isInAdvisingSystem: false } };
  const actors = [advisor, coordinator, student, other, admin, removed];
  const course = {
    _id: id(20),
    code: 'CSEN 901',
    name: 'Extra course',
    creditHours: 3,
    type: 'CORE',
    majors: ['CS'],
    prerequisites: [],
    offeringSeasons: ['WINTER'],
    recommendedSemester: 8,
  };
  const term = {
    _id: id(30),
    season: 'WINTER',
    academicYear: '2026/2027',
    advisingDeadline: new Date('2099-01-01'),
  };
  const schedule = {
    _id: id(40),
    version: 4,
    student: student._id,
    term: term._id,
    source: 'ADVISING',
    items: [
      {
        course: {
          _id: id(21),
          code: 'CSEN 801',
          name: 'Draft course',
          creditHours: 24,
          type: 'CORE',
        },
      },
    ],
  };
  const records = [];
  let requestFilter;
  let skip = 0;
  let limit = 20;
  const snapshot = () => JSON.stringify({ actors, term, schedule });
  const before = snapshot();
  t.mock.method(User, 'findById', (value) =>
    query(() => actors.find((actor) => actor._id === String(value))),
  );
  t.mock.method(User, 'findOne', (filter) =>
    query(() =>
      actors.find(
        (actor) =>
          (filter._id
            ? actor._id === String(filter._id)
            : actor.studentProfile?.studentId === filter['studentProfile.studentId']) &&
          actor.role === 'STUDENT' &&
          actor.isActive &&
          actor.studentProfile?.studentType === 'ADVISING',
      ),
    ),
  );
  t.mock.method(User, 'find', (filter) =>
    query(() =>
      actors.filter(
        (actor) =>
          actor.role === filter.role &&
          (!filter.$or ||
            filter.$or.some((condition) =>
              Object.values(condition)[0].test(actor.studentProfile?.studentId ?? ''),
            )),
      ),
    ),
  );
  t.mock.method(GraduationPlan, 'findOne', () => query(() => null));
  t.mock.method(AcademicTerm, 'findOne', () => query(() => term));
  t.mock.method(StudentSchedule, 'findOne', () => query(() => schedule));
  t.mock.method(CourseResult, 'find', () => query(() => []));
  t.mock.method(Course, 'find', () => query(() => [course]));
  t.mock.method(CourseOffering, 'find', () =>
    query((populated) => [
      { course: populated ? course : course._id, eligibleGroups: [{ major: 'CS', semester: 8 }] },
    ]),
  );
  // These tests must fail if P6 ever starts mutating teammates' records.
  for (const Model of [User, StudentSchedule, Slot]) {
    for (const method of ['create', 'updateOne', 'updateMany', 'findOneAndUpdate', 'deleteMany'])
      t.mock.method(Model, method, () => {
        throw new Error('P6 must not mutate existing records');
      });
  }
  t.mock.method(ExtraHoursRequest.db, 'transaction', async (work) => work({}));
  const originalFindOne = User.findOne.bind(User);
  t.mock.method(User, 'findOne', (filter) =>
    filter.role === 'STUDENT' && filter._id && Object.keys(filter).length === 2
      ? { session: async () => null }
      : originalFindOne(filter),
  );
  t.mock.method(ExtraHoursRequest, 'create', async ([input]) => {
    const document = new ExtraHoursRequest({
      ...input,
      _id: id(100 + records.length),
      createdAt: new Date(),
    });
    await document.validate();
    const stored = document.toJSON();
    records.push(stored);
    return [document];
  });
  const matching = (filter) =>
    records.filter(
      (record) =>
        !filter.student ||
        filter.student.$in.some((value) => String(value) === String(record.student)),
    );
  const populate = (record) =>
    record && {
      ...record,
      student: actors.find((actor) => actor._id === String(record.student)),
      advisor,
      term,
    };
  t.mock.method(ExtraHoursRequest, 'find', (filter) => {
    // REQ-83/87 overlap check (assertNoOverlappingRequest): these fixtures have no other live
    // request for the same courses, and the check must not replace the recorded list filter
    if (filter['courses.course']) return query(() => []);
    requestFilter = filter;
    const chain = query(() =>
      matching(filter)
        .slice(skip, skip + limit)
        .map(populate),
    );
    chain.skip = (value) => {
      skip = value;
      return chain;
    };
    chain.limit = (value) => {
      limit = value;
      return chain;
    };
    return chain;
  });
  t.mock.method(ExtraHoursRequest, 'countDocuments', async (filter) => matching(filter).length);
  t.mock.method(ExtraHoursRequest, 'findById', (value) =>
    query(() => populate(records.find((record) => String(record._id) === String(value)))),
  );
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  async function request(path, actor, method = 'GET', body) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/extra-hours-requests${path}`,
      {
        method,
        headers: {
          ...(actor && { cookie: `token=${signToken(actor)}` }),
          ...(body !== undefined && { 'content-type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      },
    );
    return { status: response.status, ...(await response.json()) };
  }
  const body = {
    studentId: '64-12345',
    courses: [{ course: course._id, requestedHours: 3 }],
  };
  await t.test(
    'REQ-83 options and persisted submission; declared eligibility and prices are derived on server',
    async () => {
      const options = await request('/options?studentId=64-12345', advisor);
      assert.equal(options.status, 200);
      assert.equal(options.data.courses[0].pricePerHour, 800);
      const response = await request('', advisor, 'POST', body);
      assert.equal(response.status, 201, response.message);
      assert.equal(response.data.totalCost, 2400);
      assert.equal(response.data.decision, 'PENDING');
      assert.equal(String(response.data.advisor), advisor._id);
      assert.equal(response.data.eligibility.proposedHours, 27);
      assert.equal(snapshot(), before);
    },
  );
  await t.test(
    'REQ-59 and REQ-83 options distinguish allowed hours from the standard allowance',
    async () => {
      const originalProfile = student.studentProfile;
      try {
        for (const [currentSemester, standardAllowance, allowedHours] of [
          [3, 34, 26],
          [5, 30, 23],
          [7, 28, 21],
          [8, 24, 18],
        ]) {
          student.studentProfile = { ...originalProfile, currentSemester };
          const regular = await request('/options?studentId=64-12345', advisor);
          assert.equal(regular.status, 200);
          assert.equal(regular.data.standardAllowance, standardAllowance);
          assert.equal(regular.data.allowedHours, standardAllowance);
          assert.equal(regular.data.maximumExtraHours, Math.min(3, 34 - standardAllowance));
          assert.equal(regular.data.isGraduatingWithinOneYear, false);

          student.studentProfile.gpa = 3.7;
          const probation = await request('/options?studentId=64-12345', advisor);
          assert.equal(probation.status, 200);
          assert.equal(probation.data.standardAllowance, standardAllowance);
          assert.equal(probation.data.allowedHours, allowedHours);
          assert.equal(probation.data.maximumExtraHours, 0);
          const response = await request('', advisor, 'POST', body);
          assert.equal(response.status, 409);
          assert.equal(response.message, 'Probation students cannot receive extra credit hours');
        }
      } finally {
        student.studentProfile = originalProfile;
      }
    },
  );
  await t.test(
    'REQ-84 list/details reload the saved request, including eligibility, costs, Advisor and date',
    async () => {
      const response = await request('', coordinator);
      assert.equal(response.status, 200);
      assert.equal(response.meta.total, 1);
      assert.equal(response.data[0].student.fullName, student.fullName);
      assert.equal(response.data[0].advisor.fullName, advisor.fullName);
      const detail = await request(`/${records[0]._id}`, coordinator);
      assert.equal(detail.status, 200);
      assert.equal(detail.data.courses[0].subtotal, 2400);
      assert.ok(detail.data.createdAt);
      assert.equal(detail.data.settlementStatus, 'NOT_APPLICABLE');
      assert.equal((await request(`/${id(999)}`, coordinator)).status, 404);
    },
  );
  await t.test('REQ-85 full/partial ID search, no match and regex escaping', async () => {
    for (const search of ['64-12345', '12345', '64-']) {
      const response = await request(`?search=${encodeURIComponent(search)}`, coordinator);
      assert.equal(response.meta.total, 1);
    }
    for (const search of ['64-99999', '.*', 'Student One']) {
      assert.equal(
        (await request(`?search=${encodeURIComponent(search)}`, coordinator)).meta.total,
        0,
      );
    }
    await request('?page=2&limit=1', coordinator);
    assert.deepEqual(requestFilter, {});
    assert.equal(skip, 1);
    assert.equal(limit, 1);
  });
  await t.test(
    'authorization rejects wrong roles, removed Advisors and unauthenticated callers',
    async () => {
      assert.equal((await request('', null)).status, 401);
      for (const actor of [coordinator, student, admin, removed])
        assert.equal((await request('', actor, 'POST', body)).status, 403);
      for (const actor of [advisor, student, admin]) {
        assert.equal((await request('', actor)).status, 403);
        assert.equal((await request(`/${records[0]._id}`, actor)).status, 403);
      }
    },
  );
  await t.test(
    'invalid body/query/ID, stale eligibility, deadline, processed schedules and unknown students',
    async () => {
      assert.equal((await request('', advisor, 'POST', { ...body, totalCost: 0 })).status, 400);
      assert.equal(
        (await request('', advisor, 'POST', { ...body, isGraduatingWithinOneYear: 'true' })).status,
        400,
      );
      assert.equal((await request('?decision=APPROVED', coordinator)).status, 400);
      assert.equal((await request('/invalid', coordinator)).status, 400);
      assert.equal(
        (await request('', advisor, 'POST', { ...body, studentId: '64-11111' })).status,
        404,
      );
      student.studentProfile.gpa = 3.7;
      assert.equal((await request('', advisor, 'POST', body)).status, 409);
      student.studentProfile.gpa = 2;
      schedule.processedAt = new Date();
      assert.equal((await request('', advisor, 'POST', body)).status, 409);
      delete schedule.processedAt;
      term.advisingDeadline = new Date('2000-01-01');
      assert.equal((await request('', advisor, 'POST', body)).status, 409);
      term.advisingDeadline = new Date('2099-01-01');
      assert.equal(records.length, 1);
    },
  );
  await t.test('excluded actions have no routes; existing records are unchanged', async () => {
    for (const action of ['approve', 'reject', 'withdraw', 'pay', 'defer'])
      assert.equal(
        (await request(`/${records[0]._id}/${action}`, coordinator, 'POST', {})).status,
        404,
      );
    assert.equal(snapshot(), before);
  });
});
