import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';

// Isolated model doubles only: no connection, credentials, seed or database writes.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/req95-96-unused';
process.env.JWT_SECRET = 'req95-96-isolated-tests-secret-at-least-32-characters';
const { default: router } = await import('./extraHoursHistory.routes.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { User } = await import('../models/User.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { Course } = await import('../models/Course.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { CourseResult } = await import('../models/CourseResult.js');
const { signToken } = await import('../utils/token.js');
const { errorHandler } = await import('../middleware/errorHandler.js');
const { decideExtraHoursRequest } = await import('../services/extraHoursReview.service.js');
const { historyVisibility } = await import('../services/extraHoursHistory.service.js');

const id = (n) => n.toString(16).padStart(24, '0');
const advisor = { _id: id(1), role: 'ADVISOR', isActive: true, fullName: 'Original Advisor' };
const otherAdvisor = { ...advisor, _id: id(2) };
const coordinator = { _id: id(3), role: 'COORDINATOR', isActive: true };
const student = {
  _id: id(4),
  role: 'STUDENT',
  isActive: true,
  studentProfile: { studentType: 'ADVISING', assignedAdvisor: otherAdvisor._id },
};
const otherStudent = { ...student, _id: id(5) };
const normal = { ...student, _id: id(6), studentProfile: { studentType: 'NORMAL' } };
const admin = { _id: id(7), role: 'ADMIN', isActive: true };
const inactive = { ...advisor, _id: id(8), isActive: false };
const users = [advisor, otherAdvisor, coordinator, student, otherStudent, normal, admin, inactive];
const base = () => ({
  _id: id(10),
  student: student._id,
  advisor: advisor._id,
  decision: 'PENDING',
  settlementStatus: 'NOT_APPLICABLE',
  settlementOption: null,
  coordinator: null,
  decidedAt: null,
  responseNote: '',
  __v: 0,
  updatedAt: new Date(0),
  createdAt: new Date(0),
  history: [],
});
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, value]) =>
    value === null || value === undefined
      ? doc[key] === null || doc[key] === undefined
      : String(doc[key]) === String(value),
  );

