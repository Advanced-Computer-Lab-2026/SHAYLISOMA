import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/extra-hours-review-unused';
process.env.JWT_SECRET = 'req86-88-isolated-tests-only-secret-at-least-32-characters';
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
  WalletTransaction,
} = await import('../models/index.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { signToken } = await import('../utils/token.js');
const {
  filterExtraHoursRequests,
  decideExtraHoursRequest,
  getApprovedExtraHours,
  selectSettlementOption,
} = await import('../services/extraHoursReview.service.js');

const id = (number) => number.toString(16).padStart(24, '0');
const equal = (a, b) => {
  const absent = (value) => value === null || value === undefined;
  return absent(a) || absent(b) ? absent(a) && absent(b) : String(a) === String(b);
};
const get = (value, path) => path.split('.').reduce((result, key) => result?.[key], value);
function matches(document, filter) {
  return Object.entries(filter).every(([path, wanted]) => {
    const actual = get(document, path);
    if (wanted && typeof wanted === 'object' && !(wanted instanceof Date)) {
      if ('$in' in wanted) return wanted.$in.some((value) => equal(actual, value));
      if ('$elemMatch' in wanted) return actual?.some((value) => matches(value, wanted.$elemMatch));
    }
    return Array.isArray(actual)
      ? actual.some((value) => equal(value, wanted))
      : equal(actual, wanted);
  });
}
function project(document, fields) {
  if (!document || !fields) return document;
  const result = { _id: document._id };
  for (const path of fields.split(' ')) {
    if (!path) continue;
    const value = get(document, path);
    if (value === undefined) continue;
    const keys = path.split('.');
    const last = keys.pop();
    let target = result;
    for (const key of keys) target = target[key] ??= {};
    target[last] = structuredClone(value);
  }
  return result;
}
function fixtures() {
  const advisor = {
    _id: id(1),
    fullName: 'Advisor A',
    email: 'a@guc.edu.eg',
    role: 'ADVISOR',
    isActive: true,
    advisorProfile: { isInAdvisingSystem: true },
  };
  const advisorB = {
    ...structuredClone(advisor),
    _id: id(2),
    fullName: 'Advisor B',
    email: 'b@guc.edu.eg',
    isActive: false,
  };
  const coordinator = {
    _id: id(3),
    fullName: 'Coordinator A',
    email: 'c@guc.edu.eg',
    role: 'COORDINATOR',
    isActive: true,
  };
  const coordinatorB = { ...coordinator, _id: id(4), fullName: 'Coordinator B' };
  const student = {
    _id: id(5),
    fullName: 'Student A',
    email: 'a@student.guc.edu.eg',
    passwordHash: 'private',
    role: 'STUDENT',
    isActive: true,
    studentProfile: {
      studentId: '55-9993',
      studentType: 'ADVISING',
      major: 'DMET',
      currentSemester: 7,
      gpa: 3,
      academicStanding: 'GOOD_STANDING',
      workflowStatus: 'DRAFT',
      walletBalance: 9000,
    },
  };
  const studentB = {
    ...structuredClone(student),
    _id: id(6),
    fullName: 'Student B',
    studentProfile: { ...student.studentProfile, studentId: '55-9994' },
  };
  const normal = {
    ...structuredClone(student),
    _id: id(7),
    studentProfile: { ...student.studentProfile, studentType: 'NORMAL' },
  };
  const admin = { _id: id(8), role: 'ADMIN', isActive: true };
  const inactive = { ...coordinator, _id: id(9), isActive: false };
  const term = {
    _id: id(10),
    isCurrent: true,
    season: 'WINTER',
    academicYear: '2026/2027',
    advisingDeadline: new Date('2099-01-01'),
  };
  const courses = [0, 1].map((number) => ({
    _id: id(20 + number),
    code: `TEST ${801 + number}`,
    name: `Test ${number + 1}`,
    creditHours: 3,
    type: 'ELECTIVE',
    majors: ['DMET'],
    recommendedSemester: 7,
    offeringSeasons: ['WINTER'],
    prerequisites: [],
  }));
  const base = {
    _id: id(22),
    code: 'BASE 701',
    name: 'Saved courses',
    creditHours: 28,
    type: 'CORE',
  };
  const schedule = {
    _id: id(30),
    student: student._id,
    term: term._id,
    source: 'ADVISING',
    processedAt: null,
    version: 1,
    items: [{ course: base._id, slots: [] }],
  };
  const offerings = courses.map((course, number) => ({
    _id: id(40 + number),
    course: course._id,
    term: term._id,
    isPublished: true,
    eligibleGroups: [{ major: 'DMET', semester: 7 }],
  }));
  const pending = {
    _id: id(50),
    student: student._id,
    advisor: advisor._id,
    term: term._id,
    schedule: schedule._id,
    scheduleVersion: 1,
    isGraduatingWithinOneYear: false,
    courses: [
      {
        course: courses[0]._id,
        code: courses[0].code,
        name: courses[0].name,
        creditHours: 3,
        requestedHours: 3,
        isRepeated: false,
        pricePerHour: 800,
        subtotal: 2400,
      },
    ],
    requestedHours: 3,
    totalCost: 2400,
    eligibility: {
      standardAllowance: 28,
      scheduledHours: 28,
      proposedHours: 31,
      maximumTotalHours: 31,
      isOnProbation: false,
      hasBachelorProject: false,
      checkedAt: new Date('2026-11-01'),
    },
    decision: 'PENDING',
    settlementStatus: 'NOT_APPLICABLE',
    responseNote: '',
    coordinator: null,
    decidedAt: null,
    createdAt: new Date('2026-11-01'),
    updatedAt: new Date('2026-11-01'),
    __v: 0,
  };
  const approved = {
    ...structuredClone(pending),
    _id: id(51),
    student: studentB._id,
    advisor: advisorB._id,
    decision: 'APPROVED',
    settlementOption: 'PAY_NOW',
    settlementStatus: 'AWAITING_PAYMENT_CHOICE',
  };
  const deferred = {
    ...structuredClone(approved),
    _id: id(52),
    settlementOption: 'NEXT_INSTALLMENT',
    settlementStatus: 'DEFERRED_TO_NEXT_INSTALLMENT',
  };
  const rejected = {
    ...structuredClone(pending),
    _id: id(53),
    advisor: advisorB._id,
    decision: 'REJECTED',
    settlementOption: null,
  };
  return {
    advisor,
    advisorB,
    coordinator,
    coordinatorB,
    student,
    studentB,
    normal,
    admin,
    inactive,
    users: [
      advisor,
      advisorB,
      coordinator,
      coordinatorB,
      student,
      studentB,
      normal,
      admin,
      inactive,
    ],
    term,
    terms: [term],
    graduationPlans: [],
    courses: [...courses, base],
    base,
    schedule,
    schedules: [schedule],
    offerings,
    results: [],
    mandatoryRemovalRequests: [],
    pending,
    requests: [pending, approved, deferred, rejected],
    updates: [],
  };
}

test('REQ-86–88 isolated HTTP integration and additive-model contract', async (t) => {
  let state = fixtures();
  t.mock.method(mongoose, 'connect', () => {
    throw new Error('Live database connections forbidden');
  });
  t.mock.method(mongoose, 'createConnection', () => {
    throw new Error('Live database connections forbidden');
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
  function populate(document, specification) {
    for (const entry of Array.isArray(specification) ? specification : [specification]) {
      for (const path of entry.path.split(' ')) {
        const documents =
          path === 'course' ? state.courses : path === 'term' ? state.terms : state.users;
        const reference = (value) =>
          project(
            structuredClone(documents.find((candidate) => equal(candidate._id, value)) ?? null),
            entry.select,
          );
        if (path === 'items.course')
          document.items = document.items.map((item) => ({
            ...item,
            course: project(
              structuredClone(
                state.courses.find((course) => equal(course._id, item.course)) ?? null,
              ),
              entry.select,
            ),
          }));
        else document[path] = reference(document[path]);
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
      populate(value, select) {
        populations.push(typeof value === 'string' ? { path: value, select } : value);
        return chain;
      },
      lean: () => chain,
      session: () => chain,
      then(resolve, reject) {
        return Promise.resolve()
          .then(() => {
            let documents = structuredClone(
              table(Model).filter((document) => matches(document, filter)),
            );
            if (order)
              documents.sort((a, b) => {
                for (const [field, direction] of Object.entries(order)) {
                  if (get(a, field) < get(b, field)) return -direction;
                  if (get(a, field) > get(b, field)) return direction;
                }
                return 0;
              });
            documents = documents.slice(skip, skip + limit).map((document) => {
              for (const specification of populations) populate(document, specification);
              return project(document, fields);
            });
            return single ? (documents[0] ?? null) : documents;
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
    t.mock.method(Model, 'find', (filter = {}) => query(Model, filter));
    t.mock.method(Model, 'findOne', (filter) => query(Model, filter, true));
    t.mock.method(Model, 'findById', (value) => query(Model, { _id: value }, true));
    t.mock.method(
      Model,
      'countDocuments',
      async (filter) => table(Model).filter((document) => matches(document, filter)).length,
    );
  }
  t.mock.method(ExtraHoursRequest, 'distinct', async (field) => [
    ...new Set(state.requests.map((request) => request[field])),
  ]);
  for (const Model of [
    User,
    AcademicTerm,
    Course,
    CourseOffering,
    CourseResult,
    MandatoryRemovalRequest,
    StudentSchedule,
    Slot,
    WalletTransaction,
    ExtraHoursRequest,
  ]) {
    for (const method of [
      'create',
      'updateOne',
      'updateMany',
      'insertMany',
      'deleteOne',
      'deleteMany',
      'bulkWrite',
    ])
      t.mock.method(Model, method, () => {
        throw new Error(`Forbidden write: ${Model.modelName}.${method}`);
      });
    if (Model !== ExtraHoursRequest)
      t.mock.method(Model, 'findOneAndUpdate', () => {
        throw new Error(`Forbidden update: ${Model.modelName}`);
      });
  }
  t.mock.method(ExtraHoursRequest.db, 'transaction', async (work) => work({}));
  const originalFindOne = User.findOne.bind(User);
  t.mock.method(User, 'findOne', (filter) =>
    filter.role === 'STUDENT' && filter._id && Object.keys(filter).length === 2
      ? { session: async () => null }
      : originalFindOne(filter),
  );
  t.mock.method(ExtraHoursRequest, 'findOneAndUpdate', async (filter, update, options) => {
    state.updates.push({
      filter: structuredClone(filter),
      update: structuredClone(update),
      options,
    });
    if (state.forceConflict) return null;
    const index = state.requests.findIndex((request) => matches(request, filter));
    if (index < 0) return null;
    const current = state.requests[index];
    const updated = {
      ...current,
      ...structuredClone(update.$set),
      __v: current.__v + update.$inc.__v,
      updatedAt: new Date(),
    };
    // Commit before yielding: models a single conditional atomic database update.
    state.requests[index] = updated;
    return structuredClone(updated);
  });
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  async function request(path = '', actor = state.coordinator, method = 'GET', body) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/extra-hours-review${path}`,
      {
        method,
        headers: {
          ...(actor && { authorization: `Bearer ${signToken(actor)}` }),
          ...(body !== undefined && { 'content-type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    return { status: response.status, body: await response.json() };
  }
  const decision = (
    body = { decision: 'APPROVED', responseNote: 'Eligibility and cost confirmed' },
    actor = state.coordinator,
    requestId = state.pending._id,
  ) => request(`/${requestId}/decide`, actor, 'POST', body);
  async function run(name, check) {
    await t.test(name, async () => {
      state = fixtures();
      await check();
    });
  }
  function result(status, course = state.courses[0]) {
    state.results.push({
      _id: id(90 + state.results.length),
      student: state.student._id,
      course: course._id,
      academicYear: '2025/2026',
      period: 'WINTER',
      status,
    });
  }

  await run(
    'REQ-86 no filters returns all requests; each filter is applied and combinations use AND',
    async () => {
      const checks = [
        ['', 4],
        [`?advisor=${state.advisor._id}`, 1],
        [`?advisor=${state.advisorB._id}`, 3],
        ['?decision=PENDING', 1],
        ['?decision=APPROVED', 2],
        ['?decision=REJECTED', 1],
        ['?settlementOption=UNSELECTED', 2],
        ['?settlementOption=PAY_NOW', 1],
        ['?settlementOption=NEXT_INSTALLMENT', 1],
        ['?settlementStatus=AWAITING_PAYMENT_CHOICE', 1],
        ['?settlementStatus=DEFERRED_TO_NEXT_INSTALLMENT', 1],
        [
          `?advisor=${state.advisorB._id}&decision=APPROVED&settlementOption=PAY_NOW&settlementStatus=AWAITING_PAYMENT_CHOICE`,
          1,
        ],
        [`?advisor=${state.advisor._id}&decision=APPROVED`, 0],
      ];
      for (const [path, count] of checks) {
        const response = await request(path);
        assert.equal(response.status, 200);
        assert.equal(response.body.meta.total, count, path);
        assert.equal(response.body.data.length, count, path);
      }
      assert.equal((await request('')).body.meta.total, 4);
    },
  );
  await run(
    'REQ-86 null and absent settlement options are unselected without migration',
    async () => {
      assert.equal('settlementOption' in state.pending, false);
      const response = await request('?settlementOption=UNSELECTED');
      assert.deepEqual(response.body.data.map((row) => row._id).sort(), [id(50), id(53)]);
      assert.equal('settlementOption' in state.pending, false);
    },
  );
  await run(
    'REQ-86 options include actual requesting Advisors, including inactive historical requesters',
    async () => {
      const response = await request('/advisors');
      assert.equal(response.status, 200);
      assert.deepEqual(
        response.body.data.map((advisor) => advisor._id),
        [state.advisor._id, state.advisorB._id],
      );
      assert.ok(response.body.data.every((advisor) => !('passwordHash' in advisor)));
    },
  );
  await run(
    'REQ-86 pagination preserves matching total and populated request identities',
    async () => {
      const response = await request('?decision=APPROVED&page=2&limit=1');
      assert.deepEqual(response.body.meta, { page: 2, limit: 1, total: 2 });
      assert.equal(response.body.data.length, 1);
      assert.equal(response.body.data[0].student.fullName, 'Student B');
      assert.equal(response.body.data[0].advisor.fullName, 'Advisor B');
      assert.equal((await request('?page=99')).body.data.length, 0);
    },
  );
  for (const query of [
    'advisor=bad',
    'decision=PAID',
    'settlementOption=NONE',
    'settlementOption=null',
    'settlementStatus=UNKNOWN',
    'page=0',
    'limit=101',
    'decision=PENDING&decision=APPROVED',
    'search=55-9993',
  ]) {
    await run(`REQ-86 invalid/unsupported query: ${query}`, async () => {
      assert.equal((await request(`?${query}`)).status, 400);
    });
  }

  await run(
    'REQ-87 approve records metadata, leaves snapshots and all existing student/schedule data unchanged',
    async () => {
      const before = structuredClone({
        users: state.users,
        schedules: state.schedules,
        offerings: state.offerings,
        costs: state.pending.courses,
        total: state.pending.totalCost,
        eligibility: state.pending.eligibility,
      });
      const response = await decision();
      assert.equal(response.status, 200, JSON.stringify(response.body));
      assert.equal(response.body.data.decision, 'APPROVED');
      assert.equal(response.body.data.responseNote, 'Eligibility and cost confirmed');
      assert.equal(response.body.data.coordinator._id, state.coordinator._id);
      assert.ok(Number.isFinite(Date.parse(response.body.data.decidedAt)));
      assert.equal(response.body.data.settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(response.body.data.settlementOption ?? null, null);
      const stored = state.requests.find((record) => record._id === state.pending._id);
      assert.deepEqual(
        {
          users: state.users,
          schedules: state.schedules,
          offerings: state.offerings,
          costs: stored.courses,
          total: stored.totalCost,
          eligibility: stored.eligibility,
        },
        before,
      );
      assert.deepEqual(Object.keys(state.updates[0].update.$set).sort(), [
        'coordinator',
        'decidedAt',
        'decision',
        'responseNote',
        'settlementStatus',
      ]);
    },
  );
  await run(
    'REQ-87 rejection requires no current eligibility and never makes a student-visible approval',
    async () => {
      state.student.studentProfile.gpa = 5;
      state.schedules = [];
      state.term.isCurrent = false;
      const response = await decision({ decision: 'REJECTED', responseNote: 'Not eligible' });
      assert.equal(response.status, 200);
      assert.equal(response.body.data.decision, 'REJECTED');
      assert.equal(response.body.data.settlementStatus, 'NOT_APPLICABLE');
      assert.equal((await request(`/mine/${state.pending._id}`, state.student)).status, 404);
    },
  );
  await run(
    'REQ-87 response note is trimmed and the 2000-character boundary accepted',
    async () => {
      const response = await decision({
        decision: 'REJECTED',
        responseNote: `  ${'x'.repeat(2000)}  `,
      });
      assert.equal(response.status, 200);
      assert.equal(response.body.data.responseNote.length, 2000);
    },
  );
  for (const body of [
    { decision: 'APPROVED' },
    { decision: 'APPROVED', responseNote: '   ' },
    { decision: 'APPROVED', responseNote: 'x'.repeat(2001) },
    { decision: 'WITHDRAWN', responseNote: 'No' },
    { decision: 'APPROVED', responseNote: 1 },
    { decision: 'APPROVED', responseNote: 'Yes', totalCost: 1 },
    { decision: 'APPROVED', responseNote: 'Yes', settlementOption: 'PAY_NOW' },
    { decision: 'APPROVED', responseNote: 'Yes', coordinator: id(100) },
  ]) {
    await run(
      `REQ-87 invalid body rejected (${Object.keys(body).join(',')}, note length ${String(body.responseNote).length})`,
      async () => {
        assert.equal((await decision(body)).status, 400);
        assert.equal(state.updates.length, 0);
      },
    );
  }
  for (const status of ['APPROVED', 'REJECTED', 'WITHDRAWN']) {
    await run(`REQ-87 cannot decide ${status} again`, async () => {
      state.pending.decision = status;
      assert.equal((await decision()).status, 409);
      assert.equal(state.updates.length, 0);
    });
  }
  await run('REQ-87 cannot decide a settled or settlement-selected pending record', async () => {
    state.pending.settlementOption = 'PAY_NOW';
    assert.equal((await decision()).status, 409);
    state.pending.settlementOption = null;
    state.pending.settlementStatus = 'PAID';
    assert.equal((await decision()).status, 409);
    assert.equal(state.updates.length, 0);
  });
  const approvalFailures = [
    [
      'probation',
      () => {
        state.student.studentProfile.academicStanding = 'PROBATION';
      },
    ],
    [
      'GPA threshold',
      () => {
        state.student.studentProfile.gpa = 3.7;
      },
    ],
    [
      'inactive student',
      () => {
        state.student.isActive = false;
      },
    ],
    [
      'normal student',
      () => {
        state.student.studentProfile.studentType = 'NORMAL';
      },
    ],
    [
      'old term',
      () => {
        state.term.isCurrent = false;
      },
    ],
    [
      'deadline',
      () => {
        state.term.advisingDeadline = new Date('2000-01-01');
      },
    ],
    [
      'missing schedule',
      () => {
        state.schedules = [];
      },
    ],
    [
      'processed schedule',
      () => {
        state.schedule.processedAt = new Date();
      },
    ],
    [
      'unpublished offering',
      () => {
        state.offerings[0].isPublished = false;
      },
    ],
    [
      'wrong major',
      () => {
        state.offerings[0].eligibleGroups[0].major = 'CS';
      },
    ],
    [
      'prerequisites',
      () => {
        state.courses[0].prerequisites = ['TEST 802'];
      },
    ],
    [
      'passed course',
      () => {
        result('PASSED');
      },
    ],
    [
      'in-progress course',
      () => {
        result('IN_PROGRESS');
      },
    ],
    [
      'changed repeated rate',
      () => {
        result('FAILED');
      },
    ],
    [
      'forged stored total',
      () => {
        state.pending.totalCost = 1;
      },
    ],
    [
      'changed course hours',
      () => {
        state.courses[0].creditHours = 4;
      },
    ],
    [
      'increased draft load',
      () => {
        state.base.creditHours = 34;
      },
    ],
    [
      'malformed stored requested hours',
      () => {
        state.pending.courses[0].requestedHours = -1;
      },
    ],
  ];
  for (const [name, mutate] of approvalFailures) {
    await run(`REQ-87 fresh eligibility/cost check: ${name}`, async () => {
      mutate();
      const response = await decision();
      assert.equal(response.status, 409, JSON.stringify(response.body));
      assert.equal(state.pending.decision, 'PENDING');
      assert.equal(state.updates.length, 0);
    });
  }
  for (const status of ['FAILED', 'UNATTENDED']) {
    await run(
      `REQ-87 confirms a valid ${status} rate without re-pricing the saved request`,
      async () => {
        result(status);
        Object.assign(state.pending.courses[0], {
          isRepeated: true,
          pricePerHour: 1000,
          subtotal: 3000,
        });
        state.pending.totalCost = 3000;
        const response = await decision();
        assert.equal(response.status, 200, JSON.stringify(response.body));
        assert.equal(response.body.data.totalCost, 3000);
      },
    );
  }
  await run(
    'REQ-87 graduating request can reach 34; above-cap saved requests are rejected',
    async () => {
      state.terms[0].endDate = new Date('2099-01-01');
      state.graduationPlans.push({
        _id: id(1999),
        student: state.student._id,
        status: 'ACCEPTED',
        terms: [state.terms[0]._id],
      });
      state.pending.requestedHours = 6;
      Object.assign(state.pending.courses[0], {
        creditHours: 6,
        requestedHours: 6,
        subtotal: 4800,
      });
      state.courses[0].creditHours = 6;
      state.pending.totalCost = 4800;
      assert.equal((await decision()).status, 200);
    },
  );
  await run(
    'REQ-87 non-graduating over three hours and graduating over 34 are independently rejected',
    async () => {
      state.pending.isGraduatingWithinOneYear = true; // A legacy declaration is not plan evidence.
      state.pending.requestedHours = 4;
      state.pending.courses[0].requestedHours = 4;
      state.courses[0].creditHours = 4;
      assert.equal((await decision()).status, 409);
      state.terms[0].endDate = new Date('2099-01-01');
      state.graduationPlans.push({
        _id: id(1999),
        student: state.student._id,
        status: 'ACCEPTED',
        terms: [state.terms[0]._id],
      });
      state.pending.requestedHours = 7;
      state.pending.courses[0].requestedHours = 7;
      state.courses[0].creditHours = 7;
      assert.equal((await decision()).status, 409);
      assert.equal(state.updates.length, 0);
    },
  );
  await run('REQ-87 conditional-write conflict is surfaced without reporting success', async () => {
    state.forceConflict = true;
    assert.equal((await decision()).status, 409);
    assert.equal(state.pending.decision, 'PENDING');
  });
  await run(
    'REQ-87 concurrent Coordinator decisions produce one winner and preserve its metadata',
    async () => {
      const responses = await Promise.all([
        decision({ decision: 'APPROVED', responseNote: 'A' }),
        decision({ decision: 'REJECTED', responseNote: 'B' }, state.coordinatorB),
      ]);
      assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
      const winner = responses.find((response) => response.status === 200).body.data;
      assert.equal(state.requests[0].responseNote, winner.responseNote);
      assert.equal(state.requests[0].__v, 1);
    },
  );

  await run(
    'REQ-88 only approved own requests are listed; pending/rejected/other students are hidden',
    async () => {
      assert.equal((await request('/mine', state.student)).body.meta.total, 0);
      const response = await request('/mine', state.studentB);
      assert.equal(response.status, 200);
      assert.equal(response.body.meta.total, 2);
      assert.ok(
        response.body.data.every(
          (record) => record.student._id === state.studentB._id && record.decision === 'APPROVED',
        ),
      );
      assert.equal((await request(`/mine/${id(51)}`, state.student)).status, 404);
      assert.equal((await request(`/mine/${id(50)}`, state.student)).status, 404);
      assert.equal((await request(`/mine/${id(53)}`, state.student)).status, 404);
    },
  );
  await run(
    'REQ-88 newly approved request is readable with full saved prices and response note',
    async () => {
      await decision();
      const response = await request(`/mine/${state.pending._id}`, state.student);
      assert.equal(response.status, 200);
      const data = response.body.data;
      assert.equal(data.courses[0].code, 'TEST 801');
      assert.equal(data.courses[0].creditHours, 3);
      assert.equal(data.courses[0].requestedHours, 3);
      assert.equal(data.courses[0].pricePerHour, 800);
      assert.equal(data.courses[0].subtotal, 2400);
      assert.equal(data.totalCost, 2400);
      assert.equal(data.responseNote, 'Eligibility and cost confirmed');
      assert.equal(data.student.passwordHash, undefined);
      assert.equal(data.student.studentProfile.walletBalance, undefined);
      assert.equal((await request('/mine?page=1&limit=1', state.student)).body.meta.total, 1);
    },
  );
  await run('REQ-88 ID/ownership and query validation cannot be bypassed', async () => {
    for (const query of ['student=' + state.studentB._id, 'decision=APPROVED', 'page=0'])
      assert.equal((await request(`/mine?${query}`, state.student)).status, 400);
    assert.equal((await request('/mine/bad', state.student)).status, 400);
    assert.equal((await request(`/mine/${id(999)}`, state.student)).status, 404);
  });
  for (const actor of ['advisor', 'student', 'normal', 'admin']) {
    await run(`REQ-86/87 ${actor} forbidden`, async () => {
      for (const path of ['', '/advisors', `/${state.pending._id}`])
        assert.equal((await request(path, state[actor])).status, 403);
      assert.equal((await decision(undefined, state[actor])).status, 403);
      assert.equal(state.updates.length, 0);
    });
  }
  for (const actor of ['advisor', 'coordinator', 'admin', 'normal']) {
    await run(`REQ-88 ${actor} forbidden`, async () => {
      assert.equal((await request('/mine', state[actor])).status, 403);
      assert.equal((await request(`/mine/${id(51)}`, state[actor])).status, 403);
    });
  }
  await run(
    'REQ-86–88 missing/inactive sessions and absent or malformed request IDs rejected',
    async () => {
      for (const path of ['', '/mine', '/advisors', `/${state.pending._id}`])
        assert.equal((await request(path, null)).status, 401);
      assert.equal((await decision(undefined, null)).status, 401);
      assert.equal((await decision(undefined, state.inactive)).status, 401);
      assert.equal((await decision(undefined, state.coordinator, 'bad')).status, 400);
      assert.equal((await decision(undefined, state.coordinator, id(999))).status, 404);
    },
  );
  await run('REQ-86–88 services enforce permissions independently of routes', async () => {
    await assert.rejects(
      filterExtraHoursRequests(state.advisor, {}),
      (error) => error.status === 403,
    );
    await assert.rejects(
      decideExtraHoursRequest(state.student, id(50), {}),
      (error) => error.status === 403,
    );
    await assert.rejects(
      getApprovedExtraHours(state.coordinator, id(51)),
      (error) => error.status === 403,
    );
  });
  await run(
    'approved additive model fields have valid defaults and reject unapproved settlement values',
    async () => {
      const data = structuredClone(state.pending);
      delete data._id;
      const document = new ExtraHoursRequest(data);
      await document.validate();
      assert.equal(document.settlementOption, null);
      assert.equal(document.responseNote, '');
      assert.equal(document.coordinator, null);
      assert.equal(document.decidedAt, null);
      for (const value of ['PAY_NOW', 'NEXT_INSTALLMENT', null]) {
        document.settlementOption = value;
        await document.validate();
      }
      document.settlementOption = 'NONE';
      await assert.rejects(document.validate(), /settlementOption/);
    },
  );
  const selectOption = (
    option = 'PAY_NOW',
    actor = state.student,
    requestId = state.pending._id,
    extra = {},
  ) =>
    request(`/mine/${requestId}/select-settlement-option`, actor, 'POST', {
      settlementOption: option,
      ...extra,
    });
  await run('REQ-90 owner saves either option without settlement or financial writes', async () => {
    await decision();
    for (const option of ['PAY_NOW', 'NEXT_INSTALLMENT']) {
      const response = await selectOption(option);
      assert.equal(response.status, 200);
      assert.equal(response.body.data.settlementOption, option);
      assert.equal(response.body.data.settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(
        (await request(`/mine/${state.pending._id}`, state.student)).body.data.settlementOption,
        option,
      );
      const write = state.updates.at(-1);
      assert.deepEqual(write.update.$set, { settlementOption: option });
      assert.equal(write.filter.student, state.student._id);
      assert.equal(write.filter.decision, 'APPROVED');
      assert.equal(write.filter.settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(write.options.runValidators, true);
      assert.equal(write.options.returnDocument, 'after');
    }
    const count = state.updates.length;
    assert.equal((await selectOption('NEXT_INSTALLMENT')).status, 200);
    assert.equal(state.updates.length, count);
  });
  await run('REQ-90 rejects other owners, missing and unapproved requests', async () => {
    assert.equal((await selectOption()).status, 404);
    await decision();
    assert.equal((await selectOption('PAY_NOW', state.studentB)).status, 404);
    assert.equal((await selectOption('PAY_NOW', state.student, id(999))).status, 404);
  });
  await run('REQ-90 strict input and ID validation reject forged financial fields', async () => {
    await decision();
    const count = state.updates.length;
    for (const option of ['NONE', '', null, 1])
      assert.equal((await selectOption(option)).status, 400);
    for (const extra of [
      { settlementStatus: 'PAID' },
      { student: state.studentB._id },
      { totalCost: 0 },
    ])
      assert.equal(
        (await selectOption('PAY_NOW', state.student, state.pending._id, extra)).status,
        400,
      );
    assert.equal((await selectOption('PAY_NOW', state.student, 'bad')).status, 400);
    const missing = await request(
      `/mine/${state.pending._id}/select-settlement-option`,
      state.student,
      'POST',
      {},
    );
    assert.equal(missing.status, 400);
    assert.equal(state.updates.length, count);
  });
  await run('REQ-90 denies staff, normal students, inactive and missing sessions', async () => {
    for (const actor of [state.advisor, state.coordinator, state.admin, state.normal])
      assert.equal((await selectOption('PAY_NOW', actor)).status, 403);
    assert.equal((await selectOption('PAY_NOW', null)).status, 401);
    assert.equal((await selectOption('PAY_NOW', state.inactive)).status, 401);
    assert.equal(state.updates.length, 0);
  });
  await run('REQ-90 refuses terminal states and stale atomic updates', async () => {
    await decision();
    const record = state.requests.find((entry) => entry._id === state.pending._id);
    for (const status of [
      'PAID',
      'DEFERRED_TO_NEXT_INSTALLMENT',
      'FAILED',
      'CANCELLED',
      'REFUNDED',
    ]) {
      record.settlementStatus = status;
      assert.equal((await selectOption()).status, 409);
    }
    record.settlementStatus = 'AWAITING_PAYMENT_CHOICE';
    state.forceConflict = true;
    assert.equal((await selectOption()).status, 409);
    assert.equal(record.settlementOption ?? null, null);
  });
  await run('REQ-90 concurrent different choices cannot overwrite the same version', async () => {
    await decision();
    const results = await Promise.allSettled([
      selectSettlementOption(state.student, state.pending._id, { settlementOption: 'PAY_NOW' }),
      selectSettlementOption(state.student, state.pending._id, {
        settlementOption: 'NEXT_INSTALLMENT',
      }),
    ]);
    assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
    const rejected = results.find((result) => result.status === 'rejected');
    assert.equal(rejected.reason.status, 409);
    for (const write of state.updates.slice(1)) {
      assert.ok(Object.hasOwn(write.filter, '__v'));
      assert.ok(Object.hasOwn(write.filter, 'updatedAt'));
      assert.ok(Object.hasOwn(write.filter, 'settlementOption'));
    }
  });
});
