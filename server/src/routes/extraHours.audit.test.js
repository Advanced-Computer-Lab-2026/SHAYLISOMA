import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

// REQ-83–85: real HTTP pipeline; all database I/O replaced with per-case memory fixtures.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/p6-audit-never-connect';
process.env.JWT_SECRET = 'p6-audit-only-jwt-secret-with-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const {
  User,
  AcademicTerm,
  Course,
  CourseOffering,
  CourseResult,
  MandatoryRemovalRequest,
  StudentSchedule,
  Slot,
} = await import('../models/index.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { signToken } = await import('../utils/token.js');
const { AppError } = await import('../utils/AppError.js');

const id = (number) => number.toString(16).padStart(24, '0');
const same = (a, b) => String(a) === String(b);
const get = (object, path) => path.split('.').reduce((value, key) => value?.[key], object);
function set(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  let target = object;
  for (const key of keys) target = target[key] ??= {};
  target[last] = structuredClone(value);
}
function matches(document, filter) {
  return Object.entries(filter).every(([path, wanted]) => {
    if (path === '$or') return wanted.some((part) => matches(document, part));
    const actual = get(document, path);
    if (wanted instanceof RegExp) return wanted.test(String(actual ?? ''));
    if (wanted && typeof wanted === 'object') {
      if ('$in' in wanted) return wanted.$in.some((value) => same(value, actual));
      if ('$elemMatch' in wanted) return actual?.some((value) => matches(value, wanted.$elemMatch));
    }
    return Array.isArray(actual)
      ? actual.some((value) => same(value, wanted))
      : same(actual, wanted);
  });
}
function project(document, fields) {
  if (!document || !fields) return document;
  const result = { _id: document._id };
  for (const field of fields.split(/\s+/).filter(Boolean)) {
    const value = get(document, field);
    if (value !== undefined) set(result, field, value);
  }
  return result;
}
function fixture() {
  const advisor = {
    _id: id(1),
    fullName: 'Audit Advisor',
    email: 'audit@guc.edu.eg',
    role: 'ADVISOR',
    isActive: true,
    advisorProfile: { isInAdvisingSystem: true },
    sessionVersion: 0,
    passwordHash: 'private',
  };
  const coordinator = {
    _id: id(2),
    fullName: 'Audit Coordinator',
    role: 'COORDINATOR',
    isActive: true,
    sessionVersion: 0,
  };
  const student = {
    _id: id(3),
    fullName: 'REQ83 Audit Student',
    email: 'audit@student.guc.edu.eg',
    role: 'STUDENT',
    isActive: true,
    passwordHash: 'private',
    resetOtpHash: 'private',
    studentProfile: {
      studentId: '55-9993',
      studentType: 'ADVISING',
      workflowStatus: 'DRAFT', // a saved draft (creating one sets Draft); REQ-90–92
      major: 'DMET',
      currentSemester: 8,
      academicStanding: 'GOOD_STANDING',
      gpa: 3,
      assignedAdvisor: id(11),
      walletBalance: 123,
    },
  };
  const otherStudent = {
    ...structuredClone(student),
    _id: id(4),
    fullName: 'REQ85 Other Student',
    studentProfile: { ...student.studentProfile, studentId: '55-9994' },
  };
  const normal = {
    ...structuredClone(student),
    _id: id(5),
    studentProfile: { ...student.studentProfile, studentId: '55-9995', studentType: 'NORMAL' },
  };
  const admin = { _id: id(6), role: 'ADMIN', isActive: true };
  const removed = {
    ...structuredClone(advisor),
    _id: id(7),
    advisorProfile: { isInAdvisingSystem: false },
  };
  const inactive = { ...structuredClone(advisor), _id: id(8), isActive: false };
  const term = {
    _id: id(20),
    isCurrent: true,
    season: 'WINTER',
    academicYear: '2026/2027',
    advisingDeadline: new Date('2099-01-01'),
  };
  const courses = [0, 1, 2].map((index) => ({
    _id: id(30 + index),
    code: `TEST ${801 + index}`,
    name: `Audit Course ${index + 1}`,
    creditHours: 3,
    type: 'ELECTIVE',
    majors: ['DMET'],
    recommendedSemester: 3,
    offeringSeasons: ['WINTER'],
    prerequisites: [],
  }));
  const base = {
    _id: id(33),
    code: 'TEST 700',
    name: 'Saved courses',
    creditHours: 24,
    type: 'CORE',
    majors: ['DMET'],
    recommendedSemester: 3,
    offeringSeasons: ['WINTER'],
    prerequisites: [],
  };
  courses.push(base);
  const offerings = courses.slice(0, 3).map((course, index) => ({
    _id: id(40 + index),
    course: course._id,
    term: term._id,
    isPublished: true,
    eligibleGroups: [{ major: 'DMET', semester: 3 }],
  }));
  const schedule = {
    _id: id(50),
    student: student._id,
    term: term._id,
    source: 'ADVISING',
    version: 2,
    processedAt: null,
    bachelorProject: null,
    items: [{ course: base._id, slots: [] }],
  };
  return {
    advisor,
    coordinator,
    student,
    otherStudent,
    normal,
    admin,
    removed,
    inactive,
    users: [advisor, coordinator, student, otherStudent, normal, admin, removed, inactive],
    terms: [term],
    graduationPlans: [],
    term,
    courses,
    base,
    offerings,
    schedules: [schedule],
    schedule,
    results: [],
    mandatoryRemovalRequests: [],
    requests: [],
    requestQueries: [],
    writeFailure: false,
  };
}

test('REQ-83–85 comprehensive isolated HTTP audit', async (t) => {
  let state = fixture();
  t.mock.method(mongoose, 'connect', () => {
    throw new Error('Database connections forbidden in audit');
  });
  t.mock.method(mongoose, 'createConnection', () => {
    throw new Error('Database connections forbidden in audit');
  });
  const table = (Model) =>
    ({
      User: state.users,
      AcademicTerm: state.terms,
      GraduationPlan: state.graduationPlans,
      Course: state.courses,
      CourseOffering: state.offerings,
      CourseResult: state.results,
      MandatoryRemovalRequest: state.mandatoryRemovalRequests,
      StudentSchedule: state.schedules,
      ExtraHoursRequest: state.requests,
    })[Model.modelName];
  const ref = (documents, value, fields) =>
    project(
      structuredClone(documents.find((document) => same(document._id, value)) ?? null),
      fields,
    );
  function populate(document, specification) {
    if (!document) return document;
    const specifications = Array.isArray(specification) ? specification : [specification];
    for (const entry of specifications) {
      for (const path of entry.path.split(' ')) {
        if (path === 'items.course') {
          document.items = document.items.map((item) => ({
            ...item,
            course: ref(state.courses, item.course, entry.select),
          }));
        } else {
          const target =
            path === 'course' ? state.courses : path === 'term' ? state.terms : state.users;
          document[path] = ref(target, document[path], entry.select);
        }
      }
    }
    return document;
  }
  function query(Model, filter, single = false) {
    let fields;
    let order;
    let skip = 0;
    let limit = Infinity;
    const populations = [];
    const chain = {
      select(value) {
        fields = value;
        return chain;
      },
      populate(value, select) {
        populations.push(typeof value === 'string' ? { path: value, select } : value);
        return chain;
      },
      sort(value) {
        order = value;
        return chain;
      },
      skip(value) {
        skip = value;
        return chain;
      },
      limit(value) {
        limit = value;
        return chain;
      },
      lean: () => chain,
      session: () => chain,
      then(resolve, reject) {
        return Promise.resolve()
          .then(() => {
            let rows = structuredClone(
              table(Model).filter((document) => matches(document, filter)),
            );
            if (order)
              rows.sort((a, b) => {
                for (const [field, direction] of Object.entries(order)) {
                  const value = (doc) =>
                    field === 'reviews.decidedAt'
                      ? Math.max(...doc.reviews.map(({ decidedAt }) => decidedAt.getTime()))
                      : get(doc, field);
                  const left = value(a);
                  const right = value(b);
                  if (left < right) return -direction;
                  if (left > right) return direction;
                }
                return 0;
              });
            rows = rows.slice(skip, skip + limit).map((document) => {
              for (const specification of populations) populate(document, specification);
              return project(document, fields);
            });
            return single ? (rows[0] ?? null) : rows;
          })
          .then(resolve, reject);
      },
    };
    return chain;
  }
  for (const Model of [
    GraduationPlan,
    User,
    AcademicTerm,
    Course,
    CourseOffering,
    CourseResult,
    MandatoryRemovalRequest,
    StudentSchedule,
    ExtraHoursRequest,
  ]) {
    t.mock.method(Model, 'find', (filter = {}) => {
      if (Model === ExtraHoursRequest) state.requestQueries.push(structuredClone(filter));
      return query(Model, filter);
    });
    t.mock.method(Model, 'findOne', (filter) => query(Model, filter, true));
    t.mock.method(Model, 'findById', (value) => query(Model, { _id: value }, true));
    t.mock.method(
      Model,
      'countDocuments',
      async (filter) => table(Model).filter((document) => matches(document, filter)).length,
    );
  }
  for (const Model of [
    User,
    AcademicTerm,
    Course,
    CourseOffering,
    CourseResult,
    MandatoryRemovalRequest,
    StudentSchedule,
    Slot,
    ExtraHoursRequest,
  ]) {
    for (const method of [
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'deleteOne',
      'deleteMany',
      'insertMany',
      'bulkWrite',
    ])
      t.mock.method(Model, method, () => {
        throw new Error(`Unexpected write to ${Model.modelName}`);
      });
    if (Model !== ExtraHoursRequest)
      t.mock.method(Model, 'create', () => {
        throw new Error(`Unexpected creation of ${Model.modelName}`);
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
    if (state.writeFailure) throw new AppError(409, 'Audit simulated write conflict');
    const document = new ExtraHoursRequest({
      ...input,
      _id: id(1000 + state.requests.length),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await document.validate();
    state.requests.push(JSON.parse(JSON.stringify(document)));
    return [document];
  });
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  async function request(
    path = '',
    { actor = state.advisor, method = 'GET', body, token, cookie } = {},
  ) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/extra-hours-requests${path}`,
      {
        method,
        headers: {
          ...(actor && { authorization: `Bearer ${token ?? signToken(actor)}` }),
          ...(cookie && { cookie }),
          ...(body !== undefined && { 'content-type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    return { status: response.status, body: await response.json() };
  }
  const payload = (hours = [3], studentId = state.student.studentProfile.studentId) => ({
    studentId,
    courses: hours.map((requestedHours, index) => ({
      course: state.courses[index]._id,
      requestedHours,
    })),
  });
  function acceptGraduationPlan() {
    state.terms[0].endDate = new Date('2099-01-01');
    state.graduationPlans.push({
      _id: id(1999),
      student: state.student._id,
      status: 'ACCEPTED',
      terms: [state.terms[0]._id],
      reviews: [{ decidedAt: new Date('2025-01-01') }],
    });
  }
  const post = (body, actor = state.advisor) => request('', { actor, method: 'POST', body });
  function history(status, course = state.courses[0], student = state.student) {
    state.results.push({
      _id: id(2000 + state.results.length),
      student: student._id,
      course: course._id,
      academicYear: '2025/2026',
      period: 'SPRING',
      status,
      grade: status === 'FAILED' ? 'F' : null,
    });
  }
  async function rejected(body, status, message) {
    const before = state.requests.length;
    const result = await post(body);
    assert.equal(result.status, status, JSON.stringify(result.body));
    if (message) assert.match(result.body.message, message);
    assert.equal(state.requests.length, before);
    return result;
  }
  async function run(name, check) {
    await t.test(name, async () => {
      state = fixture();
      await check();
    });
  }

  await run(
    'REQ-83 new course succeeds at exactly three hours and preserves existing records',
    async () => {
      const before = JSON.stringify({
        users: state.users,
        schedules: state.schedules,
        offerings: state.offerings,
      });
      const result = await post(payload());
      assert.equal(result.status, 201, JSON.stringify(result.body));
      assert.equal(result.body.message, 'Extra-hours request submitted');
      assert.equal(result.body.data.totalCost, 2400);
      assert.equal(result.body.data.courses[0].pricePerHour, 800);
      assert.equal(result.body.data.courses[0].isRepeated, false);
      assert.equal(result.body.data.advisor, state.advisor._id);
      assert.equal(result.body.data.decision, 'PENDING');
      assert.equal(result.body.data.settlementStatus, 'NOT_APPLICABLE');
      assert.equal(
        JSON.stringify({
          users: state.users,
          schedules: state.schedules,
          offerings: state.offerings,
        }),
        before,
      );
    },
  );
  await run(
    'REQ-83 an empty saved draft is sufficient and foreign Advisor assignment is not restricted',
    async () => {
      state.schedule.items = [];
      const result = await post(payload());
      assert.equal(result.status, 201);
      assert.equal(result.body.data.eligibility.scheduledHours, 0);
      assert.notEqual(state.student.studentProfile.assignedAdvisor, state.advisor._id);
    },
  );
  for (const status of ['FAILED', 'UNATTENDED']) {
    await run(`REQ-83 ${status} course is selectable and costs EGP 1,000/hour`, async () => {
      history(status);
      const options = await request('/options?studentId=55-9993');
      assert.equal(options.status, 200);
      assert.equal(
        options.body.data.courses.find((course) => course.code === 'TEST 801').pricePerHour,
        1000,
      );
      const result = await post(payload());
      assert.equal(result.status, 201, JSON.stringify(result.body));
      assert.equal(result.body.data.totalCost, 3000);
      assert.equal(result.body.data.courses[0].isRepeated, true);
    });
  }
  await run('REQ-83 mixed new/repeated itemized costs use server history', async () => {
    state.base.creditHours = 21;
    history('FAILED', state.courses[1]);
    const result = await post(payload([1, 2]));
    assert.equal(result.status, 201, JSON.stringify(result.body));
    assert.deepEqual(
      result.body.data.courses.map((line) => [
        line.requestedHours,
        line.pricePerHour,
        line.subtotal,
      ]),
      [
        [1, 800, 800],
        [2, 1000, 2000],
      ],
    );
    assert.equal(result.body.data.totalCost, 2800);
  });
  for (const graduating of [false, true]) {
    for (const profile of [
      { academicStanding: 'PROBATION', gpa: 3 },
      { academicStanding: 'GOOD_STANDING', gpa: 3.7 },
      { academicStanding: 'GOOD_STANDING', gpa: 5 },
    ]) {
      await run(
        `REQ-83 probation/GPA ${JSON.stringify(profile)} rejected with plan confirmed: ${graduating}`,
        async () => {
          Object.assign(state.student.studentProfile, profile);
          if (graduating) acceptGraduationPlan();
          await rejected(payload([3]), 409, /Probation/);
        },
      );
    }
  }
  await run('REQ-83 good standing GPA 3.69 is accepted', async () => {
    state.student.studentProfile.gpa = 3.69;
    assert.equal((await post(payload())).status, 201);
  });
  await run(
    'REQ-83 non-graduating four hours rejected across two otherwise valid course lines',
    async () => {
      state.base.creditHours = 20;
      await rejected(payload([2, 2]), 409, /at most 3 extra/);
    },
  );
  for (const [semester, allowance] of [
    [3, 34],
    [4, 34],
    [5, 30],
    [6, 30],
    [7, 28],
    [8, 24],
    [9, 24],
    [10, 24],
  ]) {
    await run(
      `REQ-83 semester ${semester} allowance ${allowance} and 34-hour upper boundary`,
      async () => {
        state.student.studentProfile.currentSemester = semester;
        state.base.creditHours = allowance;
        acceptGraduationPlan();
        const maximum = 34 - allowance;
        state.courses[0].creditHours = Math.max(1, maximum);
        if (maximum === 0) await rejected(payload([1]), 409, /at most 0 extra/);
        else {
          const result = await post(payload([maximum]));
          assert.equal(result.status, 201, JSON.stringify(result.body));
          assert.equal(result.body.data.eligibility.standardAllowance, allowance);
          assert.equal(result.body.data.eligibility.proposedHours, 34);
          assert.equal(result.body.data.eligibility.maximumTotalHours, 34);
          await rejected(payload([maximum + 1]), 409, new RegExp(`at most ${maximum} extra`));
        }
      },
    );
  }
  await run(
    'REQ-83 non-graduating semester 5 is accepted at 33 and rejected above its three-hour increase',
    async () => {
      state.student.studentProfile.currentSemester = 5;
      state.base.creditHours = 30;
      assert.equal((await post(payload())).status, 201);
      await rejected(payload([2, 2]), 409, /at most 3 extra/);
    },
  );
  await run(
    'REQ-83 graduating semester 5 accepts four extra hours (official Excel rule)',
    async () => {
      state.student.studentProfile.currentSemester = 5;
      state.base.creditHours = 30;
      state.courses[0].creditHours = 4;
      acceptGraduationPlan();
      const options = await request('/options?studentId=' + state.student.studentProfile.studentId);
      assert.equal(options.body.data.isGraduatingWithinOneYear, true);
      assert.equal(options.body.data.maximumExtraHours, 4);
      const response = await post(payload([4]));
      assert.equal(response.status, 201);
      assert.equal(response.body.data.isGraduatingWithinOneYear, true);
    },
  );
  await run(
    'REQ-83 full course load above 34 rejected even when requested increase is within cap',
    async () => {
      state.student.studentProfile.currentSemester = 7;
      state.base.creditHours = 28;
      state.courses[0].creditHours = 7;
      acceptGraduationPlan();
      await rejected(payload([6]), 409, /proposed courses exceed/);
    },
  );
  await run(
    'REQ-83 submission rechecks a plan that expired after options were loaded',
    async () => {
      acceptGraduationPlan();
      const options = await request('/options?studentId=' + state.student.studentProfile.studentId);
      assert.equal(options.body.data.isGraduatingWithinOneYear, true);
      state.terms[0].endDate = new Date('2000-01-01');
      await rejected(payload([2, 2]), 409, /at most 3 extra/);
    },
  );
  await run('REQ-83 a submitted plan does not confirm graduation', async () => {
    acceptGraduationPlan();
    state.graduationPlans[0].status = 'SUBMITTED';
    const options = await request('/options?studentId=' + state.student.studentProfile.studentId);
    assert.equal(options.body.data.isGraduatingWithinOneYear, false);
    assert.equal(options.body.data.maximumExtraHours, 3);
  });
  await run('REQ-83 uses the latest acceptance and the end of its last selected term', async () => {
    acceptGraduationPlan();
    const expired = { _id: id(2001), endDate: new Date('2000-01-01') };
    const lastTerm = { _id: id(2002), endDate: new Date('2099-06-01') };
    state.terms.push(expired, lastTerm);
    const latest = {
      ...state.graduationPlans[0],
      _id: id(1998),
      terms: [lastTerm._id, expired._id],
      reviews: [{ decidedAt: new Date('2025-02-01') }],
    };
    state.graduationPlans.push(latest);
    const url = '/options?studentId=' + state.student.studentProfile.studentId;
    assert.equal((await request(url)).body.data.isGraduatingWithinOneYear, true);
    lastTerm.endDate = new Date('2000-06-01');
    assert.equal((await request(url)).body.data.isGraduatingWithinOneYear, false);
  });
  await run('REQ-83 already drafted requested course is counted once', async () => {
    state.schedule.items.push({ course: state.courses[0]._id, slots: [] });
    const result = await post(payload());
    assert.equal(result.status, 201);
    assert.equal(result.body.data.eligibility.proposedHours, 27);
  });
  await run('REQ-83 pre-semester-3 allowance unavailable', async () => {
    state.student.studentProfile.currentSemester = 2;
    await rejected(payload(), 409, /no advising credit-hour allowance/);
  });

  const invalidBodies = [
    [
      'forged graduation confirmation',
      (body) => {
        body.isGraduatingWithinOneYear = true;
      },
    ],
    [
      'string declaration',
      (body) => {
        body.isGraduatingWithinOneYear = 'false';
      },
    ],
    [
      'null declaration',
      (body) => {
        body.isGraduatingWithinOneYear = null;
      },
    ],
    [
      'missing student',
      (body) => {
        delete body.studentId;
      },
    ],
    [
      'invalid student ID',
      (body) => {
        body.studentId = 'bad';
      },
    ],
    [
      'no courses',
      (body) => {
        body.courses = [];
      },
    ],
    [
      'duplicate course',
      (body) => {
        body.courses.push({ ...body.courses[0] });
      },
    ],
    [
      'duplicate differently cased ObjectId',
      (body) => {
        body.courses[0].course = 'abcdefabcdefabcdefabcdef';
        body.courses.push({ ...body.courses[0], course: 'ABCDEFABCDEFABCDEFABCDEF' });
      },
    ],
    [
      'malformed course ID',
      (body) => {
        body.courses[0].course = 'TEST 801';
      },
    ],
    [
      'zero hours',
      (body) => {
        body.courses[0].requestedHours = 0;
      },
    ],
    [
      'negative hours',
      (body) => {
        body.courses[0].requestedHours = -1;
      },
    ],
    [
      'string hours',
      (body) => {
        body.courses[0].requestedHours = '3';
      },
    ],
    [
      'null hours',
      (body) => {
        body.courses[0].requestedHours = null;
      },
    ],
    [
      'over 34 hours in a line',
      (body) => {
        body.courses[0].requestedHours = 35;
      },
    ],
    [
      'forged total',
      (body) => {
        body.totalCost = 1;
      },
    ],
    [
      'forged rate',
      (body) => {
        body.courses[0].pricePerHour = 1;
      },
    ],
    [
      'forged Advisor',
      (body) => {
        body.advisor = id(90);
      },
    ],
    [
      'forged eligibility',
      (body) => {
        body.eligibility = { isOnProbation: false };
      },
    ],
    [
      'forged decision',
      (body) => {
        body.decision = 'APPROVED';
      },
    ],
  ];
  for (const [name, mutate] of invalidBodies) {
    await run(`REQ-83 body validation: ${name}`, async () => {
      const body = payload();
      mutate(body);
      const result = await rejected(body, 400, /highlighted fields/);
      assert.ok(result.body.errors.length);
      assert.ok(
        result.body.errors.every(
          (error) => typeof error.field === 'string' && typeof error.message === 'string',
        ),
      );
    });
  }
  await run('REQ-83 requested hours above the persisted course credit hours rejected', async () => {
    acceptGraduationPlan();
    const result = await rejected(payload([4]), 400, /credit hours/);
    assert.equal(result.body.errors[0].field, 'courses.0.requestedHours');
  });
  for (const status of ['PASSED', 'IN_PROGRESS']) {
    await run(`REQ-83 ${status} result prevents selection and submission`, async () => {
      history(status);
      const options = await request('/options?studentId=55-9993');
      assert.ok(!options.body.data.courses.some((course) => course.code === 'TEST 801'));
      await rejected(payload(), 409);
    });
    await run(`REQ-83 old failure does not override ${status}`, async () => {
      history('FAILED');
      history(status);
      await rejected(payload(), 409);
    });
  }
  const eligibilityCases = [
    [
      'no current term',
      () => {
        state.term.isCurrent = false;
      },
      409,
      /no current/,
    ],
    [
      'expired deadline',
      () => {
        state.term.advisingDeadline = new Date('2000-01-01');
      },
      409,
      /deadline/,
    ],
    [
      'missing draft',
      () => {
        state.schedules = [];
      },
      409,
      /Create an advising draft/,
    ],
    [
      'wrong-term draft',
      () => {
        state.schedule.term = id(99);
      },
      409,
      /Create an advising draft/,
    ],
    [
      'non-advising source',
      () => {
        state.schedule.source = 'TEMPLATE';
      },
      409,
      /Create an advising draft/,
    ],
    [
      'processed draft',
      () => {
        state.schedule.processedAt = new Date();
      },
      409,
      /Reopen/,
    ],
    [
      'inactive target student',
      () => {
        state.student.isActive = false;
      },
      404,
      /Active Advising Student/,
    ],
    [
      'normal target student',
      () => {
        state.student.studentProfile.studentType = 'NORMAL';
      },
      404,
      /Active Advising Student/,
    ],
    [
      'unpublished offering',
      () => {
        state.offerings[0].isPublished = false;
      },
      409,
      /eligible/,
    ],
    [
      'wrong-term offering',
      () => {
        state.offerings[0].term = id(99);
      },
      409,
      /eligible/,
    ],
    [
      'wrong-major offering',
      () => {
        state.offerings[0].eligibleGroups[0].major = 'CS';
      },
      409,
      /eligible/,
    ],
    [
      'later semester offering',
      () => {
        state.offerings[0].eligibleGroups[0].semester = 9;
      },
      409,
      /eligible/,
    ],
    [
      'wrong season',
      () => {
        state.courses[0].offeringSeasons = ['SPRING'];
      },
      409,
      /eligible/,
    ],
    [
      'unmet prerequisites',
      () => {
        state.courses[0].prerequisites = ['TEST 803'];
      },
      409,
      /eligible/,
    ],
    [
      'missing course',
      () => {
        state.courses.splice(0, 1);
      },
      409,
      /eligible/,
    ],
  ];
  for (const [name, mutate, status, message] of eligibilityCases) {
    await run(`REQ-83 eligibility: ${name}`, async () => {
      const body = payload();
      mutate();
      await rejected(body, status, message);
    });
  }
  await run('REQ-83 prerequisites passed and published offering restore eligibility', async () => {
    state.courses[0].prerequisites = ['TEST 803'];
    history('PASSED', state.courses[2]);
    assert.equal((await post(payload())).status, 201);
  });
  await run('REQ-83 unknown student is 404 and failures create no request', async () => {
    await rejected(payload([3], '55-1111'), 404);
    state.writeFailure = true;
    await rejected(payload(), 409, /simulated write conflict/);
  });

  for (const actorName of ['coordinator', 'normal', 'student', 'admin', 'removed']) {
    await run(`REQ-83 ${actorName} cannot submit or load options`, async () => {
      assert.equal((await post(payload(), state[actorName])).status, 403);
      assert.equal(
        (await request('/options?studentId=55-9993', { actor: state[actorName] })).status,
        403,
      );
      assert.equal(state.requests.length, 0);
    });
  }
  for (const actorName of ['advisor', 'normal', 'student', 'admin', 'removed']) {
    await run(`REQ-84/85 ${actorName} cannot list, search or retrieve details`, async () => {
      for (const path of ['', '?search=55-9993', `/${id(1000)}`])
        assert.equal((await request(path, { actor: state[actorName] })).status, 403);
    });
  }
  await run(
    'REQ-83–85 missing, malformed, expired, inactive and revoked sessions rejected',
    async () => {
      for (const path of ['', '/options?studentId=55-9993', `/${id(1000)}`]) {
        assert.equal((await request(path, { actor: null })).status, 401);
        assert.equal((await request(path, { token: 'invalid' })).status, 401);
      }
      const expired = jwt.sign(
        { sub: state.advisor._id, role: 'ADVISOR', v: 0 },
        process.env.JWT_SECRET,
        { expiresIn: -1 },
      );
      assert.equal((await request('/options?studentId=55-9993', { token: expired })).status, 401);
      const revoked = signToken(state.advisor);
      state.advisor.sessionVersion += 1;
      assert.equal((await request('/options?studentId=55-9993', { token: revoked })).status, 401);
      assert.equal((await post(payload(), state.inactive)).status, 401);
      assert.equal(
        (await request('', { actor: null, method: 'POST', body: payload() })).status,
        401,
      );
    },
  );
  await run(
    'REQ-84 cookie authentication works and explicit Bearer identity takes precedence',
    async () => {
      const cookie = `token=${signToken(state.coordinator)}`;
      assert.equal((await request('', { actor: null, cookie })).status, 200);
      assert.equal((await request('', { actor: state.advisor, cookie })).status, 403);
      assert.equal(
        (await request('', { actor: state.coordinator, token: 'invalid', cookie })).status,
        401,
      );
    },
  );

  async function addRequest(studentId = '55-9993') {
    if (
      studentId === state.otherStudent.studentProfile.studentId &&
      !state.schedules.some((schedule) => same(schedule.student, state.otherStudent._id))
    )
      state.schedules.push({
        ...structuredClone(state.schedule),
        _id: id(51),
        student: state.otherStudent._id,
      });
    const result = await post(payload([3], studentId));
    assert.equal(result.status, 201, JSON.stringify(result.body));
    return result.body.data;
  }
  await run(
    'REQ-84 list and detail contain every required field, populated identities and no private user fields',
    async () => {
      history('FAILED');
      const created = await addRequest();
      const detail = await request(`/${created._id}`, { actor: state.coordinator });
      assert.equal(detail.status, 200);
      const data = detail.body.data;
      assert.equal(data.student.fullName, state.student.fullName);
      assert.equal(data.student.studentProfile.studentId, '55-9993');
      assert.equal(data.advisor.fullName, state.advisor.fullName);
      assert.equal(data.advisor.email, state.advisor.email);
      assert.equal(data.term.academicYear, '2026/2027');
      assert.equal(data.requestedHours, 3);
      assert.equal(data.courses[0].code, 'TEST 801');
      assert.equal(data.courses[0].creditHours, 3);
      assert.equal(data.courses[0].requestedHours, 3);
      assert.equal(data.courses[0].pricePerHour, 1000);
      assert.equal(data.courses[0].subtotal, 3000);
      assert.equal(data.totalCost, 3000);
      assert.equal(data.decision, 'PENDING');
      assert.equal(data.settlementStatus, 'NOT_APPLICABLE');
      for (const field of [
        'standardAllowance',
        'scheduledHours',
        'proposedHours',
        'maximumTotalHours',
        'isOnProbation',
        'hasBachelorProject',
        'checkedAt',
      ])
        assert.ok(field in data.eligibility, field);
      assert.ok(Number.isFinite(Date.parse(data.createdAt)));
      assert.equal(data.student.passwordHash, undefined);
      assert.equal(data.student.resetOtpHash, undefined);
      assert.equal(data.student.studentProfile.walletBalance, undefined);
      assert.equal(data.advisor.passwordHash, undefined);
      assert.equal(data.id, undefined);
      assert.equal(data.__v, undefined);
      const list = await request('', { actor: state.coordinator });
      assert.deepEqual(list.body.data[0], data);
      assert.deepEqual(list.body.meta, { page: 1, limit: 20, total: 1 });
    },
  );
  await run(
    'REQ-84 stored decision and settlement metadata are returned without implementing transitions',
    async () => {
      const created = await addRequest();
      state.requests[0].decision = 'REJECTED';
      state.requests[0].settlementStatus = 'CANCELLED';
      const detail = await request(`/${created._id}`, { actor: state.coordinator });
      assert.equal(detail.body.data.decision, 'REJECTED');
      assert.equal(detail.body.data.settlementStatus, 'CANCELLED');
    },
  );
  await run(
    'REQ-84 empty list, invalid ID and missing request have correct responses',
    async () => {
      assert.deepEqual((await request('', { actor: state.coordinator })).body, {
        data: [],
        meta: { page: 1, limit: 20, total: 0 },
      });
      assert.equal((await request('/bad-id', { actor: state.coordinator })).status, 400);
      assert.equal((await request(`/${id(9000)}`, { actor: state.coordinator })).status, 404);
    },
  );
  await run(
    'REQ-84 multi-page results have total counts, deterministic tie order and no overlap',
    async () => {
      for (let index = 0; index < 23; index++) await addRequest(index % 2 ? '55-9994' : '55-9993');
      for (const record of state.requests) record.createdAt = '2026-11-01T00:00:00.000Z';
      const first = await request('', { actor: state.coordinator });
      const second = await request('?page=2', { actor: state.coordinator });
      assert.deepEqual(first.body.meta, { page: 1, limit: 20, total: 23 });
      assert.equal(first.body.data.length, 20);
      assert.equal(second.body.data.length, 3);
      const ids = [...first.body.data, ...second.body.data].map((record) => record._id);
      assert.equal(new Set(ids).size, 23);
      assert.deepEqual(
        ids,
        state.requests
          .map((record) => record._id)
          .sort()
          .reverse(),
      );
      assert.equal((await request('?page=3', { actor: state.coordinator })).body.data.length, 0);
      const custom = await request('?page=2&limit=5', { actor: state.coordinator });
      assert.deepEqual(custom.body.meta, { page: 2, limit: 5, total: 23 });
      assert.equal(custom.body.data.length, 5);
      assert.equal(
        (await request('?limit=100', { actor: state.coordinator })).body.data.length,
        23,
      );
    },
  );
  await run(
    'REQ-85 exact and partial ID matches distinguish multiple students and ignore names',
    async () => {
      await addRequest();
      await addRequest();
      await addRequest('55-9994');
      for (const [search, total] of [
        ['55-9993', 2],
        ['55-9994', 1],
        ['9993', 2],
        ['55-999', 3],
        [' 55-9994 ', 1],
        ['55-1111', 0],
        ['REQ83 Audit Student', 0],
      ]) {
        const response = await request(`?search=${encodeURIComponent(search)}`, {
          actor: state.coordinator,
        });
        assert.equal(response.status, 200);
        assert.equal(response.body.meta.total, total, search);
        assert.equal(response.body.data.length, total, search);
        if (search.trim() === '55-9994')
          assert.equal(response.body.data[0].student.studentProfile.studentId, '55-9994');
      }
    },
  );
  await run(
    'REQ-85 literal regex characters and injection-shaped searches do not widen results',
    async () => {
      await addRequest();
      await addRequest('55-9994');
      for (const search of [
        '.*',
        '^55',
        '55-999[34]',
        '(55-9993)',
        '$ne',
        '[',
        '\\',
        '55-9993|55-9994',
      ]) {
        const result = await request(`?search=${encodeURIComponent(search)}`, {
          actor: state.coordinator,
        });
        assert.equal(result.status, 200);
        assert.equal(result.body.meta.total, 0, search);
      }
    },
  );
  await run(
    'REQ-85 clearing, whitespace and omitted search return all requests; no matching student is empty',
    async () => {
      await addRequest();
      await addRequest('55-9994');
      assert.equal(
        (await request('?search=55-1111', { actor: state.coordinator })).body.meta.total,
        0,
      );
      for (const path of ['', '?search=', '?search=%20%20']) {
        const result = await request(path, { actor: state.coordinator });
        assert.equal(result.body.meta.total, 2);
        assert.equal(result.body.data.length, 2);
        assert.deepEqual(state.requestQueries.at(-1), {});
      }
      assert.equal(
        (await request('?search=55-9995', { actor: state.coordinator })).body.meta.total,
        0,
      );
    },
  );
  await run(
    'REQ-85 search and pagination combine without losing total matching count',
    async () => {
      for (let index = 0; index < 5; index++) await addRequest();
      await addRequest('55-9994');
      const result = await request('?search=55-9993&page=2&limit=2', { actor: state.coordinator });
      assert.deepEqual(result.body.meta, { page: 2, limit: 2, total: 5 });
      assert.equal(result.body.data.length, 2);
      assert.ok(
        result.body.data.every((record) => record.student.studentProfile.studentId === '55-9993'),
      );
    },
  );
  for (const invalid of [
    'page=0',
    'page=-1',
    'page=1.5',
    'page=abc',
    'limit=0',
    'limit=101',
    'search=a&search=b',
    'search[$ne]=x',
    'decision=PENDING',
    'search=' + 'x'.repeat(31),
  ]) {
    await run(`REQ-84/85 invalid query rejected: ${invalid}`, async () => {
      assert.equal((await request(`?${invalid}`, { actor: state.coordinator })).status, 400);
    });
  }
});
