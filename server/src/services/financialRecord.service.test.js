import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/req97-98-unused';
process.env.JWT_SECRET = 'req97-98-isolated-history-tests-secret-32-characters';
process.env.SMTP_HOST = '';
const { Payment } = await import('../models/Payment.js');
const { DeferredCharge } = await import('../models/DeferredCharge.js');
const { User, StudentSchedule, WalletTransaction, UniversityInstallment } =
  await import('../models/index.js');
const { listMyFinancialHistory, listFinancialRecords } =
  await import('./financialRecord.service.js');
const { createApp } = await import('../app.js');
const { signToken } = await import('../utils/token.js');
const id = (n) => n.toString(16).padStart(24, '0');
const clone = (value) => structuredClone(value);
function path(value, key) {
  if (!key) return value;
  const [head, ...tail] = key.split('.');
  if (Array.isArray(value)) return value.map((item) => path(item, key));
  return path(value?.[head], tail.join('.'));
}
function assign(object, key, value) {
  const parts = key.split('.');
  const last = parts.pop();
  for (const part of parts) object = object[part] ??= {};
  object[last] = value;
}
function expression(value, row, variables = {}) {
  if (typeof value === 'string') {
    if (value.startsWith('$$')) return variables[value.slice(2)];
    return value.startsWith('$') ? path(row, value.slice(1)) : value;
  }
  if (Array.isArray(value)) return value.map((item) => expression(item, row, variables));
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  if ('$literal' in value) return value.$literal;
  if ('$ifNull' in value)
    return (
      value.$ifNull
        .map((item) => expression(item, row, variables))
        .find((item) => item !== null && item !== undefined) ?? null
    );
  if ('$cond' in value)
    return expression(
      value.$cond[expression(value.$cond[0], row, variables) ? 1 : 2],
      row,
      variables,
    );
  if ('$arrayElemAt' in value)
    return expression(value.$arrayElemAt[0], row, variables)?.[value.$arrayElemAt[1]];
  if ('$eq' in value)
    return (
      String(expression(value.$eq[0], row, variables)) ===
      String(expression(value.$eq[1], row, variables))
    );
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, expression(item, row, variables)]),
  );
}
function fixtures() {
  const user = (n, role = 'STUDENT', type = 'ADVISING', isActive = true) => ({
    _id: id(n),
    role,
    isActive,
    fullName: 'Test User ' + n,
    passwordHash: 'DO-NOT-EXPOSE-PASSWORD',
    resetOtpHash: 'DO-NOT-EXPOSE-OTP',
    studentProfile: { studentId: '64-' + (12000 + n), studentType: type, walletBalance: 99999 },
  });
  const base = Date.parse('2026-11-08T08:00:00Z');
  const date = (hours) => new Date(base + hours * 3600000);
  const statuses = ['PENDING', 'FAILED', 'CANCELLED', 'PAID_ACTIVATION_PENDING', 'PAID', 'PAID'];
  const payments = statuses.map((status, index) => ({
    _id: id(100 + index),
    student: id(1),
    request: id(60),
    amount: 800 + index * 100,
    currency: 'EGP',
    settlementOption: 'PAY_NOW',
    status,
    method: index === 4 ? 'WALLET' : 'STRIPE',
    reference: 'PAY-TEST-' + index,
    stripePaymentIntentId: index >= 3 && index !== 4 ? 'pi_TEST_' + index : null,
    createdAt: date(index),
    paidAt: index >= 3 ? date(index + 4) : null,
    updatedAt: date(100),
    events: [{ type: 'STARTED', at: date(index) }],
    checkoutUrl: 'DO-NOT-EXPOSE-CHECKOUT',
    returnUrl: 'DO-NOT-EXPOSE-RETURN',
    originalWorkflow: 'DRAFT',
    activatedHours: 3,
    addedCourses: [id(90)],
    active: status === 'PAID',
  }));
  payments.push({
    ...payments[4],
    _id: id(106),
    student: id(2),
    request: id(61),
    reference: 'PAY-OTHER',
    paidAt: date(12),
  });
  const charge = (n, student, status, hours) => ({
    _id: id(n),
    student: id(student),
    request: id(62),
    amount: 2400,
    currency: 'EGP',
    settlementOption: 'NEXT_INSTALLMENT',
    status,
    reference: 'DEF-TEST-' + n,
    confirmedAt: date(hours),
    createdAt: date(0),
    activatedHours: 3,
    installmentReference: 'TEST-INSTALLMENT-PRIVATE-NOT-LISTED',
    events: [{ type: 'CONFIRMED', at: date(hours) }],
  });
  return {
    users: [
      user(1),
      user(2, 'STUDENT', 'ADVISING', false),
      user(10, 'COORDINATOR'),
      user(11, 'ADMIN'),
      user(12, 'ADVISOR'),
      user(13, 'STUDENT', 'NORMAL'),
      user(14, 'COORDINATOR', 'ADVISING', false),
    ],
    payments,
    charges: [
      charge(200, 1, 'OUTSTANDING', 8),
      charge(201, 1, 'CANCELLED', 10),
      charge(202, 2, 'OUTSTANDING', 11),
    ],
  };
}
test('REQ-97/98 read-only combined financial history and role contracts', async (t) => {
  let state = fixtures();
  const calls = [];
  // Interpret the emitted aggregation subset over memory fixtures, never run MongoDB.
  // Explicit pipeline assertions below separately verify owner filters and public projections.
  function execute(rows, pipeline, variables = {}) {
    for (const stage of pipeline) {
      if (stage.$match)
        rows = rows.filter((row) =>
          stage.$match.$expr
            ? expression(stage.$match.$expr, row, variables)
            : Object.entries(stage.$match).every(
                ([key, value]) => String(path(row, key)) === String(value),
              ),
        );
      else if (stage.$project)
        rows = rows.map((row) => {
          if (Object.values(stage.$project).every((value) => value === 0)) {
            const result = clone(row);
            for (const key of Object.keys(stage.$project)) delete result[key];
            return result;
          }
          const result = {};
          for (const [key, value] of Object.entries(stage.$project)) {
            const item = value === 1 ? path(row, key) : expression(value, row, variables);
            if (item !== undefined) assign(result, key, clone(item));
          }
          return result;
        });
      else if (stage.$unionWith) {
        assert.equal(stage.$unionWith.coll, DeferredCharge.collection.name);
        rows = [...rows, ...execute(clone(state.charges), stage.$unionWith.pipeline)];
      } else if (stage.$sort)
        rows.sort((a, b) => {
          for (const [key, direction] of Object.entries(stage.$sort)) {
            if (a[key] < b[key]) return -direction;
            if (a[key] > b[key]) return direction;
          }
          return 0;
        });
      else if (stage.$facet)
        rows = [
          Object.fromEntries(
            Object.entries(stage.$facet).map(([key, stages]) => [
              key,
              execute(clone(rows), stages, variables),
            ]),
          ),
        ];
      else if (stage.$skip !== undefined) rows = rows.slice(stage.$skip);
      else if (stage.$limit !== undefined) rows = rows.slice(0, stage.$limit);
      else if (stage.$count) rows = rows.length ? [{ [stage.$count]: rows.length }] : [];
      else if (stage.$lookup)
        rows = rows.map((row) => {
          assert.equal(stage.$lookup.from, User.collection.name);
          const vars = Object.fromEntries(
            Object.entries(stage.$lookup.let).map(([key, value]) => [key, expression(value, row)]),
          );
          return {
            ...row,
            [stage.$lookup.as]: execute(clone(state.users), stage.$lookup.pipeline, vars),
          };
        });
      else if (stage.$set)
        rows = rows.map((row) => ({ ...row, ...expression(stage.$set, row, variables) }));
      else throw new Error('Unmocked aggregation operator');
    }
    return rows;
  }
  t.mock.method(Payment, 'aggregate', async (pipeline) => {
    calls.push(pipeline);
    return execute(clone(state.payments), pipeline);
  });
  t.mock.method(User, 'findById', async (value) =>
    clone(state.users.find((user) => user._id === value) ?? null),
  );
  for (const Model of [
    Payment,
    DeferredCharge,
    User,
    StudentSchedule,
    WalletTransaction,
    UniversityInstallment,
  ])
    for (const method of [
      'create',
      'insertMany',
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'deleteOne',
      'deleteMany',
      'bulkWrite',
    ])
      t.mock.method(Model, method, () => {
        throw new Error('Forbidden financial-list write: ' + method);
      });
  const owner = () => state.users[0];
  const coordinator = () => state.users.find((user) => user._id === id(10));
  const admin = () => state.users.find((user) => user._id === id(11));
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  async function http(path = '/mine', actor = owner()) {
    return fetch(
      'http://127.0.0.1:' + server.address().port + '/api/extra-hours-financial-records' + path,
      { headers: actor ? { Authorization: 'Bearer ' + signToken(actor) } : {} },
    );
  }
  async function run(name, work) {
    await t.test(name, async () => {
      state = fixtures();
      calls.length = 0;
      await work();
    });
  }
  await run(
    'REQ-97 all own attempts and deferred records are merged, preserving retries and every stored status',
    async () => {
      const before = clone(state);
      const result = await listMyFinancialHistory(owner());
      assert.equal(result.meta.total, 8);
      assert.equal(result.data.length, 8);
      assert.ok(result.data.every((row) => row.student._id === id(1)));
      for (const status of [
        'PENDING',
        'FAILED',
        'CANCELLED',
        'PAID_ACTIVATION_PENDING',
        'PAID',
        'OUTSTANDING',
      ])
        assert.ok(result.data.some((row) => row.status === status));
      assert.equal(result.data.filter((row) => row.kind === 'PAYMENT').length, 6);
      assert.equal(result.data.filter((row) => row.request === id(60)).length, 6);
      assert.deepEqual(
        new Set(result.data.map((row) => row.settlementOption)),
        new Set(['PAY_NOW', 'NEXT_INSTALLMENT']),
      );
      assert.deepEqual(state, before);
    },
  );
  await run(
    'REQ-97 owner is matched in both collections using a real aggregation ObjectId',
    async () => {
      await listMyFinancialHistory(owner(), { student: id(2) });
      const pipeline = calls[0];
      const union = pipeline.find((stage) => stage.$unionWith).$unionWith;
      assert.equal(String(pipeline[0].$match.student), id(1));
      assert.equal(String(union.pipeline[0].$match.student), id(1));
      assert.equal(pipeline[0].$match.student.constructor.name, 'ObjectId');
    },
  );
  await run(
    'REQ-97 switching authenticated students scopes both collections to the new owner',
    async () => {
      state.users[1].isActive = true;
      const response = await http('/mine', state.users[1]);
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.meta.total, 2);
      assert.ok(result.data.every((row) => row.student._id === id(2)));
      assert.equal((await listMyFinancialHistory(owner())).meta.total, 8);
    },
  );
  await run('REQ-97 history works with deferred-only or payment-only records', async () => {
    state.payments = [];
    const deferred = await listMyFinancialHistory(owner());
    assert.equal(deferred.meta.total, 2);
    assert.ok(deferred.data.every((row) => row.kind === 'DEFERRED_CHARGE'));
    state.payments = fixtures().payments;
    state.charges = [];
    const paid = await listMyFinancialHistory(owner());
    assert.equal(paid.meta.total, 6);
    assert.ok(paid.data.every((row) => row.kind === 'PAYMENT'));
  });
  await run(
    'REQ-98 Coordinator and Administrator receive all records, including inactive students',
    async () => {
      const a = await listFinancialRecords(coordinator());
      const b = await listFinancialRecords(admin());
      assert.equal(a.meta.total, 10);
      assert.deepEqual(a, b);
      assert.ok(a.data.some((row) => row.student._id === id(2)));
      assert.equal(a.data.find((row) => row.student._id === id(2)).student.fullName, 'Test User 2');
    },
  );
  await run(
    'REQ-98 every row has student, request, stored money, option, reference, relevant date and current status',
    async () => {
      const result = await listFinancialRecords(coordinator());
      for (const row of result.data) {
        for (const field of [
          '_id',
          'kind',
          'student',
          'request',
          'amount',
          'currency',
          'settlementOption',
          'reference',
          'relevantAt',
          'status',
        ])
          assert.ok(Object.hasOwn(row, field), field);
        assert.equal(row.currency, 'EGP');
        assert.equal(typeof row.amount, 'number');
        assert.ok(row.student.studentId);
        assert.ok(row.student.fullName);
      }
      const paid = result.data.find((row) => row._id === id(105));
      assert.equal(paid.reference, 'pi_TEST_5');
      assert.equal(paid.recordReference, 'PAY-TEST-5');
      assert.equal(result.data.find((row) => row._id === id(101)).reference, 'PAY-TEST-1');
      assert.equal(result.data.find((row) => row._id === id(200)).reference, 'DEF-TEST-200');
      assert.equal(result.data.find((row) => row._id === id(200)).status, 'OUTSTANDING');
    },
  );
  await run(
    'REQ-97/98 dates use payment date or attempt creation and deferred confirmation, never updatedAt',
    async () => {
      const result = await listMyFinancialHistory(owner());
      const failed = result.data.find((row) => row._id === id(101));
      assert.deepEqual(failed.relevantAt, state.payments[1].createdAt);
      assert.equal(failed.dateKind, 'ATTEMPT_DATE');
      const paid = result.data.find((row) => row._id === id(105));
      assert.deepEqual(paid.relevantAt, state.payments[5].paidAt);
      assert.equal(paid.dateKind, 'PAYMENT_DATE');
      const deferred = result.data.find((row) => row._id === id(200));
      assert.deepEqual(deferred.relevantAt, state.charges[0].confirmedAt);
      assert.equal(deferred.dateKind, 'CONFIRMATION_DATE');
      assert.equal(result.data[0]._id, id(201));
    },
  );
  await run(
    'REQ-97/98 global pagination sorts after union and counts both types before slicing',
    async () => {
      const all = await listMyFinancialHistory(owner(), { page: 1, limit: 100 });
      const rows = [];
      for (let page = 1; page <= 4; page++) {
        const result = await listMyFinancialHistory(owner(), { page, limit: 2 });
        assert.equal(result.meta.total, 8);
        rows.push(...result.data);
      }
      assert.deepEqual(rows, all.data);
      const pipeline = calls[0];
      assert.ok(
        pipeline.findIndex((stage) => stage.$unionWith) <
          pipeline.findIndex((stage) => stage.$sort),
      );
      assert.ok(
        pipeline.findIndex((stage) => stage.$sort) < pipeline.findIndex((stage) => stage.$facet),
      );
    },
  );
  await run(
    'REQ-97/98 stable ties retain Mongo IDs and distinguish equal IDs across collections',
    async () => {
      for (const row of state.payments) {
        row.paidAt = null;
        row.createdAt = new Date(0);
      }
      for (const row of state.charges) row.confirmedAt = new Date(0);
      state.charges[0]._id = state.payments[0]._id;
      const keys = [];
      for (let page = 1; page <= 8; page++) {
        const result = await listMyFinancialHistory(owner(), { page, limit: 1 });
        keys.push(result.data[0].kind + ':' + result.data[0]._id);
      }
      assert.equal(new Set(keys).size, 8);
      assert.ok(keys.includes('PAYMENT:' + id(100)));
      assert.ok(keys.includes('DEFERRED_CHARGE:' + id(100)));
    },
  );
  await run('REQ-97/98 empty and out-of-range pages preserve correct totals', async () => {
    assert.deepEqual((await listMyFinancialHistory(owner(), { page: 99, limit: 20 })).data, []);
    state.payments = [];
    state.charges = [];
    assert.deepEqual(await listMyFinancialHistory(owner()), {
      data: [],
      meta: { page: 1, limit: 20, total: 0 },
    });
  });
  await run(
    'REQ-97/98 private gateway, audit and user secret fields are never returned',
    async () => {
      const result = await listFinancialRecords(admin());
      const json = JSON.stringify(result);
      for (const secret of [
        'DO-NOT-EXPOSE',
        'passwordHash',
        'resetOtpHash',
        'walletBalance',
        'checkoutUrl',
        'returnUrl',
        'originalWorkflow',
        'activatedHours',
        'studentIdentity',
        'TEST-INSTALLMENT-PRIVATE',
      ])
        assert.equal(json.includes(secret), false, secret);
      assert.deepEqual(Object.keys(result.data[0].student).sort(), [
        '_id',
        'fullName',
        'studentId',
      ]);
      const lookup = calls[0]
        .find((stage) => stage.$facet)
        .$facet.data.find((stage) => stage.$lookup).$lookup;
      assert.deepEqual(lookup.pipeline[1].$project, {
        _id: 1,
        fullName: 1,
        'studentProfile.studentId': 1,
      });
    },
  );
  await run('REQ-98 missing student lookup cannot erase a financial audit row', async () => {
    state.users = state.users.filter((user) => user._id !== id(2));
    const result = await listFinancialRecords(admin());
    assert.equal(result.meta.total, 10);
    const row = result.data.find((row) => row.student._id === id(2));
    assert.equal(row.student.fullName, null);
    assert.equal(row.student.studentId, null);
  });
  await run('REQ-97/98 service authorization cannot be bypassed outside routes', async () => {
    for (const actor of [coordinator(), admin(), state.users[4], state.users[5]])
      await assert.rejects(listMyFinancialHistory(actor), (e) => e.status === 403);
    for (const actor of [owner(), state.users[4], state.users[5]])
      await assert.rejects(listFinancialRecords(actor), (e) => e.status === 403);
    await assert.rejects(listMyFinancialHistory(null), (e) => e.status === 401);
    await assert.rejects(listFinancialRecords(null), (e) => e.status === 401);
    assert.equal(calls.length, 0);
  });
  await run(
    'REQ-97 HTTP returns only the session owner and refuses owner/search/filter injection',
    async () => {
      let response = await http('/mine?page=1&limit=2');
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      const result = await response.json();
      assert.equal(result.meta.total, 8);
      assert.ok(result.data.every((row) => row.student._id === id(1)));
      for (const query of [
        'student=' + id(2),
        'studentId=64-12002',
        'search=PAY',
        'status=PAID',
        'settlementOption=PAY_NOW',
        'fromDate=2026-01-01',
        'sort=-amount',
      ]) {
        response = await http('/mine?' + query);
        assert.equal(response.status, 400, query);
      }
    },
  );
  await run(
    'REQ-98 HTTP grants both specified staff roles but never Advisors or students',
    async () => {
      for (const actor of [coordinator(), admin()]) {
        const response = await http('', actor);
        assert.equal(response.status, 200);
        assert.equal((await response.json()).meta.total, 10);
      }
      for (const actor of [owner(), state.users[4], state.users[5]])
        assert.equal((await http('', actor)).status, 403);
      for (const actor of [coordinator(), admin(), state.users[4], state.users[5]])
        assert.equal((await http('/mine', actor)).status, 403);
      for (const query of ['search=PAY', 'status=PAID', 'student=' + id(1)])
        assert.equal((await http('?' + query, coordinator())).status, 400);
    },
  );
  await run(
    'REQ-97/98 sessions, pagination validation and unsupported details are enforced',
    async () => {
      assert.equal((await http('/mine', null)).status, 401);
      assert.equal((await http('', null)).status, 401);
      owner().isActive = false;
      assert.equal((await http('/mine')).status, 401);
      assert.equal((await http('', state.users[6])).status, 401);
      owner().isActive = true;
      for (const query of ['page=0', 'page=1.5', 'page=abc', 'limit=0', 'limit=101', 'limit=1.5'])
        assert.equal((await http('/mine?' + query)).status, 400, query);
      assert.equal((await http('/' + id(100), coordinator())).status, 404);
    },
  );
});