test('REQ-95/96 isolated API, persistence and concurrency checks', async (t) => {
  let records = [base()];
  let lastUpdate;
  function cursor(filter, single = false) {
    let skip = 0;
    let limit = Infinity;
    const query = {
      populate: () => query,
      select: () => query,
      sort: () => query,
      skip: (value) => {
        skip = value;
        return query;
      },
      limit: (value) => {
        limit = value;
        return query;
      },
      async then(resolve, reject) {
        try {
          const found = structuredClone(records.filter((doc) => matches(doc, filter)));
          resolve(single ? (found[0] ?? null) : found.slice(skip, skip + limit));
        } catch (error) {
          reject(error);
        }
      },
    };
    return query;
  }
  t.mock.method(User, 'findById', async (value) => users.find((user) => user._id === value));
  t.mock.method(ExtraHoursRequest, 'find', (filter) => {
    // REQ-83/87 overlap check (assertNoOverlappingRequest): no other live request in this fixture
    if (filter['courses.course']) {
      const none = { session: () => none, select: () => none, lean: async () => [] };
      return none;
    }
    return cursor(filter);
  });
  t.mock.method(ExtraHoursRequest, 'findOne', (filter) => cursor(filter, true));
  t.mock.method(ExtraHoursRequest, 'findById', (value) => cursor({ _id: value }, true));
  t.mock.method(
    ExtraHoursRequest,
    'countDocuments',
    async (filter) => records.filter((doc) => matches(doc, filter)).length,
  );
  t.mock.method(ExtraHoursRequest.db, 'transaction', async (work) => work({}));
  const originalFindOne = User.findOne.bind(User);
  t.mock.method(User, 'findOne', (filter) =>
    filter.role === 'STUDENT' && filter._id && Object.keys(filter).length === 2
      ? { session: async () => null }
      : originalFindOne(filter),
  );
  t.mock.method(ExtraHoursRequest, 'findOneAndUpdate', async (filter, update, options) => {
    lastUpdate = { filter, update, options };
    const doc = records.find((candidate) => matches(candidate, filter));
    if (!doc) return null;
    Object.assign(doc, update.$set);
    doc.__v += update.$inc.__v;
    doc.history ??= [];
    doc.history.push(structuredClone(update.$push.history));
    return structuredClone(doc);
  });
  const app = express();
  app.use(express.json());
  app.use('/api/extra-hours-history', router);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/extra-hours-history`;
  async function request(actor, path = '', method = 'GET', body) {
    const headers = actor ? { authorization: `Bearer ${signToken(actor)}` } : {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    const response = await fetch(url + path, {
      method,
      headers,
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }
  const withdraw = (actor = advisor) => request(actor, `/${id(10)}/withdraw`, 'POST', {});

  await t.test('role checks, authentication and inactive accounts', async () => {
    assert.equal((await request(null)).status, 401);
    for (const actor of [normal, admin, inactive])
      assert.equal((await request(actor)).status, actor === inactive ? 401 : 403);
    for (const actor of [student, coordinator]) assert.equal((await withdraw(actor)).status, 403);
    assert.throws(() => historyVisibility(inactive), { status: 403 });
  });
  await t.test('ownership filters list totals and direct reads after reassignment', async () => {
    records = [
      base(),
      { ...base(), _id: id(11), advisor: otherAdvisor._id, student: otherStudent._id },
    ];
    for (const actor of [advisor, student]) {
      const result = await request(actor);
      assert.equal(result.status, 200);
      assert.equal(result.body.meta.total, 1);
      assert.equal(result.body.data[0]._id, id(10));
      assert.equal((await request(actor, `/${id(11)}`)).status, 404);
    }
    assert.equal((await request(coordinator)).body.meta.total, 2);
    assert.equal((await request(advisor, `/${id(10)}`)).status, 200);
    assert.equal((await withdraw(otherAdvisor)).status, 404);
  });
  await t.test(
    'request validation rejects bad IDs, pagination and client state injection',
    async () => {
      assert.equal((await request(advisor, '/invalid')).status, 400);
      assert.equal((await request(advisor, '?page=0')).status, 400);
      assert.equal((await request(advisor, '?student=someone')).status, 400);
      assert.equal(
        (await request(advisor, `/${id(10)}/withdraw`, 'POST', { decision: 'WITHDRAWN' })).status,
        400,
      );
      assert.equal((await request(advisor, `/${id(99)}`)).status, 404);
    },
  );
  await t.test(
    'all required settlement statuses are displayed without invented history',
    async () => {
      for (const status of [
        'AWAITING_PAYMENT_CHOICE',
        'PAID',
        'DEFERRED_TO_NEXT_INSTALLMENT',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
      ]) {
        records = [{ ...base(), decision: 'APPROVED', settlementStatus: status }];
        delete records[0].history;
        const result = await request(student, `/${id(10)}`);
        assert.equal(result.body.data.settlementStatus, status);
        assert.equal(result.body.data.history, undefined);
        assert.equal((await withdraw()).status, 409);
      }
    },
  );
  await t.test('atomic withdrawal preserves history across reads and blocks repeats', async () => {
    records = [base()];
    assert.equal((await withdraw()).status, 200);
    assert.equal(lastUpdate.options.returnDocument, 'after');
    assert.equal(lastUpdate.filter.advisor, advisor._id);
    const result = await request(student, `/${id(10)}`);
    assert.equal(result.body.data.decision, 'WITHDRAWN');
    assert.equal(result.body.data.history.length, 1);
    assert.equal(result.body.data.history[0].actor, advisor._id);
    assert.equal(result.body.data.history[0].action, 'WITHDRAWN');
    assert.ok(Date.parse(result.body.data.history[0].occurredAt));
    assert.equal((await withdraw()).status, 409);
    assert.equal(records[0].history.length, 1);
  });
  await t.test('Coordinator decisions and financial metadata prevent withdrawal', async () => {
    for (const patch of [
      { decision: 'APPROVED' },
      { decision: 'REJECTED' },
      { decision: 'WITHDRAWN' },
      { coordinator: coordinator._id },
      { decidedAt: new Date() },
      { settlementOption: 'PAY_NOW' },
      { settlementOption: 'NEXT_INSTALLMENT' },
      ...[
        'AWAITING_PAYMENT_CHOICE',
        'PAID',
        'DEFERRED_TO_NEXT_INSTALLMENT',
        'FAILED',
        'CANCELLED',
        'REFUNDED',
      ].map((settlementStatus) => ({ settlementStatus })),
    ]) {
      records = [{ ...base(), ...patch }];
      assert.equal((await withdraw()).status, 409);
      assert.equal(records[0].history.length, 0);
    }
  });
  await t.test(
    'future Coordinator rejection records actor, note and exact decision time atomically',
    async () => {
      records = [base()];
      await decideExtraHoursRequest(coordinator, id(10), {
        decision: 'REJECTED',
        responseNote: 'Not eligible',
      });
      const event = records[0].history[0];
      assert.equal(event.actor, coordinator._id);
      assert.equal(event.decision, 'REJECTED');
      assert.equal(event.responseNote, 'Not eligible');
      assert.equal(event.occurredAt.getTime(), records[0].decidedAt.getTime());
      assert.equal((await withdraw()).status, 409);
    },
  );
  await t.test(
    'future Coordinator approval records history with the existing eligibility checks',
    async (st) => {
      function result(value) {
        const chain = {
          select: () => chain,
          lean: () => chain,
          populate: () => chain,
          sort: () => chain,
          session: () => chain,
          async then(resolve) {
            resolve(structuredClone(value));
          },
        };
        return chain;
      }
      st.mock.method(GraduationPlan, 'findOne', () => result(null));
      const course = {
        _id: id(20),
        code: 'CSEN 704',
        name: 'Advanced Computer Lab',
        creditHours: 3,
        type: 'CORE',
        majors: ['CS'],
        offeringSeasons: ['WINTER'],
        recommendedSemester: 7,
        prerequisites: [],
      };
      const academicStudent = {
        ...student,
        studentProfile: {
          ...student.studentProfile,
          studentId: '64-12345',
          major: 'CS',
          currentSemester: 7,
          gpa: 2,
          academicStanding: 'GOOD_STANDING',
          workflowStatus: 'DRAFT', // a saved draft (creating one sets Draft); REQ-90–92
        },
      };
      st.mock.method(User, 'findOne', (filter) =>
        Object.keys(filter).length === 2 ? { session: async () => null } : result(academicStudent),
      );
      st.mock.method(AcademicTerm, 'findOne', () =>
        result({ _id: id(21), season: 'WINTER', isCurrent: true }),
      );
      st.mock.method(StudentSchedule, 'findOne', () => result({ items: [], processedAt: null }));
      st.mock.method(Course, 'find', () => result([course]));
      st.mock.method(CourseResult, 'find', () => result([]));
      st.mock.method(CourseOffering, 'find', () =>
        result([{ course, eligibleGroups: [{ major: 'CS', semester: 7 }] }]),
      );
      records = [
        {
          ...base(),
          requestedHours: 3,
          totalCost: 2400,
          isGraduatingWithinOneYear: false,
          courses: [
            {
              course: course._id,
              code: course.code,
              name: course.name,
              creditHours: 3,
              requestedHours: 3,
              isRepeated: false,
              pricePerHour: 800,
              subtotal: 2400,
            },
          ],
        },
      ];
      await decideExtraHoursRequest(coordinator, id(10), {
        decision: 'APPROVED',
        responseNote: 'Eligible',
      });
      assert.equal(records[0].history[0].decision, 'APPROVED');
      assert.equal(records[0].history[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(records[0].history[0].actor, coordinator._id);
      assert.equal(records[0].history[0].occurredAt.getTime(), records[0].decidedAt.getTime());
      assert.deepEqual(Object.keys(lastUpdate.update).sort(), ['$inc', '$push', '$set']);
      assert.equal((await withdraw()).status, 409);
    },
  );

  await t.test('concurrent withdrawals and a Coordinator decision have one winner', async () => {
    records = [base()];
    const results = await Promise.all([withdraw(), withdraw()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(records[0].history.length, 1);
    records = [base()];
    const raced = await Promise.allSettled([
      withdraw(),
      decideExtraHoursRequest(coordinator, id(10), {
        decision: 'REJECTED',
        responseNote: 'Review decision',
      }),
    ]);
    assert.equal(records[0].history.length, 1);
    assert.ok(['WITHDRAWN', 'REJECTED'].includes(records[0].decision));
    assert.equal(
      raced.filter((r) => r.status === 'fulfilled' && (!r.value?.status || r.value.status === 200))
        .length,
      1,
    );
  });
  await t.test('Mongoose casts and validates durable event schema without a database', async () => {
    const doc = new ExtraHoursRequest({ history: records[0].history });
    await doc.validate(['history']);
    const reloaded = new ExtraHoursRequest(doc.toObject());
    assert.equal(reloaded.history.length, 1);
    reloaded.history[0].action = 'INVENTED';
    await assert.rejects(reloaded.validate(['history']), /INVENTED/);
  });
});
