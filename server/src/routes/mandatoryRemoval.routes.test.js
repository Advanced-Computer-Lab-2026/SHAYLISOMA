import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/mandatory-removal-unused';
process.env.JWT_SECRET = 'mandatory-removal-tests-secret-at-least-32-characters';
process.env.SMTP_HOST = '';

const express = (await import('express')).default;
const cookieParser = (await import('cookie-parser')).default;
const mandatoryRemovalRoutes = (await import('./mandatoryRemoval.routes.js')).default;
const { errorHandler } = await import('../middleware/errorHandler.js');
const { User } = await import('../models/User.js');
const { Course } = await import('../models/Course.js');
const { CourseResult } = await import('../models/CourseResult.js');
const { MandatoryRemovalRequest } = await import('../models/MandatoryRemovalRequest.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { signToken } = await import('../utils/token.js');

test('REQ-64 HTTP request authorization, validation and pending persistence', async (t) => {
  const advisorId = '000000000000000000000001';
  const studentId = '000000000000000000000002';
  const courseId = '000000000000000000000003';
  const mandatory = [
    {
      course: { _id: courseId, code: 'CSEN 301', name: 'Data Structures' },
      status: 'FAILED',
      academicYear: '2025/2026',
      period: 'WINTER',
    },
  ];
  const accounts = new Map([
    [
      advisorId,
      {
        _id: advisorId,
        role: 'ADVISOR',
        isActive: true,
        sessionVersion: 0,
        advisorProfile: { isInAdvisingSystem: true },
      },
    ],
    [
      '000000000000000000000004',
      {
        _id: '000000000000000000000004',
        role: 'ADVISOR',
        isActive: true,
        sessionVersion: 0,
        advisorProfile: { isInAdvisingSystem: false },
      },
    ],
    [
      '000000000000000000000005',
      {
        _id: '000000000000000000000005',
        role: 'COORDINATOR',
        isActive: true,
        sessionVersion: 0,
      },
    ],
    [
      '000000000000000000000006',
      {
        _id: '000000000000000000000006',
        role: 'STUDENT',
        isActive: true,
        sessionVersion: 0,
        studentProfile: { studentType: 'ADVISING' },
      },
    ],
  ]);
  const requests = [];
  let studentType = 'ADVISING';
  let candidateResults = mandatory;
  const byId = (id) => accounts.get(String(id));

  t.mock.method(User, 'findById', async (id) => byId(id));
  t.mock.method(User, 'findOne', (filter) => ({
    select: () => ({
      lean: async () =>
        filter._id === studentId && filter['studentProfile.studentType'] === studentType
          ? { _id: studentId }
          : null,
    }),
  }));
  t.mock.method(CourseResult, 'find', () => ({
    populate() {
      return this;
    },
    select() {
      return this;
    },
    lean: async () => candidateResults,
  }));
  t.mock.method(MandatoryRemovalRequest, 'find', () => ({
    select() {
      return this;
    },
    lean: async () => [],
  }));
  t.mock.method(MandatoryRemovalRequest.db, 'transaction', async (work) => work({}));
  const originalFindOne = User.findOne.bind(User);
  t.mock.method(User, 'findOne', (filter) =>
    filter.role === 'STUDENT' && filter._id && Object.keys(filter).length === 2
      ? { session: async () => null }
      : originalFindOne(filter),
  );
  t.mock.method(MandatoryRemovalRequest, 'create', async ([input]) => {
    if (requests.some((item) => item.student === input.student && item.course === input.course)) {
      const duplicate = new Error('duplicate pending request');
      duplicate.code = 11000;
      throw duplicate;
    }
    const request = {
      ...input,
      _id: (100 + requests.length).toString(16).padStart(24, '0'),
      submittedAt: new Date(),
    };
    requests.push(request);
    return [request];
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function submit(actor, body, withAuth = true) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(withAuth && actor ? { cookie: `token=${signToken(actor)}` } : {}),
        },
        body: JSON.stringify(body),
      },
    );
    return { status: response.status, body: await response.json() };
  }

  const valid = {
    studentId,
    courseId,
    reason: 'The student meets the deferral criteria; please review the transcript.',
  };

  await t.test('unauthenticated users, non-Advisors and removed Advisors are denied', async () => {
    assert.equal((await submit(null, valid, false)).status, 401);
    assert.equal((await submit(byId('000000000000000000000005'), valid)).status, 403);
    assert.equal((await submit(byId('000000000000000000000006'), valid)).status, 403);
    assert.equal((await submit(byId('000000000000000000000004'), valid)).status, 403);
  });

  await t.test('blank reason and non-advising student are refused', async () => {
    assert.equal((await submit(byId(advisorId), { ...valid, reason: ' ' })).status, 400);
    studentType = 'NORMAL';
    assert.equal((await submit(byId(advisorId), valid)).status, 404);
    studentType = 'ADVISING';
  });

  await t.test(
    'non-mandatory course is refused and a valid request is stored pending',
    async () => {
      candidateResults = [];
      assert.equal((await submit(byId(advisorId), valid)).status, 409);
      candidateResults = mandatory;
      const response = await submit(byId(advisorId), valid);
      assert.equal(response.status, 201);
      assert.equal(response.body.data.status, 'PENDING');
      assert.equal(String(response.body.data.student), studentId);
      assert.equal(String(response.body.data.course), courseId);
      assert.equal(String(response.body.data.advisor), advisorId);
      assert.equal(requests.length, 1);
    },
  );

  await t.test('a duplicate pending student/course submission is refused', async () => {
    const response = await submit(byId(advisorId), valid);
    assert.equal(response.status, 409);
    assert.match(response.body.message, /pending removal request already exists/);
    assert.equal(requests.length, 1);
  });
});

