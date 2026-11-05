import { DeferredCharge } from '../models/DeferredCharge.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseOptions, models } from './helpers/test-environment.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { Payment } from '../models/Payment.js';
import mongoose from 'mongoose';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../app.js';
import { signToken } from '../utils/token.js';
import { activeExtraHours } from '../services/advisingSchedule.service.js';
import { assertPaidCheckout } from '../services/paymentGateway.service.js';

// Atlas limits database names to 38 bytes; isolate tests without touching the developer DB.
async function startTestEnvironment(t) {
  const dbName = 'settlement_test_' + randomBytes(8).toString('hex');
  await mongoose.connect(process.env.SCHEDULE_TEST_MONGO_URI, { dbName });
  let server = null;
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    try {
      assert.equal(mongoose.connection.name, dbName);
      assert.match(dbName, /^settlement_test_[a-f0-9]{16}$/);
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connection.syncIndexes();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    request: async (path, actor, method = 'GET', body) => {
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
        method,
        headers: {
          ...(actor && { cookie: 'token=' + signToken(actor) }),
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      return { status: response.status, ...(await response.json()) };
    },
  };
}

// REQ-90/91: real MongoDB transactions, including competing identical payments.
test(
  'wallet, gateway and installment settlement are owned, atomic, and applied exactly once',
  { ...databaseOptions, timeout: 240_000 },
  async (t) => {
    const { request } = await startTestEnvironment(t, { empty: true });
    const { User, AcademicTerm, Course, StudentSchedule, WalletTransaction } = models;
    const student = await User.create({
      fullName: 'Settlement Student',
      email: 'settlement@student.guc.edu.eg',
      passwordHash: 'not-used-for-login',
      role: 'STUDENT',
      studentProfile: {
        studentId: '65-9991',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 7,
        gpa: 2,
        academicStanding: 'GOOD_STANDING',
        walletBalance: 5000,
      },
    });
    const other = await User.create({
      fullName: 'Other Student',
      email: 'other@student.guc.edu.eg',
      passwordHash: 'not-used',
      role: 'STUDENT',
      studentProfile: {
        studentId: '65-9992',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 7,
      },
    });
    const advisor = await User.create({
      fullName: 'Test Advisor',
      email: 'advisor@guc.edu.eg',
      passwordHash: 'not-used',
      role: 'ADVISOR',
    });
    const term = await AcademicTerm.create({
      season: 'WINTER',
      academicYear: '2026/2027',
      isCurrent: true,
      startDate: '2026-09-01',
      endDate: '2027-02-01',
      teachingStartDate: '2026-09-01',
      teachingEndDate: '2027-01-01',
      advisingDeadline: '2099-01-01',
      swapDeadline: '2099-01-01',
    });
    const course = await Course.create({
      code: 'TEST 901',
      name: 'Payment course',
      creditHours: 3,
      lectureHours: 2,
      tutorialHours: 0,
      labHours: 0,
      type: 'ELECTIVE',
      majors: ['CS'],
      recommendedSemester: 7,
      offeringSeasons: ['WINTER'],
    });
    const schedule = await StudentSchedule.create({
      student: student._id,
      term: term._id,
      source: 'ADVISING',
      items: [],
    });
    const approval = await ExtraHoursRequest.create({
      student: student._id,
      advisor: advisor._id,
      term: term._id,
      schedule: schedule._id,
      scheduleVersion: 1,
      isGraduatingWithinOneYear: false,
      requestedHours: 3,
      totalCost: 2400,
      decision: 'APPROVED',
      settlementStatus: 'AWAITING_PAYMENT_CHOICE',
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
      eligibility: {
        standardAllowance: 28,
        scheduledHours: 0,
        proposedHours: 3,
        maximumTotalHours: 31,
        isOnProbation: false,
        hasBachelorProject: false,
        checkedAt: new Date(),
      },
    });
    const url = '/extra-hours-settlements/' + approval._id;
    assert.equal((await request(url, null)).status, 401);
    assert.equal((await request(url, advisor)).status, 403);
    assert.equal((await request(url, other)).status, 404);
    assert.equal(
      (await request(url + '/pay', student, 'POST', { method: 'WALLET', amount: 1 })).status,
      400,
    );
    assert.equal(await activeExtraHours(student._id, term._id), 0);
    await User.updateOne({ _id: student._id }, { $set: { 'studentProfile.walletBalance': 10 } });
    assert.equal((await request(url + '/pay', student, 'POST', { method: 'WALLET' })).status, 409);
    assert.equal(await Payment.countDocuments(), 0);
    assert.equal(await WalletTransaction.countDocuments(), 0);
    assert.equal((await StudentSchedule.findById(schedule._id)).items.length, 0);
    await User.updateOne({ _id: student._id }, { $set: { 'studentProfile.walletBalance': 5000 } });
    const results = await Promise.all(
      [1, 2].map(() => request(url + '/pay', student, 'POST', { method: 'WALLET' })),
    );
    for (const result of results) assert.equal(result.status, 200, result.message);
    assert.equal((await User.findById(student._id)).studentProfile.walletBalance, 2600);
    assert.equal(await Payment.countDocuments({ status: 'SUCCEEDED' }), 1);
    assert.equal(await WalletTransaction.countDocuments({ type: 'DEBIT' }), 1);
    assert.equal((await StudentSchedule.findById(schedule._id)).items.length, 1);
    assert.equal(await activeExtraHours(student._id, term._id), 3);
    assert.equal((await ExtraHoursRequest.findById(approval._id)).settlementStatus, 'PAID');
    assert.equal((await User.findById(student._id)).studentProfile.workflowStatus, 'DRAFT');

    // Hosted checkout is stubbed; all ownership, persistence and transaction code stays real.
    const secondSchedule = await StudentSchedule.create({
      student: other._id,
      term: term._id,
      source: 'ADVISING',
      items: [],
    });
    const copy = approval.toObject();
    delete copy._id;
    const secondApproval = await ExtraHoursRequest.create({
      ...copy,
      student: other._id,
      schedule: secondSchedule._id,
    });
    const secondUrl = '/extra-hours-settlements/' + secondApproval._id;
    const originalFetch = globalThis.fetch;
    let checkout;
    process.env.STRIPE_SECRET_KEY = 'sk_test_isolated_stub_only';
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      if (!String(url).startsWith('https://api.stripe.com/')) return originalFetch(url, options);
      if (options?.method === 'POST') {
        const form = options.body;
        checkout = {
          id: 'cs_test_stub',
          livemode: false,
          client_reference_id: form.get('client_reference_id'),
          mode: 'payment',
          currency: 'egp',
          amount_total: Number(form.get('line_items[0][price_data][unit_amount]')),
          payment_status: 'unpaid',
          status: 'open',
          url: 'https://checkout.stripe.com/test-stub',
        };
      }
      return new Response(JSON.stringify(checkout), {
        headers: { 'Content-Type': 'application/json' },
      });
    });
    const started = await request(secondUrl + '/pay', other, 'POST', { method: 'STRIPE' });
    assert.equal(started.status, 200, started.message);
    assert.equal(started.data.url, checkout.url);
    assert.equal(
      (await ExtraHoursRequest.findById(secondApproval._id)).settlementOption,
      'PAY_NOW',
    );
    assert.equal(await activeExtraHours(other._id, term._id), 0);
    assert.equal((await request(secondUrl + '/confirm-payment', other, 'POST', {})).status, 409);
    assert.equal(
      (await request(secondUrl + '/pay', other, 'POST', { method: 'WALLET' })).status,
      409,
    );
    assert.equal((await request(secondUrl + '/defer', other, 'POST', {})).status, 409);
    assert.equal(await DeferredCharge.countDocuments(), 0);
    checkout.payment_status = 'paid';
    checkout.status = 'complete';
    const confirmed = await request(secondUrl + '/confirm-payment', other, 'POST', {});
    assert.equal(confirmed.status, 200, confirmed.message);
    assert.equal((await request(secondUrl + '/confirm-payment', other, 'POST', {})).status, 200);
    assert.equal(await activeExtraHours(other._id, term._id), 3);
    assert.equal((await StudentSchedule.findById(secondSchedule._id)).version, 2);
    assert.equal(await WalletTransaction.countDocuments({ student: other._id }), 0);
    assert.equal((await Payment.findOne({ request: secondApproval._id })).status, 'SUCCEEDED');

    // REQ-90/92: no choice is persisted before explicit confirmation.
    const deferredStudent = await User.create({
      fullName: 'Deferred Student',
      email: 'deferred@student.guc.edu.eg',
      passwordHash: 'not-used',
      role: 'STUDENT',
      studentProfile: {
        studentId: '65-9993',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 7,
        walletBalance: 0,
      },
    });
    const deferredSchedule = await StudentSchedule.create({
      student: deferredStudent._id,
      term: term._id,
      source: 'ADVISING',
      items: [],
    });
    const deferredRequest = await ExtraHoursRequest.create({
      ...copy,
      student: deferredStudent._id,
      schedule: deferredSchedule._id,
    });
    const deferredUrl = '/extra-hours-settlements/' + deferredRequest._id;
    let details = await request(deferredUrl, deferredStudent);
    assert.equal(details.data.request.settlementOption, null);
    assert.equal(details.data.request.settlementStatus, 'AWAITING_PAYMENT_CHOICE');
    assert.equal(details.data.deferredCharge, null);
    assert.equal((await request(deferredUrl + '/defer', null, 'POST', {})).status, 401);
    assert.equal((await request(deferredUrl + '/defer', advisor, 'POST', {})).status, 403);
    assert.equal((await request(deferredUrl + '/defer', other, 'POST', {})).status, 404);
    assert.equal(
      (await request(deferredUrl + '/defer', deferredStudent, 'POST', { amount: 1 })).status,
      400,
    );
    await AcademicTerm.updateOne(
      { _id: term._id },
      { $set: { advisingDeadline: new Date('2000-01-01') } },
    );
    assert.equal((await request(deferredUrl + '/defer', deferredStudent, 'POST', {})).status, 409);
    await AcademicTerm.updateOne(
      { _id: term._id },
      { $set: { advisingDeadline: new Date('2099-01-01') } },
    );

    // A failure after creating the charge must roll back the obligation as well as activation.
    await ExtraHoursRequest.updateOne(
      { _id: deferredRequest._id },
      { $set: { 'eligibility.maximumTotalHours': 1 } },
    );
    assert.equal((await request(deferredUrl + '/defer', deferredStudent, 'POST', {})).status, 409);
    assert.equal(await DeferredCharge.countDocuments({ request: deferredRequest._id }), 0);
    assert.equal((await StudentSchedule.findById(deferredSchedule._id)).items.length, 0);
    assert.equal(
      (await ExtraHoursRequest.findById(deferredRequest._id)).settlementStatus,
      'AWAITING_PAYMENT_CHOICE',
    );
    await ExtraHoursRequest.updateOne(
      { _id: deferredRequest._id },
      { $set: { 'eligibility.maximumTotalHours': 31 } },
    );
    const deferrals = await Promise.all(
      [1, 2].map(() => request(deferredUrl + '/defer', deferredStudent, 'POST', {})),
    );
    for (const result of deferrals) assert.equal(result.status, 200, result.message);
    assert.equal(await DeferredCharge.countDocuments({ request: deferredRequest._id }), 1);
    details = await request(deferredUrl, deferredStudent);
    assert.equal(details.data.request.settlementOption, 'NEXT_INSTALLMENT');
    assert.equal(details.data.request.settlementStatus, 'DEFERRED_TO_NEXT_INSTALLMENT');
    assert.equal(details.data.deferredCharge.status, 'OUTSTANDING');
    assert.equal(details.data.deferredCharge.installment, 'NEXT_UNIVERSITY_INSTALLMENT');
    assert.equal(details.data.deferredCharge.amount, 2400);
    assert.equal(details.data.balance, 0);
    assert.equal(details.data.payment, null);
    assert.equal(await activeExtraHours(deferredStudent._id, term._id), 3);
    assert.equal((await StudentSchedule.findById(deferredSchedule._id)).items.length, 1);
    assert.equal((await StudentSchedule.findById(deferredSchedule._id)).version, 2);
    assert.equal(await WalletTransaction.countDocuments({ student: deferredStudent._id }), 0);
    assert.equal(await Payment.countDocuments({ student: deferredStudent._id }), 0);
    assert.equal(
      (await request(deferredUrl + '/pay', deferredStudent, 'POST', { method: 'WALLET' })).status,
      409,
    );
    assert.equal(
      (await request(deferredUrl + '/pay', deferredStudent, 'POST', { method: 'STRIPE' })).status,
      409,
    );
    assert.equal((await request(url + '/defer', student, 'POST', {})).status, 409);
  },
);

test('gateway proof rejects unpaid, live, wrong amount, and unrelated sessions', () => {
  const payment = { _id: 'payment-1', gatewaySessionId: 'cs_test_1', amount: 2400 };
  const proof = {
    id: 'cs_test_1',
    livemode: false,
    client_reference_id: 'payment-1',
    mode: 'payment',
    currency: 'egp',
    amount_total: 240000,
    payment_status: 'paid',
  };
  assert.equal(assertPaidCheckout(proof, payment), true);
  assert.equal(assertPaidCheckout({ ...proof, payment_status: 'unpaid' }, payment), false);
  for (const change of [
    { livemode: true },
    { amount_total: 1 },
    { currency: 'usd' },
    { id: 'cs_test_other' },
    { client_reference_id: 'other' },
  ])
    assert.throws(() => assertPaidCheckout({ ...proof, ...change }, payment));
});
