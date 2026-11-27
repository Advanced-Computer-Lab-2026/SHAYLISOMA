import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/req91-unused';
process.env.JWT_SECRET = 'req91-isolated-tests-only-secret-32-characters';
process.env.STRIPE_SECRET_KEY = 'sk_test_isolated_no_network';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_isolated';
process.env.SMTP_HOST = '';
const { createPaymentService, paymentService } = await import('./payment.service.js');
const { createStripeTestClient, verifyStripeEvent } = await import('./stripeTest.service.js');
const { Payment } = await import('../models/Payment.js');
const { DeferredCharge } = await import('../models/DeferredCharge.js');
const { UniversityInstallment } = await import('../models/UniversityInstallment.js');
const { createDeferredChargeService, deferredChargeService } =
  await import('./deferredCharge.service.js');
const { nextEligibleInstallment } = await import('./installmentReference.service.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { SlotChangeRequest } = await import('../models/SlotChangeRequest.js');
const {
  User,
  AcademicTerm,
  Course,
  CourseOffering,
  CourseResult,
  StudentSchedule,
  Slot,
  WalletTransaction,
} = await import('../models/index.js');
const { activeExtraHours } = await import('./advisingSchedule.service.js');
const { createApp } = await import('../app.js');
const { signToken } = await import('../utils/token.js');
const { once } = await import('node:events');
const id = (n) => n.toString(16).padStart(24, '0');
const clone = (v) => structuredClone(v);
const get = (v, path) => path.split('.').reduce((v, k) => v?.[k], v);
function set(v, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  for (const k of keys) v = v[k];
  v[last] = value;
}
function matches(v, filter) {
  if (filter.$or) return filter.$or.some((branch) => matches(v, branch));
  return Object.entries(filter).every(([key, wanted]) => {
    const actual = get(v, key);
    if (wanted && typeof wanted === 'object' && !(wanted instanceof Date)) {
      if ('$in' in wanted) return wanted.$in.some((x) => String(x) === String(actual));
      if ('$gte' in wanted) return actual >= wanted.$gte;
      if ('$gt' in wanted) return new Date(actual).getTime() > new Date(wanted.$gt).getTime();
      if ('$ne' in wanted) {
        const values = key.startsWith('events.') ? v.events.map((e) => e[key.slice(7)]) : [actual];
        return !values.includes(wanted.$ne);
      }
      if ('$elemMatch' in wanted) return actual.some((x) => matches(x, wanted.$elemMatch));
    }
    if (wanted === null) return actual === null || actual === undefined;
    if (Array.isArray(actual)) return actual.includes(wanted);
    return String(actual) === String(wanted);
  });
}
function fixtures() {
  const student = {
    _id: id(1),
    role: 'STUDENT',
    isActive: true,
    fullName: 'Student',
    studentProfile: {
      studentId: '64-12345',
      studentType: 'ADVISING',
      major: 'CS',
      currentSemester: 7,
      gpa: 2,
      academicStanding: 'GOOD_STANDING',
      workflowStatus: 'DRAFT',
      walletBalance: 5000,
    },
  };
  const base = {
    _id: id(10),
    code: 'TEST 701',
    name: 'Existing',
    creditHours: 28,
    type: 'CORE',
    majors: ['CS'],
    recommendedSemester: 7,
    offeringSeasons: ['WINTER'],
    prerequisites: [],
    lectureHours: 2,
  };
  const extra = { ...base, _id: id(11), code: 'TEST 702', name: 'Extra', creditHours: 3 };
  const term = {
    _id: id(20),
    season: 'WINTER',
    academicYear: '2026/2027',
    isCurrent: true,
    advisingDeadline: new Date(Date.now() + 86400000),
  };
  const offerings = [base, extra].map((c, i) => ({
    _id: id(30 + i),
    course: c._id,
    term: term._id,
    isPublished: true,
    eligibleGroups: [{ major: 'CS', semester: 7 }],
  }));
  const slot = {
    _id: id(40),
    course: base._id,
    offering: offerings[0]._id,
    term: term._id,
    type: 'LECTURE',
    capacity: 30,
    assignedCount: 1,
    meetings: [{ day: 'SUN', startTime: '08:15', endTime: '09:45' }],
  };
  const schedule = {
    _id: id(50),
    student: student._id,
    term: term._id,
    source: 'ADVISING',
    version: 4,
    processedAt: null,
    bachelorProject: null,
    items: [{ course: base._id, slots: [slot._id] }],
  };
  const request = {
    _id: id(60),
    student: student._id,
    advisor: id(2),
    term: term._id,
    schedule: schedule._id,
    scheduleVersion: 4,
    __v: 0,
    updatedAt: new Date(),
    decision: 'APPROVED',
    settlementOption: 'PAY_NOW',
    settlementStatus: 'AWAITING_PAYMENT_CHOICE',
    isGraduatingWithinOneYear: false,
    requestedHours: 3,
    totalCost: 2400,
    courses: [
      {
        course: extra._id,
        code: extra.code,
        name: extra.name,
        creditHours: 3,
        requestedHours: 3,
        isRepeated: false,
        pricePerHour: 800,
        subtotal: 2400,
      },
    ],
  };
  return {
    users: [student],
    terms: [term],
    graduationPlans: [],
    courses: [base, extra],
    offerings,
    slots: [slot],
    schedules: [schedule],
    requests: [request],
    results: [],
    changes: [],
    payments: [],
    wallet: [],
    charges: [],
    installments: [],
  };
}

test('REQ-91/92 isolated settlement, activation and API contracts', async (t) => {
  let state = fixtures();
  let conflict = false;
  let installmentConflict = false;
  let duplicateCharge = false;
  let stripeCreateCount = 0;
  let deferralNow = new Date();
  const tables = new Map([
    [User, 'users'],
    [GraduationPlan, 'graduationPlans'],
    [AcademicTerm, 'terms'],
    [Course, 'courses'],
    [CourseOffering, 'offerings'],
    [Slot, 'slots'],
    [StudentSchedule, 'schedules'],
    [ExtraHoursRequest, 'requests'],
    [CourseResult, 'results'],
    [SlotChangeRequest, 'changes'],
    [Payment, 'payments'],
    [DeferredCharge, 'charges'],
    [UniversityInstallment, 'installments'],
    [WalletTransaction, 'wallet'],
  ]);
  const table = (model) => state[tables.get(model)];
  function populate(doc, specification) {
    for (const spec of Array.isArray(specification) ? specification : [specification]) {
      const path = typeof spec === 'string' ? spec : spec.path;
      const ref = (path, value) => {
        const name = { course: 'courses', offering: 'offerings', term: 'terms', student: 'users' }[
          path
        ];
        return clone(state[name].find((x) => x._id === String(value)) ?? null);
      };
      if (path === 'items.course')
        doc.items = doc.items.map((x) => ({ ...x, course: ref('course', x.course) }));
      else if (path === 'items.slots')
        doc.items = doc.items.map((x) => ({
          ...x,
          slots: x.slots.map((slotId) => {
            const slot = clone(state.slots.find((s) => s._id === slotId));
            if (slot) populate(slot, spec.populate);
            return slot;
          }),
        }));
      else doc[path] = ref(path, doc[path]);
    }
  }
  function query(model, filter, one = false, exists = false) {
    const pops = [];
    let ordering;
    let limit = Infinity;
    const chain = {
      select: () => chain,
      session: () => chain,
      sort: (value) => {
        ordering = value;
        return chain;
      },
      limit: (value) => {
        limit = value;
        return chain;
      },
      populate: (v) => {
        pops.push(v);
        return chain;
      },
      lean: () => chain,
      then(resolve, reject) {
        return Promise.resolve()
          .then(() => {
            let rows = clone(table(model).filter((x) => matches(x, filter)));
            if (ordering && model === UniversityInstallment)
              rows.sort((a, b) => {
                for (const [key, direction] of Object.entries(ordering)) {
                  if (a[key] < b[key]) return -direction;
                  if (a[key] > b[key]) return direction;
                }
                return 0;
              });
            rows = rows.slice(0, limit);
            if (model === Payment) rows.reverse();
            for (const row of rows) for (const pop of pops) populate(row, pop);
            return exists
              ? rows.length
                ? { _id: rows[0]._id }
                : null
              : one
                ? (rows[0] ?? null)
                : rows;
          })
          .then(resolve, reject);
      },
    };
    return chain;
  }
  function update(model, filter, input) {
    if (conflict && model === StudentSchedule) return null;
    if (installmentConflict && model === UniversityInstallment) return null;
    const row = table(model).find((x) => matches(x, filter));
    if (!row) return null;
    for (const [path, value] of Object.entries(input.$set ?? {})) set(row, path, clone(value));
    for (const [path, value] of Object.entries(input.$inc ?? {}))
      set(row, path, (get(row, path) ?? 0) + value);
    for (const [path, value] of Object.entries(input.$push ?? {})) row[path].push(clone(value));
    return clone(row);
  }
  for (const model of tables.keys()) {
    t.mock.method(model, 'find', (filter = {}) => query(model, filter));
    t.mock.method(model, 'findOne', (filter) => query(model, filter, true));
    t.mock.method(model, 'findById', (value) => query(model, { _id: value }, true));
    t.mock.method(model, 'exists', (filter) => query(model, filter, true, true));
    t.mock.method(model, 'findOneAndUpdate', async (filter, input) => update(model, filter, input));
    t.mock.method(model, 'updateOne', async (filter, input) => ({
      modifiedCount: update(model, filter, input) ? 1 : 0,
    }));
    t.mock.method(model, 'create', async (rows) =>
      rows.map((input) => {
        if (duplicateCharge && model === DeferredCharge)
          throw Object.assign(new Error('Duplicate'), { code: 11000 });
        const row = {
          _id: id(100 + state.payments.length + state.wallet.length + state.charges.length),
          ...clone(input),
        };
        if (model === Payment)
          Object.assign(row, {
            status: 'PENDING',
            active: true,
            inFlight: true,
            stripeSessionId: null,
            currency: 'EGP',
            settlementOption: 'PAY_NOW',
            paidAt: null,
            activatedAt: null,
            createdAt: new Date(),
            activatedHours: 0,
            ...row,
          });
        table(model).push(row);
        return clone(row);
      }),
    );
  }
  // Serialized memory transactions model rollback; these tests make no MongoDB connection.
  let queue = Promise.resolve();
  const transaction = (work) => {
    const run = queue.then(async () => {
      const before = clone(state);
      try {
        return await work({ mock: true });
      } catch (error) {
        state = before;
        throw error;
      }
    });
    queue = run.catch(() => {});
    return run;
  };
  let stripeState;
  let failCheckout = false;
  const stripeSessions = new Map();
  const stripe = {
    async create(p) {
      stripeCreateCount++;
      if (failCheckout) throw Object.assign(new Error('Test gateway unavailable'), { status: 503 });
      stripeState = {
        id: 'cs_test_fixture_' + p._id,
        url: 'https://checkout.stripe.com/c/pay/test',
        livemode: false,
        status: 'open',
        payment_status: 'unpaid',
        client_reference_id: String(p._id),
        amount_total: p.amount * 100,
        currency: 'egp',
      };
      stripeSessions.set(stripeState.id, stripeState);
      return clone(stripeState);
    },
    async retrieve(id) {
      return clone(stripeSessions.get(id) ?? stripeState);
    },
    async expire(id) {
      const current = stripeSessions.get(id) ?? stripeState;
      current.status = 'expired';
      return clone(current);
    },
  };
  const notifications = [];
  async function publish(event, { session }) {
    assert.ok(session);
    notifications.push(event);
  }
  const service = createPaymentService({ stripe, transaction, publish });
  const deferral = createDeferredChargeService({
    transaction,
    publish,
    clock: () => new Date(deferralNow),
  });
  function setupDeferral() {
    state.requests[0].settlementOption = 'NEXT_INSTALLMENT';
    state.installments.push({
      _id: id(80),
      student: id(1),
      reference: 'TEST-ONLY-INSTALLMENT-A',
      dueAt: new Date(deferralNow.getTime() + 86400000),
      isEligibleForDeferral: true,
      __v: 0,
    });
  }
  async function confirmDeferral(preview) {
    preview ??= await deferral.preview(viewer(), id(60));
    return deferral.confirm(viewer(), id(60), {
      installmentId: String(preview.installment._id),
      previewVersion: preview.previewVersion,
    });
  }
  const viewer = () => state.users[0];
  const pay = (method = 'WALLET') => service.start(viewer(), id(60), { method });
  const succeed = () =>
    Object.assign(stripeState, {
      payment_status: 'paid',
      status: 'complete',
      payment_intent: {
        id: 'pi_test_fixture',
        livemode: false,
        status: 'succeeded',
        amount_received: 240000,
        currency: 'egp',
        created: Math.floor(Date.now() / 1000),
      },
    });
  async function run(name, work) {
    await t.test(name, async () => {
      state = fixtures();
      notifications.length = 0;
      conflict = false;
      installmentConflict = false;
      duplicateCharge = false;
      stripeCreateCount = 0;
      deferralNow = new Date();
      stripeState = undefined;
      failCheckout = false;
      stripeSessions.clear();
      await work();
    });
  }
  await run(
    'wallet debits once, preserves existing slots, inserts missing course, and activates three hours',
    async () => {
      const previous = clone(state.schedules[0].items[0]);
      const p = await pay();
      assert.equal(p.status, 'PAID');
      assert.equal(state.users[0].studentProfile.walletBalance, 2600);
      assert.equal(state.wallet.length, 1);
      assert.equal(state.wallet[0].relatedId, p._id);
      assert.deepEqual(state.schedules[0].items[0], previous);
      assert.deepEqual(state.schedules[0].items[1], { course: id(11), slots: [] });
      assert.equal(state.schedules[0].version, 5);
      assert.equal(state.users[0].studentProfile.workflowStatus, 'DRAFT');
      assert.equal(await activeExtraHours(id(1), id(20)), 3);
      await assert.rejects(pay(), (e) => e.status === 409);
      assert.equal(state.wallet.length, 1);
      assert.equal((await service.reconcile(viewer(), p._id)).status, 'PAID');
      assert.deepEqual(
        notifications.map((item) => [item.type, item.resourceId]),
        [['PAYMENT_COMPLETED', String(p._id)]],
      );
    },
  );
  await run(
    'insufficient wallet balance records failure without deduction or activation',
    async () => {
      state.users[0].studentProfile.walletBalance = 2399;
      const p = await pay();
      assert.equal(p.status, 'FAILED');
      assert.equal(state.wallet.length, 0);
      assert.equal(state.users[0].studentProfile.walletBalance, 2399);
      assert.deepEqual(
        notifications.map((item) => item.type),
        ['PAYMENT_FAILED'],
      );
      assert.equal(state.requests[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(await activeExtraHours(id(1), id(20)), 0);
    },
  );
  await run(
    'wallet activation conflict rolls back debit, ledger, request and payment',
    async () => {
      conflict = true;
      await assert.rejects(pay(), (e) => e.status === 409);
      assert.equal(state.wallet.length, 0);
      assert.equal(state.payments.length, 0);
      assert.equal(state.users[0].studentProfile.walletBalance, 5000);
      assert.equal(state.requests[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
    },
  );
  await run('two simultaneous wallet payments have one winner', async () => {
    const results = await Promise.allSettled([pay(), pay()]);
    assert.equal(results.filter((x) => x.status === 'fulfilled').length, 1);
    assert.equal(state.wallet.length, 1);
    assert.equal(state.schedules[0].items.length, 2);
  });
  await run(
    'Stripe start grants nothing; verified success activates once without wallet writes',
    async () => {
      const p = await pay('STRIPE');
      assert.equal(p.status, 'PENDING');
      assert.equal(state.schedules[0].items.length, 1);
      assert.equal(await activeExtraHours(id(1), id(20)), 0);
      succeed();
      const paid = await service.reconcile(viewer(), p._id);
      assert.equal(paid.status, 'PAID');
      assert.equal(state.wallet.length, 0);
      assert.equal(state.users[0].studentProfile.walletBalance, 5000);
      assert.equal((await service.reconcile(viewer(), p._id)).status, 'PAID');
      assert.equal(state.schedules[0].items.length, 2);
    },
  );
  await run(
    'Stripe cancellation expires the session and restores only the payment lock',
    async () => {
      const p = await pay('STRIPE');
      assert.equal((await service.reconcile(viewer(), p._id, true)).status, 'CANCELLED');
      assert.equal(state.payments[0].active, false);
      assert.equal(state.users[0].studentProfile.workflowStatus, 'DRAFT');
      assert.equal(state.requests[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(await activeExtraHours(id(1), id(20)), 0);
    },
  );
  await run(
    'verified failure event records FAILED and expires checkout without activation',
    async () => {
      const p = await pay('STRIPE');
      await service.webhook({
        type: 'payment_intent.payment_failed',
        livemode: false,
        data: { object: { metadata: { paymentId: p._id } } },
      });
      assert.equal(state.payments[0].status, 'FAILED');
      assert.equal(state.requests[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(state.schedules[0].items.length, 1);
    },
  );
  await run('a success racing cancellation wins; it is never marked cancelled', async () => {
    const p = await pay('STRIPE');
    succeed();
    assert.equal((await service.reconcile(viewer(), p._id, true)).status, 'PAID');
  });
  await run(
    'Stripe success plus activation conflict remains durable and blocks a second charge',
    async () => {
      const p = await pay('STRIPE');
      succeed();
      conflict = true;
      await assert.rejects(service.reconcile(viewer(), p._id), (e) => e.status === 409);
      assert.equal(state.payments[0].status, 'PAID_ACTIVATION_PENDING');
      assert.equal(state.payments[0].active, true);
      assert.equal(state.requests[0].settlementStatus, 'AWAITING_PAYMENT_CHOICE');
      assert.equal(state.schedules[0].items.length, 1);
      await assert.rejects(pay('STRIPE'), (e) => e.status === 409);
      conflict = false;
      assert.equal((await service.reconcile(viewer(), p._id)).status, 'PAID');
    },
  );
  await run(
    'changed schedule after Stripe success keeps paid audit without altering the schedule',
    async () => {
      const p = await pay('STRIPE');
      succeed();
      state.schedules[0].version++;
      await assert.rejects(service.reconcile(viewer(), p._id), (e) => e.status === 409);
      assert.equal(state.payments[0].status, 'PAID_ACTIVATION_PENDING');
      assert.equal(state.schedules[0].items.length, 1);
    },
  );
  await run(
    'delayed failure event is retained once without reversing a verified success',
    async () => {
      const p = await pay('STRIPE');
      succeed();
      await service.reconcile(viewer(), p._id);
      const failure = {
        id: 'evt_failure',
        created: 1700000000,
        type: 'payment_intent.payment_failed',
        livemode: false,
        data: { object: { metadata: { paymentId: p._id } } },
      };
      await service.webhook(failure);
      await service.webhook(failure);
      assert.equal(state.payments[0].events.filter((e) => e.type === 'GATEWAY_FAILED').length, 1);
      assert.equal(state.payments[0].status, 'PAID');
    },
  );
  await run('overlapping previously paid course cannot be charged again', async () => {
    state.requests.push({ ...clone(state.requests[0]), _id: id(61), settlementStatus: 'PAID' });
    await assert.rejects(pay(), (e) => e.status === 409);
    assert.equal(state.wallet.length, 0);
  });
  for (const status of [
    'READY_FOR_STUDENT_REVIEW',
    'PENDING_APPROVAL',
    'CHANGE_REQUEST_PENDING',
    'PROCESSED',
    'READY_TO_PROCESS',
  ]) {
    await run('locked workflow ' + status + ' cannot be reset or charged', async () => {
      state.users[0].studentProfile.workflowStatus = status;
      await assert.rejects(pay(), (e) => e.status === 409);
      assert.equal(state.payments.length, 0);
      assert.equal(state.users[0].studentProfile.workflowStatus, status);
    });
  }
  for (const [name, mutate] of [
    [
      'processed schedule',
      () => {
        state.schedules[0].processedAt = new Date();
      },
    ],
    [
      'stale version',
      () => {
        state.schedules[0].version++;
      },
    ],
    [
      'expired term',
      () => {
        state.terms[0].advisingDeadline = new Date(0);
      },
    ],
    [
      'probation',
      () => {
        state.users[0].studentProfile.gpa = 3.7;
      },
    ],
    [
      'unapproved request',
      () => {
        state.requests[0].decision = 'PENDING';
      },
    ],
    [
      'wrong option',
      () => {
        state.requests[0].settlementOption = 'NEXT_INSTALLMENT';
      },
    ],
    [
      'changed prices',
      () => {
        state.requests[0].totalCost = 1;
      },
    ],
    [
      'pending slot change',
      () => {
        state.changes.push({ student: id(1), term: id(20), status: 'PENDING' });
      },
    ],
    [
      'unpublished offering',
      () => {
        state.offerings[1].isPublished = false;
      },
    ],
    [
      'new prerequisite',
      () => {
        state.courses[1].prerequisites = ['MATH 101'];
      },
    ],
  ])
    await run(name + ' is rejected before any charge', async () => {
      mutate();
      await assert.rejects(pay(), (e) => [404, 409].includes(e.status));
      assert.equal(state.wallet.length, 0);
      assert.equal(state.payments.length, 0);
    });
  await run('cumulative paid hours cannot exceed the three-hour increase', async () => {
    state.payments.push({
      _id: id(99),
      student: id(1),
      term: id(20),
      status: 'PAID',
      activatedHours: 1,
    });
    await assert.rejects(pay(), (e) => e.status === 409);
    assert.equal(state.wallet.length, 0);
  });
  await run('REQ-83 expired graduation plan blocks payment above three extra hours', async () => {
    const request = state.requests[0];
    request.isGraduatingWithinOneYear = true;
    request.requestedHours = 4;
    request.totalCost = 3200;
    Object.assign(request.courses[0], { requestedHours: 4, creditHours: 4, subtotal: 3200 });
    state.courses[1].creditHours = 4;
    state.terms[0].endDate = new Date('2000-01-01');
    state.graduationPlans.push({
      student: request.student,
      status: 'ACCEPTED',
      terms: [request.term],
    });

    await assert.rejects(pay(), /at most 3 extra hours/);
    assert.equal(state.wallet.length, 0);
    assert.equal(state.payments.length, 0);
  });
  await run('another owner and staff cannot pay or reconcile', async () => {
    await assert.rejects(
      service.start({ ...viewer(), _id: id(9) }, id(60), { method: 'WALLET' }),
      (e) => e.status === 404,
    );
    await assert.rejects(
      service.start({ role: 'ADMIN' }, id(60), { method: 'WALLET' }),
      (e) => e.status === 403,
    );
    const p = await pay('STRIPE');
    await assert.rejects(
      service.reconcile({ ...viewer(), _id: id(9) }, p._id),
      (e) => e.status === 404,
    );
  });
  await run('forged Stripe amount and live-mode result cannot activate', async () => {
    const p = await pay('STRIPE');
    succeed();
    stripeState.amount_total = 1;
    await assert.rejects(service.reconcile(viewer(), p._id), (e) => e.status === 409);
    stripeState.amount_total = 240000;
    stripeState.livemode = true;
    await assert.rejects(service.reconcile(viewer(), p._id), (e) => e.status === 409);
    assert.equal(state.schedules[0].items.length, 1);
  });
  await run(
    'request cannot change method while an existing Stripe checkout is pending',
    async () => {
      await pay('STRIPE');
      await assert.rejects(pay('WALLET'), (e) => e.status === 409);
      assert.equal(state.payments.length, 1);
      assert.equal(state.wallet.length, 0);
    },
  );

  async function terminalGateway(status = 'CANCELLED') {
    const p = await pay('STRIPE');
    if (status === 'FAILED')
      await service.webhook({
        type: 'payment_intent.payment_failed',
        livemode: false,
        data: { object: { metadata: { paymentId: p._id } } },
      });
    else await service.reconcile(viewer(), p._id, true);
    return p;
  }
  for (const outcome of ['FAILED', 'CANCELLED'])
    await run(
      'REQ-93 retries definitive ' + outcome + ' gateway attempt without erasing history',
      async () => {
        const p = await terminalGateway(outcome);
        const before = clone(state.payments[0]);
        const retried = await service.retry(viewer(), p._id);
        assert.equal(retried.status, 'PENDING');
        assert.notEqual(retried._id, p._id);
        assert.notEqual(retried.reference, before.reference);
        assert.notEqual(retried.stripeSessionId, before.stripeSessionId);
        assert.equal(retried.amount, 2400);
        const original = state.payments[0];
        assert.equal(original.status, outcome);
        assert.equal(original.amount, before.amount);
        assert.deepEqual(original.events.slice(0, before.events.length), before.events);
        assert.equal(original.events.filter((e) => e.type === 'RETRIED').length, 1);
        assert.equal(state.wallet.length, 0);
        assert.equal(state.schedules[0].items.length, 1);
        succeed();
        await service.reconcile(viewer(), retried._id);
        await service.reconcile(viewer(), retried._id);
        assert.equal(state.payments.filter((p) => p.status === 'PAID').length, 1);
        assert.equal(await activeExtraHours(id(1), id(20)), 3);
        assert.equal(state.schedules[0].items.length, 2);
        assert.equal(state.wallet.length, 0);
      },
    );
  await run(
    'REQ-93 concurrent retries consume a source once and create one new checkout',
    async () => {
      const p = await terminalGateway();
      const results = await Promise.allSettled([
        service.retry(viewer(), p._id),
        service.retry(viewer(), p._id),
      ]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      assert.equal(state.payments.length, 2);
      assert.equal(stripeCreateCount, 2);
      assert.equal(state.payments[0].events.filter((e) => e.type === 'RETRIED').length, 1);
    },
  );
  await run('REQ-93 old retry source cannot replay after its replacement also fails', async () => {
    const original = await terminalGateway();
    const replacement = await service.retry(viewer(), original._id);
    await service.reconcile(viewer(), replacement._id, true);
    await assert.rejects(service.retry(viewer(), original._id), (e) => e.status === 409);
    assert.equal(state.payments.length, 2);
    assert.equal((await service.retry(viewer(), replacement._id)).status, 'PENDING');
    assert.equal(state.payments.length, 3);
  });
  for (const status of ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID'])
    await run('REQ-93 rejects ' + status + ' without creating checkout', async () => {
      const p = await pay('STRIPE');
      state.payments[0].status = status;
      await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 409);
      assert.equal(state.payments.length, 1);
      assert.equal(stripeCreateCount, 1);
    });
  await run(
    'REQ-93 another unfinished/paid record blocks retry independently of its active flag',
    async () => {
      const source = await terminalGateway();
      for (const status of ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID']) {
        state.payments.push({
          _id: id(999),
          request: id(60),
          student: id(1),
          status,
          active: false,
        });
        await assert.rejects(service.retry(viewer(), source._id), (e) => e.status === 409);
        state.payments.pop();
        assert.equal(
          state.payments[0].events.some((e) => e.type === 'RETRIED'),
          false,
        );
      }
      assert.equal(stripeCreateCount, 1);
    },
  );
  await run('REQ-93 rejects wallet failures and another owner', async () => {
    state.users[0].studentProfile.walletBalance = 0;
    const wallet = await pay();
    await assert.rejects(service.retry(viewer(), wallet._id), (e) => e.status === 409);
    await assert.rejects(
      service.retry({ ...viewer(), _id: id(9) }, wallet._id),
      (e) => e.status === 404,
    );
    await assert.rejects(
      service.retry({ role: 'COORDINATOR' }, wallet._id),
      (e) => e.status === 403,
    );
  });
  await run('REQ-93 refuses uncertain, paid or mismatched gateway evidence', async () => {
    const p = await terminalGateway();
    stripeState.status = 'open';
    await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 409);
    stripeState.status = 'expired';
    stripeState.payment_status = 'paid';
    await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 409);
    stripeState.payment_status = 'unpaid';
    stripeState.amount_total = 1;
    await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 409);
    assert.equal(state.payments.length, 1);
  });
  for (const [name, mutate] of [
    [
      'approval',
      () => {
        state.requests[0].decision = 'REJECTED';
      },
    ],
    [
      'selection',
      () => {
        state.requests[0].settlementOption = 'NEXT_INSTALLMENT';
      },
    ],
    [
      'schedule version',
      () => {
        state.schedules[0].version++;
      },
    ],
    [
      'probation',
      () => {
        state.users[0].studentProfile.gpa = 3.7;
      },
    ],
    [
      'price',
      () => {
        state.requests[0].totalCost = 1;
      },
    ],
    [
      'cumulative hours',
      () => {
        state.charges.push({
          student: id(1),
          term: id(20),
          status: 'OUTSTANDING',
          activatedHours: 1,
        });
      },
    ],
  ])
    await run('REQ-93 revalidates ' + name + ' before creating retry', async () => {
      const p = await terminalGateway();
      mutate();
      await assert.rejects(service.retry(viewer(), p._id), (e) => [404, 409].includes(e.status));
      assert.equal(state.payments.length, 1);
      assert.equal(
        state.payments[0].events.some((e) => e.type === 'RETRIED'),
        false,
      );
    });
  await run(
    'REQ-93 interrupted retry creation retains one reserved attempt for reconciliation',
    async () => {
      const p = await terminalGateway();
      failCheckout = true;
      await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 503);
      assert.equal(state.payments.length, 2);
      assert.equal(state.payments[1].status, 'PENDING');
      await assert.rejects(service.retry(viewer(), p._id), (e) => e.status === 409);
      failCheckout = false;
      assert.equal((await service.reconcile(viewer(), state.payments[1]._id)).status, 'PENDING');
      assert.equal(state.payments.length, 2);
    },
  );
  await run(
    'REQ-93 validates retry route body/ID and ownership before financial writes',
    async () => {
      const p = await terminalGateway();
      const server = createApp().listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        t.mock.method(paymentService, 'retry', (...args) => service.retry(...args));
        const call = async (body, actor = viewer(), paymentId = p._id) => {
          const response = await fetch(
            'http://127.0.0.1:' +
              server.address().port +
              '/api/extra-hours-payments/' +
              paymentId +
              '/retry',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(actor ? { Authorization: 'Bearer ' + signToken(actor) } : {}),
              },
              body: JSON.stringify(body),
            },
          );
          return response.status;
        };
        assert.equal(await call({ amount: 1 }), 400);
        assert.equal(await call({ method: 'WALLET' }), 400);
        assert.equal(await call({}, viewer(), 'bad'), 400);
        assert.equal(await call({}, null), 401);
        assert.equal(await call({}), 201);
        assert.equal(await call({}), 409);
        assert.equal(state.payments.length, 2);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    },
  );
  await run(
    'REQ-92 previews only the authoritative owner installment and server amount',
    async () => {
      setupDeferral();
      const before = clone(state);
      const preview = await deferral.preview(viewer(), id(60));
      assert.equal(preview.installment.reference, 'TEST-ONLY-INSTALLMENT-A');
      assert.equal(preview.amount, 2400);
      assert.equal(preview.previewVersion.length, 64);
      assert.deepEqual(state, before);
    },
  );
  await run(
    'REQ-92 confirms one outstanding charge and preserves wallet, courses and slots',
    async () => {
      setupDeferral();
      const previous = clone(state.schedules[0].items[0]);
      const charge = await confirmDeferral();
      assert.equal(charge.status, 'OUTSTANDING');
      assert.equal(charge.installment, id(80));
      assert.deepEqual(
        notifications.map((item) => [item.type, item.resourceId]),
        [['DEFERRED_CHARGE_CREATED', String(charge._id)]],
      );
      assert.equal(charge.installmentReference, 'TEST-ONLY-INSTALLMENT-A');
      assert.equal(charge.amount, 2400);
      assert.equal(charge.activatedHours, 3);
      assert.deepEqual(charge.addedCourses, [id(11)]);
      assert.ok(charge.confirmedAt instanceof Date);
      assert.deepEqual(state.schedules[0].items[0], previous);
      assert.deepEqual(state.schedules[0].items[1], { course: id(11), slots: [] });
      assert.equal(state.users[0].studentProfile.workflowStatus, 'DRAFT');
      assert.equal(state.requests[0].settlementStatus, 'DEFERRED_TO_NEXT_INSTALLMENT');
      assert.equal(await activeExtraHours(id(1), id(20)), 3);
      assert.equal(state.users[0].studentProfile.walletBalance, 5000);
      assert.equal(state.wallet.length, 0);
      assert.equal(state.payments.length, 0);
      assert.equal(stripeCreateCount, 0);
    },
  );
  await run('REQ-92 zero wallet balance does not prevent deferral or create a debit', async () => {
    setupDeferral();
    state.users[0].studentProfile.walletBalance = 0;
    assert.equal((await confirmDeferral()).status, 'OUTSTANDING');
    assert.equal(state.users[0].studentProfile.walletBalance, 0);
    assert.equal(state.wallet.length, 0);
    assert.equal(state.payments.length, 0);
    assert.equal(stripeCreateCount, 0);
  });
  await run('REQ-92 cumulative allowance is revalidated after preview', async () => {
    setupDeferral();
    const preview = await deferral.preview(viewer(), id(60));
    state.charges.push({ student: id(1), term: id(20), status: 'OUTSTANDING', activatedHours: 1 });
    await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
    assert.equal(state.charges.length, 1);
    assert.equal(state.schedules[0].version, 4);
  });
  await run(
    'REQ-92 duplicate confirmation cannot create a second charge or activation',
    async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      await confirmDeferral(preview);
      await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
      assert.equal(state.charges.length, 1);
      assert.equal(state.schedules[0].version, 5);
      assert.equal(await activeExtraHours(id(1), id(20)), 3);
    },
  );
  await run('REQ-92 concurrent confirmations have one winner', async () => {
    setupDeferral();
    const preview = await deferral.preview(viewer(), id(60));
    const results = await Promise.allSettled([confirmDeferral(preview), confirmDeferral(preview)]);
    assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(state.charges.length, 1);
    assert.equal(state.schedules[0].items.length, 2);
  });
  await run(
    'REQ-92 activation failure rolls back charge, installment version, request and schedule',
    async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      const before = clone(state);
      conflict = true;
      await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
      assert.deepEqual(state, before);
    },
  );
  await run('REQ-92 installment write conflict leaves no charge or activation', async () => {
    setupDeferral();
    const preview = await deferral.preview(viewer(), id(60));
    installmentConflict = true;
    await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
    assert.equal(state.charges.length, 0);
    assert.equal(state.schedules[0].version, 4);
  });
  await run('REQ-92 unique-index collision returns conflict and rolls back', async () => {
    setupDeferral();
    const preview = await deferral.preview(viewer(), id(60));
    duplicateCharge = true;
    await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
    assert.equal(state.installments[0].__v, 0);
    assert.equal(state.charges.length, 0);
  });
  for (const name of [
    'reference',
    'due date',
    'eligibility',
    'earlier installment',
    'request version',
  ]) {
    await run('REQ-92 revalidates changed ' + name + ' after preview', async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      if (name === 'reference') state.installments[0].reference = 'TEST-ONLY-CHANGED';
      if (name === 'due date')
        state.installments[0].dueAt = new Date(deferralNow.getTime() + 2 * 86400000);
      if (name === 'eligibility') state.installments[0].isEligibleForDeferral = false;
      if (name === 'earlier installment')
        state.installments.push({
          ...clone(state.installments[0]),
          _id: id(81),
          reference: 'TEST-ONLY-EARLIER',
          dueAt: new Date(deferralNow.getTime() + 3600000),
        });
      if (name === 'request version') state.requests[0].__v++;
      await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
      assert.equal(state.charges.length, 0);
    });
  }
  await run(
    'REQ-92 earliest future eligible record excludes others, overdue and disabled records',
    async () => {
      setupDeferral();
      state.installments.push(
        {
          ...clone(state.installments[0]),
          _id: id(81),
          student: id(9),
          dueAt: new Date(deferralNow.getTime() + 1),
        },
        {
          ...clone(state.installments[0]),
          _id: id(82),
          dueAt: new Date(deferralNow.getTime() - 1),
        },
        {
          ...clone(state.installments[0]),
          _id: id(83),
          isEligibleForDeferral: false,
          dueAt: new Date(deferralNow.getTime() + 2),
        },
        {
          ...clone(state.installments[0]),
          _id: id(84),
          reference: 'TEST-ONLY-LATER',
          dueAt: new Date(deferralNow.getTime() + 3 * 86400000),
        },
      );
      assert.equal((await nextEligibleInstallment(id(1), deferralNow))._id, id(80));
    },
  );
  await run(
    'REQ-92 future timestamp on same Cairo day is eligible; equality is not future',
    async () => {
      setupDeferral();
      deferralNow = new Date('2026-11-08T22:00:00Z');
      state.installments[0].dueAt = new Date('2026-11-08T23:00:00Z');
      assert.equal((await nextEligibleInstallment(id(1), deferralNow))._id, id(80));
      state.installments[0].dueAt = new Date(deferralNow);
      await assert.rejects(nextEligibleInstallment(id(1), deferralNow), (e) => e.status === 409);
    },
  );
  await run(
    'REQ-92 no eligible installment and tied earliest timestamps return clear conflicts',
    async () => {
      setupDeferral();
      state.installments[0].isEligibleForDeferral = false;
      await assert.rejects(
        deferral.preview(viewer(), id(60)),
        (e) => e.status === 409 && /No eligible/.test(e.message),
      );
      state.installments[0].isEligibleForDeferral = true;
      state.installments.push({
        ...clone(state.installments[0]),
        _id: id(81),
        reference: 'TEST-ONLY-TIED',
      });
      await assert.rejects(
        deferral.preview(viewer(), id(60)),
        (e) => e.status === 409 && /uniquely/.test(e.message),
      );
      assert.equal(state.charges.length, 0);
    },
  );
  for (const status of ['PENDING', 'PAID_ACTIVATION_PENDING', 'PAID']) {
    await run('REQ-92 payment reservation ' + status + ' prevents deferral', async () => {
      setupDeferral();
      state.payments.push({
        _id: id(99),
        student: id(1),
        request: id(60),
        term: id(20),
        status,
        active: false,
        inFlight: false,
        activatedHours: 0,
      });
      await assert.rejects(deferral.preview(viewer(), id(60)), (e) => e.status === 409);
      assert.equal(state.charges.length, 0);
    });
  }
  await run(
    'REQ-92 pending payment on another request blocks conflicting student/term activation',
    async () => {
      setupDeferral();
      state.payments.push({
        _id: id(99),
        student: id(1),
        request: id(61),
        term: id(20),
        status: 'PENDING',
        active: true,
        inFlight: true,
      });
      await assert.rejects(deferral.preview(viewer(), id(60)), (e) => e.status === 409);
    },
  );
  await run(
    'REQ-92 failed or cancelled payments do not block an otherwise valid deferral',
    async () => {
      setupDeferral();
      for (const status of ['FAILED', 'CANCELLED'])
        state.payments.push({
          _id: id(98 + state.payments.length),
          student: id(1),
          request: id(60),
          term: id(20),
          status,
          active: false,
          inFlight: false,
        });
      assert.equal((await confirmDeferral()).status, 'OUTSTANDING');
      assert.equal(state.wallet.length, 0);
      assert.equal(state.payments.length, 2);
    },
  );
  await run('REQ-92 cannot defer after PAY_NOW checkout even if selection changes', async () => {
    await pay('STRIPE');
    state.requests[0].settlementOption = 'NEXT_INSTALLMENT';
    state.installments.push({
      _id: id(80),
      student: id(1),
      reference: 'TEST-ONLY-A',
      dueAt: new Date(deferralNow.getTime() + 86400000),
      isEligibleForDeferral: true,
      __v: 0,
    });
    await assert.rejects(deferral.preview(viewer(), id(60)), (e) => e.status === 409);
    assert.equal(state.charges.length, 0);
  });
  await run('REQ-92 deferral winner prevents wallet payment and Stripe checkout', async () => {
    setupDeferral();
    await confirmDeferral();
    await assert.rejects(pay('WALLET'), (e) => e.status === 409);
    await assert.rejects(pay('STRIPE'), (e) => e.status === 409);
    assert.equal(state.payments.length, 0);
    assert.equal(stripeCreateCount, 0);
  });
  await run(
    'REQ-92 concurrent PAY_NOW and NEXT_INSTALLMENT attempts cannot both settle',
    async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      const results = await Promise.allSettled([pay(), confirmDeferral(preview)]);
      assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
      assert.equal(state.charges.length, 1);
      assert.equal(state.wallet.length, 0);
    },
  );
  await run(
    'REQ-92 outstanding deferred hours count toward cumulative payment limits',
    async () => {
      state.charges.push({
        student: id(1),
        term: id(20),
        status: 'OUTSTANDING',
        activatedHours: 1,
      });
      await assert.rejects(pay(), (e) => e.status === 409);
      state.charges[0].status = 'CANCELLED';
      assert.equal(await activeExtraHours(id(1), id(20)), 0);
    },
  );
  await run(
    'REQ-92 another owner, staff and normal students cannot preview or confirm',
    async () => {
      setupDeferral();
      await assert.rejects(
        deferral.preview({ ...viewer(), _id: id(9) }, id(60)),
        (e) => e.status === 404,
      );
      for (const actor of [
        { role: 'ADMIN' },
        { role: 'STUDENT', studentProfile: { studentType: 'NORMAL' } },
      ])
        await assert.rejects(deferral.preview(actor, id(60)), (e) => e.status === 403);
      await assert.rejects(deferral.confirm(null, id(60), {}), (e) => e.status === 401);
    },
  );
  for (const [name, mutate] of [
    [
      'probation',
      () => {
        state.users[0].studentProfile.gpa = 3.7;
      },
    ],
    [
      'processed schedule',
      () => {
        state.schedules[0].processedAt = new Date();
      },
    ],
    [
      'stale schedule',
      () => {
        state.schedules[0].version++;
      },
    ],
    [
      'pending review',
      () => {
        state.users[0].studentProfile.workflowStatus = 'READY_FOR_STUDENT_REVIEW';
      },
    ],
    [
      'pending approval',
      () => {
        state.users[0].studentProfile.workflowStatus = 'PENDING_APPROVAL';
      },
    ],
    [
      'changed prerequisites',
      () => {
        state.courses[1].prerequisites = ['TEST 100'];
      },
    ],
    [
      'unpublished course',
      () => {
        state.offerings[1].isPublished = false;
      },
    ],
  ])
    await run('REQ-92 rechecks ' + name + ' during confirmation', async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      mutate();
      await assert.rejects(confirmDeferral(preview), (e) => e.status === 409);
      assert.equal(state.charges.length, 0);
      assert.equal(state.wallet.length, 0);
    });
  await run(
    'REQ-92 complete existing course set is preserved and marked Deferred to Next Installment',
    async () => {
      setupDeferral();
      state.courses[1].lectureHours = 0;
      state.schedules[0].items.push({ course: id(11), slots: [] });
      const charge = await confirmDeferral();
      assert.deepEqual(charge.addedCourses, []);
      assert.equal(state.schedules[0].items.length, 2);
      assert.equal(state.users[0].studentProfile.workflowStatus, 'DEFERRED_TO_NEXT_INSTALLMENT');
    },
  );
  await run(
    'REQ-92 HTTP guards and strict input prevent ownership, amount and installment forgery',
    async () => {
      setupDeferral();
      const preview = await deferral.preview(viewer(), id(60));
      const server = createApp().listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        const confirm = t.mock.method(deferredChargeService, 'confirm', (...args) =>
          deferral.confirm(...args),
        );
        const call = async (
          body,
          actor = viewer(),
          path = '/requests/' + id(60) + '/confirm',
          method = 'POST',
        ) => {
          const response = await fetch(
            'http://127.0.0.1:' + server.address().port + '/api/deferred-charges' + path,
            {
              method,
              headers: {
                'Content-Type': 'application/json',
                ...(actor ? { Authorization: 'Bearer ' + signToken(actor) } : {}),
              },
              ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
            },
          );
          return { status: response.status, body: await response.json() };
        };
        const body = { installmentId: id(80), previewVersion: preview.previewVersion };
        for (const input of [
          {},
          { ...body, amount: 1 },
          { ...body, student: id(1) },
          { ...body, status: 'PAID' },
          { ...body, installmentId: 'bad' },
          { ...body, previewVersion: 'bad' },
        ])
          assert.equal((await call(input)).status, 400);
        assert.equal((await call(body, null)).status, 401);
        state.users.push({ _id: id(9), role: 'ADMIN', isActive: true });
        assert.equal((await call(body, state.users[1])).status, 403);
        assert.equal(confirm.mock.callCount(), 0);
        assert.equal(
          (await call({}, viewer(), '/requests/' + id(60) + '/preview?student=' + id(9), 'GET'))
            .status,
          400,
        );
        const shown = await call({}, viewer(), '/requests/' + id(60) + '/preview', 'GET');
        assert.equal(shown.status, 200);
        assert.equal(shown.body.data.installment.reference, 'TEST-ONLY-INSTALLMENT-A');
        assert.equal(shown.body.data.amount, 2400);
        const result = await call(body);
        assert.equal(result.status, 201);
        assert.equal(result.body.data.status, 'OUTSTANDING');
        assert.equal(state.wallet.length, 0);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    },
  );

  await run(
    'real API validates input, requires active session and enforces role before payment service',
    async () => {
      const server = createApp().listen(0, '127.0.0.1');
      await once(server, 'listening');
      try {
        const start = t.mock.method(paymentService, 'start', async () => ({ status: 'PENDING' }));
        const call = async (body, actor = viewer(), path = '/requests/' + id(60)) => {
          const response = await fetch(
            'http://127.0.0.1:' + server.address().port + '/api/extra-hours-payments' + path,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(actor ? { Authorization: 'Bearer ' + signToken(actor) } : {}),
              },
              body: JSON.stringify(body),
            },
          );
          return response.status;
        };
        for (const body of [
          {},
          { method: 'BAD' },
          { method: 'WALLET', amount: 1 },
          { method: 'STRIPE', status: 'PAID' },
        ])
          assert.equal(await call(body), 400);
        assert.equal(await call({ method: 'WALLET' }, null), 401);
        state.users.push({ _id: id(9), role: 'ADMIN', isActive: true });
        assert.equal(await call({ method: 'WALLET' }, state.users[1]), 403);
        assert.equal(start.mock.callCount(), 0);
        assert.equal(await call({ method: 'WALLET' }), 201);
        assert.equal(start.mock.callCount(), 1);
        assert.equal(await call({}, viewer(), '/stripe-webhook'), 400);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    },
  );
});

