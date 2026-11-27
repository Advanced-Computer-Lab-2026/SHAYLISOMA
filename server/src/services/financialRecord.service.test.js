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
const { listMyFinancialHistory, listFinancialRecords, getFinancialRecord } =
  await import('./financialRecord.service.js');
const { staffFinancialRecordsQuery } = await import('../validators/financialRecord.validators.js');
const { FINANCIAL_RECORD_STATUSES, FINANCIAL_SETTLEMENT_OPTIONS } =
  await import('../../../client/src/features/financialRecords/staffQuery.js');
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
    if (value.startsWith('$$')) return path(variables, value.slice(2));
    return value.startsWith('$') ? path(row, value.slice(1)) : value;
  }
  if (Array.isArray(value)) return value.map((item) => expression(item, row, variables));
  if (!value || typeof value !== 'object' || value instanceof Date) return value;
  if ('$literal' in value) return value.$literal;
  if ('$map' in value)
    return expression(value.$map.input, row, variables).map((item) =>
      expression(value.$map.in, row, { ...variables, [value.$map.as]: item }),
    );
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
  if ('$toString' in value) {
    const result = expression(value.$toString, row, variables);
    return result === null || result === undefined ? null : String(result);
  }
  if ('$regexMatch' in value) {
    const rule = value.$regexMatch;
    return new RegExp(rule.regex, rule.options).test(expression(rule.input, row, variables));
  }
  if ('$eq' in value)
    return (
      String(expression(value.$eq[0], row, variables)) ===
      String(expression(value.$eq[1], row, variables))
    );
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, expression(item, row, variables)]),
  );
}
function matches(row, filter, variables = {}) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === '$or') return expected.some((branch) => matches(row, branch, variables));
    if (key === '$expr') return expression(expected, row, variables);
    const actual = path(row, key);
    if (expected instanceof RegExp) return expected.test(String(actual ?? ''));
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
      const checks = [];
      if ('$in' in expected)
        checks.push(expected.$in.some((value) => String(value) === String(actual)));
      if ('$regex' in expected)
        checks.push(new RegExp(expected.$regex, expected.$options).test(String(actual ?? '')));
      if ('$type' in expected) checks.push(expected.$type === 'date' && actual instanceof Date);
      if ('$gte' in expected) checks.push(actual >= expected.$gte);
      if ('$lt' in expected) checks.push(actual < expected.$lt);
      if (checks.length) return checks.every(Boolean);
    }
    return String(actual) === String(expected);
  });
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
      if (stage.$match) rows = rows.filter((row) => matches(row, stage.$match, variables));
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
          if (stage.$lookup.as === 'reversalDetails') {
            // These legacy fixtures predate reversal requests. Live MongoDB coverage exercises the join.
            assert.equal(stage.$lookup.from, 'extrahoursrequests');
            return { ...row, reversalDetails: [] };
          }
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
  t.mock.method(User, 'find', (filter) => ({
    select() {
      return this;
    },
    async lean() {
      return clone(
        state.users.filter((user) => matches(user, filter)).map((user) => ({ _id: user._id })),
      );
    },
  }));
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
      for (const query of ['method=STRIPE', 'sort=-amount', 'student=' + id(1)])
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
  for (const [search, expected] of [
    ['64-12001', 8],
    ['12002', 2],
    [id(60), 6],
    ['03C', 6],
    ['PI_test_5', 1],
    ['PAY-test-4', 1],
    ['PAY-TEST-5', 1],
    ['DEF-test-200', 1],
  ])
    await run('REQ-99 identifier search ' + search, async () => {
      const result = await listFinancialRecords(coordinator(), { search });
      assert.equal(result.meta.total, expected);
      const same = await listFinancialRecords(admin(), { search });
      assert.deepEqual(same, result);
      const query = '?search=' + encodeURIComponent(search);
      const response = await http(query, coordinator());
      assert.equal(response.status, 200);
      assert.equal((await response.json()).meta.total, expected);
    });
  await run('REQ-99 literal metacharacters cannot become a regex or query injection', async () => {
    for (const search of ['.*', '[x]', '^$', '{"$ne":null}', String.fromCharCode(92)])
      assert.equal((await listFinancialRecords(coordinator(), { search })).meta.total, 0);
    const search = '[x].*+?(){}|' + String.fromCharCode(92);
    state.payments[0].reference = 'PAY-LITERAL-' + search;
    const result = await listFinancialRecords(coordinator(), { search });
    assert.equal(result.meta.total, 1);
    assert.equal(result.data[0]._id, id(100));
  });
  await run(
    'REQ-99 restricts search to specified identifiers, not names/emails/hidden fields',
    async () => {
      state.users[0].email = 'test-only-hidden@student.guc.edu.eg';
      for (const search of ['Test User 1', state.users[0].email, 'DO-NOT-EXPOSE-CHECKOUT'])
        assert.equal((await listFinancialRecords(coordinator(), { search })).meta.total, 0);
    },
  );
  await run(
    'REQ-99 blank/no-match searches preserve list and empty-result contracts without writes',
    async () => {
      const before = clone(state);
      assert.deepEqual(
        await listFinancialRecords(coordinator(), { search: '   ' }),
        await listFinancialRecords(coordinator()),
      );
      assert.deepEqual(await listFinancialRecords(coordinator(), { search: 'no-such-reference' }), {
        data: [],
        meta: { page: 1, limit: 20, total: 0 },
      });
      assert.deepEqual(state, before);
    },
  );
  for (const [criteria, expected] of [
    [{ settlementOption: 'PAY_NOW' }, 7],
    [{ settlementOption: 'NEXT_INSTALLMENT' }, 3],
    [{ status: 'PAID' }, 3],
    [{ status: 'OUTSTANDING' }, 2],
    [{ status: 'CANCELLED' }, 2],
    [{ status: 'PENDING' }, 1],
    [{ status: 'PAID_ACTIVATION_PENDING' }, 1],
    [{ status: 'FAILED' }, 1],
  ])
    await run('REQ-100 stored field filter ' + JSON.stringify(criteria), async () => {
      const result = await listFinancialRecords(coordinator(), criteria);
      assert.equal(result.meta.total, expected);
      for (const row of result.data)
        for (const [key, value] of Object.entries(criteria)) assert.equal(row[key], value);
    });
  await run(
    'REQ-99/100 search and every filter combine before counts and global pagination',
    async () => {
      const criteria = {
        search: '64-12001',
        settlementOption: 'PAY_NOW',
        status: 'PAID',
        fromDate: '2026-11-08',
        toDate: '2026-11-08',
      };
      const all = await listFinancialRecords(coordinator(), criteria);
      assert.equal(all.meta.total, 2);
      const one = await listFinancialRecords(coordinator(), { ...criteria, page: 1, limit: 1 });
      const two = await listFinancialRecords(coordinator(), { ...criteria, page: 2, limit: 1 });
      assert.equal(one.meta.total, 2);
      assert.equal(two.meta.total, 2);
      assert.deepEqual([...one.data, ...two.data], all.data);
      assert.equal(
        (
          await listFinancialRecords(coordinator(), {
            status: 'OUTSTANDING',
            settlementOption: 'PAY_NOW',
          })
        ).meta.total,
        0,
      );
      const pipeline = calls[0];
      const union = pipeline.findIndex((stage) => stage.$unionWith);
      const criteriaIndex = pipeline.findIndex((stage, index) => index > union && stage.$match);
      assert.ok(
        criteriaIndex > union && criteriaIndex < pipeline.findIndex((stage) => stage.$sort),
      );
      assert.ok(criteriaIndex < pipeline.findIndex((stage) => stage.$facet));
    },
  );
  await run(
    'REQ-100 Cairo dates include the complete selected day and exclude undated rows',
    async () => {
      const start = Date.parse('2026-11-07T22:00:00.000Z');
      const end = Date.parse('2026-11-08T22:00:00.000Z');
      const times = [start - 1, start, end - 1, end];
      const payment = clone(state.payments[0]);
      const charge = clone(state.charges[0]);
      state.payments = times.map((time, index) => ({
        ...payment,
        _id: id(300 + index),
        createdAt: new Date(time),
      }));
      state.charges = times.map((time, index) => ({
        ...charge,
        _id: id(400 + index),
        confirmedAt: new Date(time),
      }));
      state.payments.push({ ...payment, _id: id(399), createdAt: null });
      state.charges.push({ ...charge, _id: id(499), confirmedAt: null });
      const result = await listFinancialRecords(coordinator(), {
        fromDate: '2026-11-08',
        toDate: '2026-11-08',
      });
      assert.equal(result.meta.total, 4);
      assert.ok(result.data.every((row) => row.relevantAt >= start && row.relevantAt < end));
      assert.equal(
        (await listFinancialRecords(coordinator(), { fromDate: '2026-11-08' })).meta.total,
        6,
      );
      assert.equal(
        (await listFinancialRecords(coordinator(), { toDate: '2026-11-08' })).meta.total,
        6,
      );
    },
  );
  await run(
    'REQ-100 Cairo daylight-saving days use calendar boundaries, not a fixed 24 hours',
    async () => {
      for (const [date, hours] of [
        ['2026-04-24', 23],
        ['2026-10-29', 25],
      ]) {
        await listFinancialRecords(coordinator(), { fromDate: date, toDate: date });
        const pipeline = calls.at(-1);
        const range = pipeline.find((stage) => stage.$match?.relevantAt).$match.relevantAt;
        assert.equal((range.$lt - range.$gte) / 3600000, hours);
      }
    },
  );
  await run('REQ-100 filters the original relevant date, not mutable update dates', async () => {
    const result = await listFinancialRecords(coordinator(), {
      fromDate: '2026-11-08',
      toDate: '2026-11-08',
    });
    assert.equal(result.meta.total, 10);
    assert.equal(
      (await listFinancialRecords(coordinator(), { fromDate: '2026-11-12', toDate: '2026-11-12' }))
        .meta.total,
      0,
    );
  });
  await run('REQ-99/100 trimming/clearing restores the unfiltered staff list', async () => {
    const response = await http(
      '?search=%20%20&status=&settlementOption=&fromDate=&toDate=',
      coordinator(),
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).meta.total, 10);
    const trimmed = await http('?status=%20PAID%20&search=%20PAY-TEST-4%20', coordinator());
    assert.equal(trimmed.status, 200);
    assert.equal((await trimmed.json()).meta.total, 1);
  });
  await run(
    'REQ-99/100 rejects invalid dates, ranges, enums and typed query injection',
    async () => {
      const invalid = [
        'fromDate=2026-02-30',
        'toDate=2026-02-29',
        'fromDate=08-11-2026',
        'fromDate=2026-11-08T00:00:00Z',
        'fromDate=2026-11-09&toDate=2026-11-08',
        'status=UNKNOWN',
        'status=DEFERRED_TO_NEXT_INSTALLMENT',
        'status=UNKNOWN',
        'settlementOption=UNSELECTED',
        'settlementOption=WALLET',
        'search=' + 'a'.repeat(101),
        'search[$ne]=x',
        'status[$ne]=x',
        'student=' + id(1),
        'method=STRIPE',
        'sort=-amount',
      ];
      for (const query of invalid)
        assert.equal((await http('?' + query, coordinator())).status, 400, query);
      assert.equal(staffFinancialRecordsQuery.safeParse({ fromDate: '2028-02-29' }).success, true);
      assert.equal(staffFinancialRecordsQuery.safeParse({ search: {} }).success, false);
    },
  );
  await run(
    'REQ-99/100 new staff query parameters cannot broaden student history or role access',
    async () => {
      const query = '?search=64-12002&status=PAID&settlementOption=PAY_NOW';
      assert.equal((await http('/mine' + query)).status, 400);
      for (const actor of [owner(), state.users[4], state.users[5]])
        assert.equal((await http(query, actor)).status, 403);
      assert.equal((await http(query, null)).status, 401);
      assert.equal((await http(query, state.users[6])).status, 401);
      const result = await listMyFinancialHistory(owner(), { search: '64-12002', status: 'PAID' });
      assert.equal(result.meta.total, 8);
      assert.ok(result.data.every((row) => row.student._id === id(1)));
    },
  );
  await run('REQ-100 client options match actual stored server enums', async () => {
    for (const status of FINANCIAL_RECORD_STATUSES)
      assert.equal(staffFinancialRecordsQuery.safeParse({ status }).success, true);
    for (const settlementOption of FINANCIAL_SETTLEMENT_OPTIONS)
      assert.equal(staffFinancialRecordsQuery.safeParse({ settlementOption }).success, true);
  });

  for (const actorName of ['coordinator', 'admin'])
    await run(
      'REQ-101 ' + actorName + ' opens each payment status and deferred records without writes',
      async () => {
        const actor = actorName === 'coordinator' ? coordinator() : admin();
        const before = clone(state);
        for (const row of state.payments) {
          const response = await http('/payments/' + row._id, actor);
          assert.equal(response.status, 200);
          assert.match(response.headers.get('cache-control'), /no-store/);
          const { data } = await response.json();
          assert.equal(data._id, row._id);
          assert.equal(data.status, row.status);
          assert.equal(data.amount, row.amount);
          assert.equal(data.request, row.request);
          assert.deepEqual(
            data.events.map((e) => e.type),
            row.events.map((e) => e.type),
          );
          assert.equal(data.kind, 'PAYMENT');
          for (const secret of [
            'checkoutUrl',
            'returnUrl',
            'originalWorkflow',
            'passwordHash',
            'resetOtpHash',
            'providerEventId',
          ])
            assert.ok(!JSON.stringify(data).includes(secret));
        }
        for (const row of state.charges) {
          const { data } = await (await http('/deferred-charges/' + row._id, actor)).json();
          assert.equal(data.kind, 'DEFERRED_CHARGE');
          assert.equal(data.status, row.status);
          assert.equal(data.installmentReference, row.installmentReference);
          assert.equal(data.amount, row.amount);
        }
        assert.deepEqual(state, before);
      },
    );
  await run(
    'REQ-101 exact source disambiguates identical IDs and never falls back to the other collection',
    async () => {
      state.charges[0]._id = state.payments[0]._id;
      assert.equal((await getFinancialRecord(admin(), 'payments', id(100))).kind, 'PAYMENT');
      assert.equal(
        (await getFinancialRecord(admin(), 'deferred-charges', id(100))).kind,
        'DEFERRED_CHARGE',
      );
      assert.equal((await http('/payments/' + id(200), coordinator())).status, 404);
      assert.equal((await http('/deferred-charges/' + id(105), coordinator())).status, 404);
      assert.equal((await http('/payments/' + id(999), coordinator())).status, 404);
    },
  );
  await run(
    'REQ-101 authorization protects deep links regardless of record ownership',
    async () => {
      for (const actor of [owner(), state.users[4], state.users[5]]) {
        for (const resource of ['payments', 'deferred-charges'])
          assert.equal((await http('/' + resource + '/' + id(100), actor)).status, 403);
        await assert.rejects(getFinancialRecord(actor, 'payments', id(100)), { status: 403 });
      }
      assert.equal((await http('/payments/' + id(100), null)).status, 401);
      assert.equal((await http('/payments/' + id(100), state.users[6])).status, 401);
    },
  );
  await run('REQ-101 strict parameter/query validation rejects forged values', async () => {
    for (const suffix of [
      '/payments/bad',
      '/unknown/' + id(100),
      '/payments/' + id(100) + '?amount=1',
      '/payments/' + id(100) + '?student=' + id(2),
      '/payments/' + id(100) + '?status=PAID',
      '/payments/' + id(100) + '?search=x',
    ])
      assert.equal((await http(suffix, admin())).status, 400, suffix);
    await assert.rejects(getFinancialRecord(null, 'payments', id(100)), { status: 401 });
    await assert.rejects(getFinancialRecord(admin(), 'unknown', id(100)), { status: 400 });
  });
  await run(
    'REQ-101 safe event projection strips provider internals and handles missing identity/events',
    async () => {
      state.payments[0].events[0].providerEventId = 'PRIVATE-PROVIDER';
      state.users = state.users.filter((user) => user._id !== id(1));
      const first = await getFinancialRecord(admin(), 'payments', id(100));
      assert.equal(first.student.fullName, null);
      assert.equal(first.student._id, id(1));
      assert.deepEqual(Object.keys(first.events[0]).sort(), ['at', 'type']);
      state.payments[0].events = null;
      assert.deepEqual((await getFinancialRecord(admin(), 'payments', id(100))).events, []);
    },
  );
  await run(
    'REQ-101 details agree with filtered results without widening list projections',
    async () => {
      const list = await listFinancialRecords(coordinator(), {
        search: 'PAY-TEST-4',
        status: 'PAID',
      });
      const detail = await getFinancialRecord(coordinator(), 'payments', list.data[0]._id);
      for (const [key, value] of Object.entries(list.data[0])) assert.deepEqual(detail[key], value);
      assert.ok(!('events' in list.data[0]));
      assert.ok(!('activatedHours' in list.data[0]));
      const again = await getFinancialRecord(coordinator(), 'payments', detail._id);
      assert.deepEqual(again, detail);
      assert.equal((await listMyFinancialHistory(owner())).meta.total, 8);
    },
  );
});
