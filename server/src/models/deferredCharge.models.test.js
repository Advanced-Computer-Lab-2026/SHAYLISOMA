import assert from 'node:assert/strict';
import test from 'node:test';
import { UniversityInstallment } from './UniversityInstallment.js';
import { DeferredCharge } from './DeferredCharge.js';
const id = (n) => n.toString(16).padStart(24, '0');
// REQ-92: schema validation and index declarations only; no collections or connections.
test('REQ-92 installment requires supplied reference/date and defaults to ineligible', async () => {
  const record = new UniversityInstallment({ student: id(1) });
  assert.equal(record.isEligibleForDeferral, false);
  await assert.rejects(record.validate(), (error) =>
    Boolean(error.errors.reference && error.errors.dueAt),
  );
  assert.ok(
    UniversityInstallment.schema
      .indexes()
      .some(([keys, options]) => keys.student === 1 && keys.reference === 1 && options.unique),
  );
});
test('REQ-92 deferred charge preserves confirmation/provenance and cannot be labelled paid', async () => {
  const charge = new DeferredCharge({
    student: id(1),
    request: id(60),
    term: id(20),
    installment: id(80),
    installmentReference: 'TEST-ONLY-INSTALLMENT-A',
    installmentDueAt: new Date(),
    reference: 'DEF-test-only',
    amount: 2400,
    confirmedAt: new Date(),
    schedule: id(50),
    scheduleVersion: 4,
    activatedAt: new Date(),
    activatedHours: 3,
    addedCourses: [id(11)],
  });
  await charge.validate();
  assert.equal(charge.status, 'OUTSTANDING');
  assert.equal(charge.settlementOption, 'NEXT_INSTALLMENT');
  assert.equal(charge.currency, 'EGP');
  assert.ok(
    DeferredCharge.schema.indexes().some(([keys, options]) => keys.request === 1 && options.unique),
  );
  charge.status = 'PAID';
  await assert.rejects(charge.validate(), /status/);
});
