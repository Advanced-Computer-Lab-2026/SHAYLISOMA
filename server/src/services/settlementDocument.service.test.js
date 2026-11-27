import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/req94-unused';
process.env.JWT_SECRET = 'req94-isolated-document-tests-only-secret-32-characters';
process.env.SMTP_HOST = '';
const { Payment } = await import('../models/Payment.js');
const { DeferredCharge } = await import('../models/DeferredCharge.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { User, StudentSchedule, WalletTransaction, UniversityInstallment } =
  await import('../models/index.js');
const { getPaymentReceipt, getDeferredConfirmation, getRequestDocument } =
  await import('./settlementDocument.service.js');
const { createSettlementDocumentPdf } = await import('./settlementDocument.pdf.service.js');
const { createApp } = await import('../app.js');
const { signToken } = await import('../utils/token.js');
const id = (n) => n.toString(16).padStart(24, '0');
const clone = (v) => structuredClone(v);
const matches = (doc, filter) =>
  Object.entries(filter).every(([key, value]) => String(doc[key]) === String(value));
function fixtures() {
  const owner = {
    _id: id(1),
    role: 'STUDENT',
    isActive: true,
    fullName: 'Test Student',
    studentProfile: { studentType: 'ADVISING', studentId: '64-12345', workflowStatus: 'PROCESSED' },
  };
  const payment = {
    _id: id(100),
    student: id(1),
    request: id(60),
    status: 'PAID',
    amount: 2400,
    currency: 'EGP',
    method: 'WALLET',
    reference: 'PAY-test-only-wallet',
    paidAt: new Date('2026-11-08T08:00:00Z'),
    activatedAt: new Date('2026-11-08T08:01:00Z'),
    checkoutUrl: 'must-not-be-disclosed',
    events: [],
  };
  const stripe = {
    ...payment,
    _id: id(101),
    request: id(61),
    method: 'STRIPE',
    reference: 'PAY-test-only-stripe',
    stripePaymentIntentId: 'pi_test_only_reference',
  };
  const charge = {
    _id: id(102),
    student: id(1),
    request: id(62),
    status: 'OUTSTANDING',
    amount: 3200,
    currency: 'EGP',
    reference: 'DEF-test-only',
    confirmedAt: new Date('2026-11-08T08:00:00Z'),
    activatedAt: new Date('2026-11-08T08:00:00Z'),
    installment: id(80),
    installmentReference: 'TEST-ONLY-UNIVERSITY-REFERENCE',
    installmentDueAt: new Date('2026-12-10T08:00:00Z'),
  };
  return {
    users: [owner],
    payments: [payment, stripe],
    charges: [charge],
    requests: [60, 61, 62, 63].map((n) => ({ _id: id(n), student: id(1), totalCost: 99999 })),
  };
}
test('REQ-94 read-only settlement documents and protected PDF API', async (t) => {
  let state = fixtures();
  const query = (resolve) => {
    const chain = {
      select: () => chain,
      then: (yes, no) =>
        Promise.resolve()
          .then(() => clone(resolve()))
          .then(yes, no),
    };
    return chain;
  };
  t.mock.method(Payment, 'findOne', (filter) =>
    query(() => state.payments.find((p) => matches(p, filter)) ?? null),
  );
  t.mock.method(DeferredCharge, 'findOne', (filter) =>
    query(() => state.charges.find((p) => matches(p, filter)) ?? null),
  );
  t.mock.method(ExtraHoursRequest, 'exists', (filter) =>
    query(() => (state.requests.some((p) => matches(p, filter)) ? { _id: filter._id } : null)),
  );
  t.mock.method(User, 'findById', (value) =>
    query(() => state.users.find((u) => u._id === value) ?? null),
  );
  // Documents must not read mutable installment data or write any financial/academic record.
  for (const Model of [
    Payment,
    DeferredCharge,
    ExtraHoursRequest,
    User,
    StudentSchedule,
    WalletTransaction,
    UniversityInstallment,
  ]) {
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
        throw new Error('Forbidden document write: ' + Model.modelName + '.' + method);
      });
  }
  for (const method of ['find', 'findOne', 'findById'])
    t.mock.method(UniversityInstallment, method, () => {
      throw new Error('Document must use confirmed installment snapshots');
    });
  const owner = () => state.users[0];
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  async function http(path, actor = owner()) {
    return fetch('http://127.0.0.1:' + server.address().port + '/api/settlement-documents' + path, {
      headers: actor ? { Authorization: 'Bearer ' + signToken(actor) } : {},
    });
  }
  async function run(name, work) {
    await t.test(name, async () => {
      state = fixtures();
      await work();
    });
  }
  await run(
    'wallet receipt uses stored payment amount/date/reference and exposes no checkout data',
    async () => {
      const before = clone(state);
      const receipt = await getPaymentReceipt(owner(), id(100));
      assert.equal(receipt.kind, 'PAID_RECEIPT');
      assert.equal(receipt.amount, 2400);
      assert.equal(receipt.method, 'WALLET');
      assert.equal(receipt.transactionReference, 'PAY-test-only-wallet');
      assert.deepEqual(receipt.paidAt, state.payments[0].paidAt);
      assert.equal(receipt.checkoutUrl, undefined);
      assert.equal(receipt.events, undefined);
      assert.deepEqual(state, before);
    },
  );
  await run('Stripe receipt includes the authoritative PaymentIntent reference', async () => {
    const receipt = await getPaymentReceipt(owner(), id(101));
    assert.equal(receipt.method, 'STRIPE');
    assert.equal(receipt.transactionReference, 'pi_test_only_reference');
    const raw = createSettlementDocumentPdf(receipt).toString('latin1');
    assert.ok(raw.includes('Stripe Test Mode'));
    assert.ok(raw.includes('pi_test_only_reference'));
  });
  await run(
    'deferred confirmation uses amount/date/installment snapshots and contains no paid fields',
    async () => {
      const before = clone(state);
      const data = await getDeferredConfirmation(owner(), id(102));
      assert.equal(data.kind, 'DEFERRED_CONFIRMATION');
      assert.equal(data.title, 'Deferred-payment confirmation');
      assert.equal(data.amount, 3200);
      assert.equal(data.installment.reference, 'TEST-ONLY-UNIVERSITY-REFERENCE');
      assert.deepEqual(data.confirmedAt, state.charges[0].confirmedAt);
      assert.equal(data.paidAt, undefined);
      assert.equal(data.method, undefined);
      assert.equal(data.transactionReference, undefined);
      assert.deepEqual(state, before);
    },
  );
  await run('completed request lookup returns one document, never financial history', async () => {
    assert.equal((await getRequestDocument(owner(), id(60))).kind, 'PAID_RECEIPT');
    assert.equal((await getRequestDocument(owner(), id(62))).kind, 'DEFERRED_CONFIRMATION');
    await assert.rejects(getRequestDocument(owner(), id(63)), (e) => e.status === 404);
  });
  for (const status of ['FAILED', 'CANCELLED', 'PENDING', 'PAID_ACTIVATION_PENDING']) {
    await run(status + ' has no completed receipt or completed request document', async () => {
      state.payments[0].status = status;
      await assert.rejects(getPaymentReceipt(owner(), id(100)), (e) => e.status === 409);
      await assert.rejects(getRequestDocument(owner(), id(60)), (e) => e.status === 404);
      const response = await http('/payments/' + id(100) + '/pdf');
      assert.equal(response.status, 409);
      assert.match(response.headers.get('content-type'), /json/);
    });
  }
  await run(
    'incomplete paid/deferral records and cancelled deferrals cannot produce completed documents',
    async () => {
      state.payments[0].activatedAt = null;
      await assert.rejects(getPaymentReceipt(owner(), id(100)), (e) => e.status === 409);
      state.payments[1].stripePaymentIntentId = null;
      await assert.rejects(getPaymentReceipt(owner(), id(101)), (e) => e.status === 409);
      state.charges[0].status = 'CANCELLED';
      await assert.rejects(getDeferredConfirmation(owner(), id(102)), (e) => e.status === 409);
      state.charges[0].status = 'OUTSTANDING';
      state.charges[0].installmentReference = '';
      await assert.rejects(getDeferredConfirmation(owner(), id(102)), (e) => e.status === 409);
    },
  );
  await run('wrong owner cannot access JSON, PDF or request discovery', async () => {
    state.users.push({ ...clone(owner()), _id: id(2) });
    const other = state.users[1];
    for (const path of [
      '/payments/' + id(100),
      '/payments/' + id(100) + '/pdf',
      '/deferred-charges/' + id(102),
      '/deferred-charges/' + id(102) + '/pdf',
      '/requests/' + id(60),
    ])
      assert.equal((await http(path, other)).status, 404);
    await assert.rejects(getPaymentReceipt(other, id(100)), (e) => e.status === 404);
  });
  await run('staff, normal students, inactive users and missing sessions are refused', async () => {
    for (const role of ['ADVISOR', 'COORDINATOR', 'ADMIN', 'NORMAL']) {
      const actor = { ...clone(owner()), _id: id(2), role: role === 'NORMAL' ? 'STUDENT' : role };
      if (role === 'NORMAL') actor.studentProfile.studentType = 'NORMAL';
      state.users[1] = actor;
      assert.equal((await http('/payments/' + id(100), actor)).status, 403);
      await assert.rejects(getPaymentReceipt(actor, id(100)), (e) => e.status === 403);
    }
    assert.equal((await http('/payments/' + id(100), null)).status, 401);
    owner().isActive = false;
    assert.equal((await http('/payments/' + id(100))).status, 401);
  });
  await run('invalid IDs and forged financial query fields are rejected', async () => {
    for (const path of [
      '/payments/bad',
      '/deferred-charges/bad/pdf',
      '/requests/bad',
      '/payments/' + id(100) + '?amount=1',
      '/deferred-charges/' + id(102) + '?status=PAID',
    ])
      assert.equal((await http(path)).status, 400);
    assert.equal((await http('/payments/' + id(999))).status, 404);
  });
  await run('paid PDF includes required details and protected download headers', async () => {
    const response = await http('/payments/' + id(100) + '/pdf');
    assert.equal(response.status, 200);
    assert.ok(response.headers.get('content-type').includes('application/pdf'));
    assert.match(response.headers.get('content-disposition'), /payment-receipt-.*.pdf/);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    const buffer = Buffer.from(await response.arrayBuffer());
    const raw = buffer.toString('latin1');
    assert.ok(raw.startsWith('%PDF-'));
    assert.ok(raw.includes('Payment receipt'));
    assert.ok(raw.includes('Wallet'));
    assert.ok(raw.includes('2,400.00'));
    assert.ok(raw.includes('PAY-test-only-wallet'));
    assert.ok(raw.includes('10:00'));
  });
  await run('deferred PDF is explicitly a confirmation, never a payment receipt', async () => {
    const response = await http('/deferred-charges/' + id(102) + '/pdf');
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-disposition'), /deferred-confirmation-.*.pdf/);
    const raw = Buffer.from(await response.arrayBuffer()).toString('latin1');
    assert.ok(raw.includes('Deferred-payment confirmation'));
    assert.ok(raw.includes('Amount due'));
    assert.ok(raw.includes('TEST-ONLY-UNIVERSITY-REFERENCE'));
    assert.ok(raw.includes('3,200.00'));
    assert.equal(raw.includes('Payment receipt'), false);
    assert.equal(raw.includes('Amount paid'), false);
  });
  await run(
    'read-only documents do not revalidate current academic eligibility or regenerate installments',
    async () => {
      owner().studentProfile.gpa = 5;
      state.requests[0].totalCost = 1;
      const response = await http('/requests/' + id(60));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.amount, 2400);
      const data = await getDeferredConfirmation(owner(), id(102));
      assert.ok(createSettlementDocumentPdf(data).length > 100);
    },
  );
  await run(
    'conflicting completed settlement records fail instead of selecting an arbitrary document',
    async () => {
      state.charges[0].request = id(60);
      await assert.rejects(getRequestDocument(owner(), id(60)), (e) => e.status === 409);
    },
  );
});