test('REQ-65 Coordinator can list removal requests with safe relationship fields', async (t) => {
  const coordinator = {
    _id: '000000000000000000000010',
    role: 'COORDINATOR',
    isActive: true,
    sessionVersion: 0,
  };
  const advisor = {
    _id: '000000000000000000000011',
    role: 'ADVISOR',
    isActive: true,
    sessionVersion: 0,
    advisorProfile: { isInAdvisingSystem: true },
  };
  const student = {
    _id: '000000000000000000000012',
    role: 'STUDENT',
    isActive: true,
    sessionVersion: 0,
    studentProfile: { studentType: 'ADVISING' },
  };
  const accounts = new Map(
    [coordinator, advisor, student].map((account) => [String(account._id), account]),
  );
  const requestRows = [
    {
      _id: '000000000000000000000013',
      student: {
        _id: student._id,
        fullName: 'Farida Samir',
        studentProfile: { studentId: '55-2001' },
      },
      course: { _id: '000000000000000000000014', code: 'CSEN 601', name: 'Computer Architecture' },
      advisor: { _id: advisor._id, fullName: 'Mona Hassan', email: 'mona@guc.edu.eg' },
      submittedAt: new Date('2026-11-03T10:00:00.000Z'),
      status: 'PENDING',
    },
  ];
  let currentRows = requestRows;
  let populatePaths = [];
  let selectedFields = '';

  t.mock.method(User, 'findById', async (id) => accounts.get(String(id)) ?? null);
  t.mock.method(MandatoryRemovalRequest, 'find', () => {
    const cursor = {
      sort: () => cursor,
      skip: () => cursor,
      limit: () => cursor,
      select: (fields) => {
        selectedFields = fields;
        return cursor;
      },
      populate: (options) => {
        populatePaths = options;
        return cursor;
      },
      then: (resolve, reject) => Promise.resolve(currentRows).then(resolve, reject),
    };
    return cursor;
  });
  t.mock.method(MandatoryRemovalRequest, 'countDocuments', async () => currentRows.length);

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function getList(actor, withAuth = true, query = '') {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests${query}`,
      {
        headers: withAuth && actor ? { cookie: `token=${signToken(actor)}` } : {},
      },
    );
    return { status: response.status, body: await response.json() };
  }

  await t.test('requires authentication and the Coordinator role', async () => {
    assert.equal((await getList(null, false)).status, 401);
    assert.equal((await getList(advisor)).status, 403);
    assert.equal((await getList(student)).status, 403);
  });

  await t.test('returns request and relationship display data with pagination', async () => {
    const response = await getList(coordinator);
    assert.equal(response.status, 200);
    assert.equal(response.body.meta.total, 1);
    assert.equal(response.body.meta.page, 1);
    assert.equal(response.body.data[0]._id, requestRows[0]._id);
    assert.equal(response.body.data[0].submittedAt, '2026-11-03T10:00:00.000Z');
    assert.equal(response.body.data[0].student.studentProfile.studentId, '55-2001');
    assert.equal(response.body.data[0].course.code, 'CSEN 601');
    assert.equal(response.body.data[0].advisor.fullName, 'Mona Hassan');
    assert.equal(response.body.data[0].status, 'PENDING');
    assert.deepEqual(
      populatePaths.map(({ path }) => path),
      ['student', 'course', 'advisor'],
    );
    assert.equal(selectedFields, '_id student course advisor submittedAt status');
  });

  await t.test('returns an empty page and validates pagination', async () => {
    currentRows = [];
    const empty = await getList(coordinator);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.body.data, []);
    assert.equal(empty.body.meta.total, 0);
    assert.equal((await getList(coordinator, true, '?page=0')).status, 400);
  });
});

test('REQ-66 Coordinator searches removal requests across all supported fields', async (t) => {
  const coordinator = {
    _id: '000000000000000000000030',
    role: 'COORDINATOR',
    isActive: true,
    sessionVersion: 0,
  };
  const advisor = {
    _id: '000000000000000000000021',
    role: 'ADVISOR',
    fullName: 'Mona Hassan',
    email: 'mona.hassan@guc.edu.eg',
  };
  const otherAdvisor = {
    _id: '000000000000000000000022',
    role: 'ADVISOR',
    fullName: 'Omar Nabil',
    email: 'omar.nabil@guc.edu.eg',
    advisorProfile: { isInAdvisingSystem: false },
  };
  const students = [
    {
      _id: '000000000000000000000011',
      role: 'STUDENT',
      fullName: 'Farida Samir',
      studentProfile: { studentType: 'ADVISING', studentId: '55-2001' },
    },
    {
      _id: '000000000000000000000012',
      role: 'STUDENT',
      fullName: 'Salma Nabil',
      studentProfile: { studentType: 'ADVISING', studentId: '55-2002' },
    },
    {
      _id: '000000000000000000000013',
      role: 'STUDENT',
      fullName: 'Kareem Adel',
      studentProfile: { studentType: 'ADVISING', studentId: '22-3333' },
    },
  ];
  const users = [...students, advisor, otherAdvisor, coordinator].map((user) => ({
    ...user,
    isActive: true,
    sessionVersion: 0,
  }));
  const courses = [
    { _id: '000000000000000000000041', code: 'CSEN 601', name: 'Computer Architecture' },
    { _id: '000000000000000000000042', code: 'CSEN 602', name: 'Operating Systems' },
    { _id: '000000000000000000000043', code: 'MATH 201', name: 'Calculus II' },
    { _id: '000000000000000000000044', code: 'MATH 202', name: 'Linear Algebra' },
  ];
  const requests = [
    {
      _id: '000000000000000000000051',
      student: {
        _id: students[0]._id,
        fullName: students[0].fullName,
        studentProfile: { studentId: students[0].studentProfile.studentId },
      },
      course: courses[0],
      advisor,
      submittedAt: new Date('2026-11-02T22:00:00.000Z'),
      status: 'PENDING',
    },
    {
      _id: '000000000000000000000052',
      student: {
        _id: students[1]._id,
        fullName: students[1].fullName,
        studentProfile: { studentId: students[1].studentProfile.studentId },
      },
      course: courses[1],
      advisor,
      submittedAt: new Date('2026-11-03T21:59:59.999Z'),
      status: 'PENDING',
    },
    {
      _id: '000000000000000000000053',
      student: {
        _id: students[2]._id,
        fullName: students[2].fullName,
        studentProfile: { studentId: students[2].studentProfile.studentId },
      },
      course: courses[2],
      advisor: otherAdvisor,
      submittedAt: new Date('2026-11-02T10:00:00.000Z'),
      status: 'REJECTED',
    },
    {
      _id: '000000000000000000000054',
      student: {
        _id: students[2]._id,
        fullName: students[2].fullName,
        studentProfile: { studentId: students[2].studentProfile.studentId },
      },
      course: courses[3],
      advisor,
      submittedAt: new Date('2026-11-03T22:00:00.000Z'),
      status: 'APPROVED',
    },
  ];
  let requestFindCalls = 0;

  function regexMatches(value, expression) {
    expression.lastIndex = 0;
    return expression.test(value ?? '');
  }

  function matchingUsers(filter) {
    if (filter._id?.$in) {
      return users.filter(
        (user) =>
          user.role === filter.role && filter._id.$in.some((id) => String(id) === String(user._id)),
      );
    }
    return users.filter((user) =>
      filter.$or.some((clause) => {
        if (clause.role && user.role !== clause.role) return false;
        if (clause['studentProfile.studentId']) {
          return regexMatches(user.studentProfile?.studentId, clause['studentProfile.studentId']);
        }
        if (clause.fullName) return regexMatches(user.fullName, clause.fullName);
        if (clause.email) return regexMatches(user.email, clause.email);
        return false;
      }),
    );
  }

  function matchingRequests(filter) {
    return requests.filter((request) => {
      if (
        filter.$or &&
        !filter.$or.some((clause) => {
          const [field, condition] = Object.entries(clause)[0];
          return condition.$in.some((id) => String(id) === String(request[field]._id));
        })
      ) {
        return false;
      }
      if (filter.advisor && String(request.advisor._id) !== String(filter.advisor)) return false;
      if (filter.status && request.status !== filter.status) return false;
      if (filter.submittedAt?.$gte && request.submittedAt < filter.submittedAt.$gte) return false;
      if (filter.submittedAt?.$lt && request.submittedAt >= filter.submittedAt.$lt) return false;
      return true;
    });
  }

  t.mock.method(User, 'findById', async (id) => users.find((user) => user._id === String(id)));
  t.mock.method(User, 'find', (filter) => {
    let projection = '';
    const cursor = {
      select(fields) {
        projection = fields;
        return cursor;
      },
      sort() {
        return cursor;
      },
      lean: async () =>
        matchingUsers(filter).map((user) =>
          projection.includes('fullName')
            ? { _id: user._id, fullName: user.fullName, email: user.email }
            : { _id: user._id, role: user.role },
        ),
    };
    return cursor;
  });
  t.mock.method(Course, 'find', (filter) => ({
    select() {
      return this;
    },
    lean: async () =>
      courses
        .filter((course) => regexMatches(course.code, filter.code))
        .map(({ _id }) => ({ _id })),
  }));
  t.mock.method(MandatoryRemovalRequest, 'find', (filter) => {
    requestFindCalls += 1;
    let sort = {};
    let skip = 0;
    let limit = Infinity;
    const cursor = {
      sort(value) {
        sort = value;
        return cursor;
      },
      skip(value) {
        skip = value;
        return cursor;
      },
      limit(value) {
        limit = value;
        return cursor;
      },
      populate() {
        return cursor;
      },
      select() {
        return cursor;
      },
      then(resolve, reject) {
        const rows = matchingRequests(filter).sort((a, b) => {
          const direction = sort.submittedAt ?? -1;
          return (a.submittedAt - b.submittedAt) * direction;
        });
        return Promise.resolve(rows.slice(skip, skip + limit)).then(resolve, reject);
      },
    };
    return cursor;
  });
  t.mock.method(MandatoryRemovalRequest, 'distinct', async (field) => [
    ...new Set(requests.map((request) => request[field]._id)),
  ]);
  t.mock.method(
    MandatoryRemovalRequest,
    'countDocuments',
    async (filter) => matchingRequests(filter).length,
  );

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function search(search, actor = coordinator, params = {}) {
    const query = new URLSearchParams({ ...params, ...(search !== undefined && { search }) });
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests?${query}`,
      { headers: actor ? { cookie: `token=${signToken(actor)}` } : {} },
    );
    return { status: response.status, body: await response.json() };
  }

  async function getAdvisorOptions(actor = coordinator) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests/advisors`,
      { headers: actor ? { cookie: `token=${signToken(actor)}` } : {} },
    );
    return { status: response.status, body: await response.json() };
  }

  await t.test('matches exact and partial Student IDs and course codes', async () => {
    assert.deepEqual(
      (await search('55-2001')).body.data.map(({ _id }) => _id),
      [requests[0]._id],
    );
    assert.deepEqual(
      (await search('55-200')).body.data.map(({ _id }) => _id),
      [requests[1]._id, requests[0]._id],
    );
    assert.deepEqual(
      (await search('CSEN 601')).body.data.map(({ _id }) => _id),
      [requests[0]._id],
    );
    assert.deepEqual(
      (await search('CSEN')).body.data.map(({ _id }) => _id),
      [requests[1]._id, requests[0]._id],
    );
  });

  await t.test('matches Advisor name and email case-insensitively after trimming', async () => {
    for (const term of ['Mona Hassan', 'mona.hassan@guc.edu.eg', '  MONA HASSAN  ']) {
      const response = await search(term);
      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.data.map(({ _id }) => _id),
        [requests[3]._id, requests[1]._id, requests[0]._id],
      );
    }
  });

  await t.test('search combines with pagination and no matches return empty metadata', async () => {
    const page = await search('55-200', coordinator, { page: '2', limit: '1' });
    assert.equal(page.status, 200);
    assert.equal(page.body.meta.total, 2);
    assert.equal(page.body.meta.page, 2);
    assert.deepEqual(
      page.body.data.map(({ _id }) => _id),
      [requests[0]._id],
    );

    const beforeNoMatch = requestFindCalls;
    const none = await search('does-not-exist');
    assert.equal(none.status, 200);
    assert.deepEqual(none.body.data, []);
    assert.equal(none.body.meta.total, 0);
    assert.equal(requestFindCalls, beforeNoMatch);

    const escaped = await search('.*');
    assert.equal(escaped.status, 200);
    assert.deepEqual(escaped.body.data, []);
    assert.equal(requestFindCalls, beforeNoMatch);
  });

  await t.test(
    'empty search preserves the REQ-65 list and search remains Coordinator-only',
    async () => {
      const all = await search(undefined);
      assert.equal(all.status, 200);
      assert.deepEqual(
        all.body.data.map(({ _id }) => _id),
        [requests[3]._id, requests[1]._id, requests[0]._id, requests[2]._id],
      );
      const whitespace = await search('   ');
      assert.deepEqual(
        whitespace.body.data.map(({ _id }) => _id),
        [requests[3]._id, requests[1]._id, requests[0]._id, requests[2]._id],
      );
      assert.equal((await search('x'.repeat(101))).status, 400);
      assert.equal((await search('Mona', advisor)).status, 403);
    },
  );

  await t.test(
    'Advisor and status filters use the actual request relationships and model values',
    async () => {
      const options = await getAdvisorOptions();
      assert.equal(options.status, 200);
      assert.deepEqual(
        options.body.data.map(({ _id, fullName, email }) => ({ _id, fullName, email })),
        [advisor, otherAdvisor].map(({ _id, fullName, email }) => ({ _id, fullName, email })),
      );
      assert.equal((await getAdvisorOptions(otherAdvisor)).status, 403);

      const byAdvisor = await search(undefined, coordinator, { advisor: advisor._id });
      assert.deepEqual(
        byAdvisor.body.data.map(({ _id }) => _id),
        [requests[3]._id, requests[1]._id, requests[0]._id],
      );
      const advisorAndStatus = await search(undefined, coordinator, {
        advisor: advisor._id,
        status: 'APPROVED',
      });
      assert.deepEqual(
        advisorAndStatus.body.data.map(({ _id }) => _id),
        [requests[3]._id],
      );
      for (const [status, expected] of [
        ['PENDING', [requests[1]._id, requests[0]._id]],
        ['APPROVED', [requests[3]._id]],
        ['REJECTED', [requests[2]._id]],
      ]) {
        const result = await search(undefined, coordinator, { status });
        assert.deepEqual(
          result.body.data.map(({ _id }) => _id),
          expected,
        );
      }
    },
  );

  await t.test('submission dates use inclusive Cairo calendar-day boundaries', async () => {
    const forDay = await search(undefined, coordinator, {
      fromDate: '2026-11-03',
      toDate: '2026-11-03',
    });
    assert.deepEqual(
      forDay.body.data.map(({ _id }) => _id),
      [requests[1]._id, requests[0]._id],
    );
    const fromBoundary = await search(undefined, coordinator, { fromDate: '2026-11-03' });
    assert.deepEqual(
      fromBoundary.body.data.map(({ _id }) => _id),
      [requests[3]._id, requests[1]._id, requests[0]._id],
    );
    const toBoundary = await search(undefined, coordinator, { toDate: '2026-11-03' });
    assert.deepEqual(
      toBoundary.body.data.map(({ _id }) => _id),
      [requests[1]._id, requests[0]._id, requests[2]._id],
    );
  });

  await t.test('all filters and search combine with AND before pagination', async () => {
    const allFilters = await search('55-2001', coordinator, {
      advisor: advisor._id,
      status: 'PENDING',
      fromDate: '2026-11-03',
      toDate: '2026-11-03',
    });
    assert.deepEqual(
      allFilters.body.data.map(({ _id }) => _id),
      [requests[0]._id],
    );

    const page = await search(undefined, coordinator, {
      advisor: advisor._id,
      page: '2',
      limit: '1',
    });
    assert.equal(page.body.meta.total, 3);
    assert.equal(page.body.meta.page, 2);
    assert.deepEqual(
      page.body.data.map(({ _id }) => _id),
      [requests[1]._id],
    );

    const noMatches = await search(undefined, coordinator, {
      advisor: '000000000000000000000099',
    });
    assert.deepEqual(noMatches.body.data, []);
    assert.equal(noMatches.body.meta.total, 0);
  });

  await t.test(
    'invalid Advisor, status, date values and reversed ranges are rejected',
    async () => {
      assert.equal((await search(undefined, coordinator, { advisor: 'bad-id' })).status, 400);
      assert.equal((await search(undefined, coordinator, { status: 'WITHDRAWN' })).status, 400);
      assert.equal((await search(undefined, coordinator, { fromDate: '2026-02-30' })).status, 400);
      assert.equal(
        (
          await search(undefined, coordinator, {
            fromDate: '2026-11-04',
            toDate: '2026-11-03',
          })
        ).status,
        400,
      );
    },
  );
});

test('REQ-68 Coordinator can retrieve a mandatory removal request with safe details', async (t) => {
  const coordinator = {
    _id: '000000000000000000000061',
    role: 'COORDINATOR',
    isActive: true,
    sessionVersion: 0,
  };
  const advisor = {
    _id: '000000000000000000000062',
    role: 'ADVISOR',
    isActive: true,
    sessionVersion: 0,
  };
  const student = {
    _id: '000000000000000000000063',
    role: 'STUDENT',
    isActive: true,
    sessionVersion: 0,
  };
  const requestId = '000000000000000000000064';
  const requestRecord = {
    _id: requestId,
    student: {
      _id: student._id,
      fullName: 'Farida Samir',
      studentProfile: { studentId: '55-2001' },
    },
    course: { _id: '000000000000000000000065', code: 'CSEN 601', name: 'Computer Architecture' },
    advisor: { _id: advisor._id, fullName: 'Mona Hassan', email: 'mona.hassan@guc.edu.eg' },
    reason: 'The failed attempt is a makeup attempt and should be reviewed.',
    submittedAt: new Date('2026-11-03T10:00:00.000Z'),
    status: 'PENDING',
    responseNote: null,
    decidedBy: null,
    decidedAt: null,
  };
  const accounts = new Map(
    [coordinator, advisor, student].map((account) => [String(account._id), account]),
  );
  let currentRequest = requestRecord;
  let databaseError = null;
  let selectedFields = '';
  let populatePaths = [];
  let detailQueries = 0;

  t.mock.method(User, 'findById', async (id) => accounts.get(String(id)) ?? null);
  t.mock.method(MandatoryRemovalRequest, 'findById', (id) => {
    detailQueries += 1;
    assert.equal(String(id), requestId);
    const cursor = {
      select(fields) {
        selectedFields = fields;
        return cursor;
      },
      populate(paths) {
        populatePaths = paths;
        return cursor;
      },
      lean: async () => {
        if (databaseError) throw databaseError;
        return currentRequest;
      },
    };
    return cursor;
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function getDetails(id = requestId, actor = coordinator, withAuth = true) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests/${id}`,
      { headers: withAuth && actor ? { cookie: `token=${signToken(actor)}` } : {} },
    );
    return { status: response.status, body: await response.json() };
  }

  await t.test('requires authentication and the Coordinator role', async () => {
    assert.equal((await getDetails(requestId, null, false)).status, 401);
    assert.equal((await getDetails(requestId, advisor)).status, 403);
    assert.equal((await getDetails(requestId, student)).status, 403);
    assert.equal(detailQueries, 0);
  });

  await t.test(
    'returns request fields and limited student, course, and Advisor details',
    async () => {
      const response = await getDetails();
      assert.equal(response.status, 200);
      assert.equal(response.body.data._id, requestId);
      assert.equal(response.body.data.student.fullName, 'Farida Samir');
      assert.equal(response.body.data.student.studentProfile.studentId, '55-2001');
      assert.equal(response.body.data.course.code, 'CSEN 601');
      assert.equal(response.body.data.course.name, 'Computer Architecture');
      assert.equal(response.body.data.advisor.fullName, 'Mona Hassan');
      assert.equal(response.body.data.advisor.email, 'mona.hassan@guc.edu.eg');
      assert.equal(response.body.data.reason, requestRecord.reason);
      assert.equal(response.body.data.submittedAt, '2026-11-03T10:00:00.000Z');
      assert.equal(response.body.data.status, 'PENDING');
      assert.equal(response.body.data.responseNote, null);
      assert.deepEqual(
        populatePaths.map(({ path }) => path),
        ['student', 'course', 'advisor', 'decidedBy'],
      );
      assert.equal(
        selectedFields,
        '_id student course advisor reason submittedAt status responseNote decidedBy decidedAt',
      );
      assert.equal('passwordHash' in response.body.data.advisor, false);

      currentRequest = {
        ...requestRecord,
        status: 'APPROVED',
        responseNote: 'Approved after review.',
        decidedBy: {
          _id: coordinator._id,
          fullName: 'Coordinator User',
          email: 'coord@guc.edu.eg',
        },
        decidedAt: new Date('2026-11-04T10:00:00.000Z'),
      };
      const decided = await getDetails();
      assert.equal(decided.body.data.status, 'APPROVED');
      assert.equal(decided.body.data.responseNote, 'Approved after review.');
      assert.equal(decided.body.data.decidedBy.fullName, 'Coordinator User');
      assert.equal(decided.body.data.decidedAt, '2026-11-04T10:00:00.000Z');
    },
  );

  await t.test('returns not found for an unknown request and rejects malformed IDs', async () => {
    currentRequest = null;
    const missing = await getDetails();
    assert.equal(missing.status, 404);
    assert.match(missing.body.message, /Mandatory-course removal request not found/);
    const queriesBeforeMalformed = detailQueries;
    assert.equal((await getDetails('bad-id')).status, 400);
    assert.equal(detailQueries, queriesBeforeMalformed);
  });

  await t.test('database errors follow the standard error handler', async () => {
    currentRequest = requestRecord;
    databaseError = new Error('database unavailable');
    assert.equal((await getDetails()).status, 500);
  });
});