test('REQ-91 Stripe client uses test-only credentials, hosted checkout, stable idempotency, and server amount', async () => {
  const calls = [];
  const client = createStripeTestClient({
    key: 'sk_test_fixture',
    fetcher: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => ({ livemode: false }) };
    },
  });
  const p = {
    _id: id(1),
    amount: 2400,
    returnUrl: 'http://localhost:5173/approved-extra-hours/' + id(60),
  };
  await client.create(p);
  await client.create(p);
  assert.equal(
    calls[0].options.headers['Idempotency-Key'],
    calls[1].options.headers['Idempotency-Key'],
  );
  assert.equal(calls[0].options.body.get('line_items[0][price_data][unit_amount]'), '240000');
  assert.equal(calls[0].options.body.get('line_items[0][price_data][currency]'), 'egp');
  assert.equal(calls[0].options.body.get('payment_method_types[0]'), 'card');
  const live = createStripeTestClient({
    key: 'sk_live_rejected',
    fetcher: () => {
      throw Error('must not call');
    },
  });
  await assert.rejects(live.create(p), (e) => e.status === 503);
});
test('REQ-91 webhook verifies exact bytes, timestamp and signature', () => {
  const raw = Buffer.from('{ "livemode": false }');
  const now = Date.now();
  const ts = String(Math.floor(now / 1000));
  const signature = createHmac('sha256', 'whsec_fixture')
    .update(ts + '.')
    .update(raw)
    .digest('hex');
  assert.equal(
    verifyStripeEvent(raw, 't=' + ts + ',v1=' + signature, 'whsec_fixture', now).livemode,
    false,
  );
  assert.throws(() =>
    verifyStripeEvent(Buffer.from('{}'), 't=' + ts + ',v1=' + signature, 'whsec_fixture', now),
  );
  assert.throws(() =>
    verifyStripeEvent(raw, 't=' + ts + ',v1=' + signature, 'whsec_fixture', now + 301000),
  );
});