test('REQ-69 Coordinator decisions persist rejection and apply approval effects', async (t) => {
  const coordinator = {
    _id: '000000000000000000000071',
    role: 'COORDINATOR',
    isActive: true,
    sessionVersion: 0,
  };
  const advisor = {
    _id: '000000000000000000000072',
    role: 'ADVISOR',
    isActive: true,
    sessionVersion: 0,
  };
  const requestId = '000000000000000000000073';
  const accounts = new Map([coordinator, advisor].map((account) => [account._id, account]));
  let current = {
    _id: requestId,
    status: 'PENDING',
    version: 1,
    responseNote: null,
    decidedBy: null,
    decidedAt: null,
  };
  let updateCalls = 0;
  let lastUpdateFilter;
  let barrierEnabled = false;
  let barrierReads = 0;
  let releaseBarrier;
  let barrier = new Promise((resolve) => {
    releaseBarrier = resolve;
  });

  t.mock.method(User, 'findById', async (id) => accounts.get(String(id)) ?? null);
  t.mock.method(MandatoryRemovalRequest, 'findById', (id) => {
    assert.equal(String(id), requestId);
    const cursor = {
      select() {
        return cursor;
      },
      session() {
        return cursor;
      },
      lean: async () => {
        if (barrierEnabled) {
          barrierReads += 1;
          if (barrierReads === 2) releaseBarrier();
          await barrier;
        }
        return current ? { ...current } : null;
      },
    };
    return cursor;
  });
  t.mock.method(MandatoryRemovalRequest, 'findOneAndUpdate', (filter, update) => {
    updateCalls += 1;
    lastUpdateFilter = filter;
    let updated = null;
    if (
      current &&
      current._id === filter._id &&
      current.status === filter.status &&
      current.version === filter.version
    ) {
      current = {
        ...current,
        ...update.$set,
        version: current.version + update.$inc.version,
      };
      updated = { ...current };
    }
    const cursor = {
      select() {
        return cursor;
      },
      lean: async () => updated,
    };
    return cursor;
  });
  t.mock.method(StudentSchedule.db, 'transaction', async (callback) => callback({}));
  t.mock.method(StudentSchedule, 'find', () => ({
    select() {
      return this;
    },
    session() {
      return this;
    },
    lean: async () => [],
  }));

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function decide(
    actor = coordinator,
    body = { decision: 'REJECTED', responseNote: 'Reviewed.' },
    id = requestId,
    withAuth = true,
  ) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests/${id}/decision`,
      {
        method: 'PATCH',
        headers: {
          ...(withAuth && actor ? { cookie: `token=${signToken(actor)}` } : {}),
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    );
    return { status: response.status, body: await response.json() };
  }

  await t.test('requires authentication and the Coordinator role', async () => {
    assert.equal((await decide(null, undefined, requestId, false)).status, 401);
    assert.equal((await decide(advisor)).status, 403);
    assert.equal(updateCalls, 0);
  });

  await t.test('validates request ID, decision, and required trimmed note', async () => {
    assert.equal((await decide(coordinator, undefined, 'bad-id')).status, 400);
    assert.equal(
      (await decide(coordinator, { decision: 'WITHDRAWN', responseNote: 'Note' })).status,
      400,
    );
    assert.equal((await decide(coordinator, { decision: 'REJECTED' })).status, 400);
    assert.equal(
      (await decide(coordinator, { decision: 'REJECTED', responseNote: '   \t  ' })).status,
      400,
    );
    assert.equal(updateCalls, 0);
  });

  await t.test('returns not found for a missing request', async () => {
    current = null;
    assert.equal((await decide()).status, 404);
    assert.equal(updateCalls, 0);
    current = {
      _id: requestId,
      status: 'PENDING',
      version: 1,
      responseNote: null,
      decidedBy: null,
      decidedAt: null,
    };
  });

  await t.test(
    'approves an eligible request when no unprocessed draft contains the course',
    async () => {
      const response = await decide(coordinator, {
        decision: 'APPROVED',
        responseNote: 'Approved after review.',
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.data.status, 'APPROVED');
      assert.equal(response.body.data.responseNote, 'Approved after review.');
      assert.equal(
        response.body.message,
        'Mandatory-course removal request approved successfully.',
      );
      assert.equal(current.status, 'APPROVED');
      assert.equal(updateCalls, 1);
      current = {
        _id: requestId,
        status: 'PENDING',
        version: 1,
        responseNote: null,
        decidedBy: null,
        decidedAt: null,
      };
      updateCalls = 0;
    },
  );

  await t.test(
    'rejects a pending request and records the trimmed note, actor and time',
    async () => {
      const response = await decide(coordinator, {
        decision: 'REJECTED',
        responseNote: '  Reviewed with the Advisor.  ',
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.data.status, 'REJECTED');
      assert.equal(response.body.data.responseNote, 'Reviewed with the Advisor.');
      assert.equal(
        response.body.message,
        'Mandatory-course removal request rejected successfully.',
      );
      assert.equal(response.body.data.decidedBy, coordinator._id);
      assert.ok(Number.isFinite(Date.parse(response.body.data.decidedAt)));
      assert.equal(response.body.data.version, 2);
      assert.equal(lastUpdateFilter.status, 'PENDING');
      assert.equal(lastUpdateFilter.version, 1);
      assert.equal(current.status, 'REJECTED');
    },
  );

  await t.test('a decided request cannot be decided again', async () => {
    const callsBefore = updateCalls;
    const response = await decide(coordinator, {
      decision: 'REJECTED',
      responseNote: 'Second attempt.',
    });
    assert.equal(response.status, 409);
    assert.equal(updateCalls, callsBefore);
  });

  await t.test(
    'concurrent decisions use the pending status and version as a compare-and-set',
    async () => {
      current = {
        _id: requestId,
        status: 'PENDING',
        version: 4,
        responseNote: null,
        decidedBy: null,
        decidedAt: null,
      };
      barrierEnabled = true;
      barrierReads = 0;
      barrier = new Promise((resolve) => {
        releaseBarrier = resolve;
      });
      const responses = await Promise.all([
        decide(coordinator, { decision: 'REJECTED', responseNote: 'First decision.' }),
        decide(coordinator, { decision: 'REJECTED', responseNote: 'Concurrent decision.' }),
      ]);
      assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
      assert.equal(updateCalls, 3);
      assert.equal(current.version, 5);
      assert.equal(current.status, 'REJECTED');
    },
  );
});
