import assert from 'node:assert/strict';
import test from 'node:test';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { WalletTransaction } from '../models/WalletTransaction.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { reverseFinancialRecord } from './financialReversal.service.js';

const staff = { _id: 'staff', role: 'COORDINATOR' };
const query = (value) => ({
  session: async () => value,
  select() {
    return this;
  },
});

function fixture(
  t,
  { deferred = false, slots = [], version = 8, processed = false, failWrite = false } = {},
) {
  const record = {
    _id: '000000000000000000000001',
    request: 'request',
    student: '000000000000000000000002',
    term: 'term',
    schedule: 'schedule',
    activatedAt: new Date(),
    addedCourses: ['added'],
    scheduleVersion: 7,
    amount: 800,
    settlementOption: deferred ? 'NEXT_INSTALLMENT' : 'PAY_NOW',
    status: deferred ? 'OUTSTANDING' : 'PAID',
  };
  const model = deferred ? DeferredCharge : Payment;
  const session = {};
  const changes = [];
  const mock = (object, key, implementation) => t.mock.method(object, key, implementation);
  mock(model.db, 'transaction', async (work) => {
    const checkpoint = changes.length;
    try {
      return await work(session);
    } catch (error) {
      changes.length = checkpoint;
      throw error;
    }
  });
  mock(model, 'findById', () => query(record));
  mock(AcademicTerm, 'exists', () => query(true));
  mock(ExtraHoursRequest, 'findOne', (filter) => {
    assert.equal(filter.decision, 'APPROVED');
    assert.equal(filter.settlementStatus, deferred ? 'DEFERRED_TO_NEXT_INSTALLMENT' : 'PAID');
    return query({ _id: 'request', decision: 'APPROVED' });
  });
  mock(StudentSchedule, 'findOne', () =>
    query(
      processed
        ? null
        : {
            _id: 'schedule',
            version,
            items: [
              { course: 'added', slots },
              { course: 'unrelated', slots: [] },
            ],
          },
    ),
  );
  mock(User, 'findOne', () => query(null));
  mock(User, 'findById', () =>
    query({ _id: '000000000000000000000002', studentProfile: { workflowStatus: 'DRAFT' } }),
  );
  mock(Payment, 'exists', () => query(null));
  mock(ExtraHoursRequest, 'exists', () => query(null));
  for (const [collection, name] of [
    [ExtraHoursRequest, 'request'],
    [StudentSchedule, 'schedule'],
    [User, 'workflow'],
    [model, 'charge'],
  ]) {
    mock(collection, 'updateOne', async (filter, update, options) => {
      assert.equal(options.session, session);
      changes.push({ name, filter, update });
      if (name === 'charge') {
        if (failWrite) return { modifiedCount: 0 };
        record.status = update.$set.status;
      }
      return { modifiedCount: 1 };
    });
  }
  mock(User, 'findOneAndUpdate', async (_filter, update, options) => {
    assert.equal(options.session, session);
    assert.equal(update.$inc['studentProfile.walletBalance'], 800);
    return { _id: '000000000000000000000002', studentProfile: { walletBalance: 900 } };
  });
  mock(WalletTransaction, 'create', async ([entry], options) => {
    assert.equal(options.session, session);
    changes.push({ name: 'wallet', entry });
    return [{ _id: 'credit' }];
  });
  return { record, changes, resource: deferred ? 'deferred-charges' : 'payments' };
}

test('REQ-102 refunds once, records audit details, and revokes only inserted additions', async (t) => {
  const { record, changes, resource } = fixture(t);
  const result = await reverseFinancialRecord(staff, resource, record._id, {
    reason: 'Approved cancellation',
  });
  assert.equal(result.status, 'REFUNDED');
  assert.equal(changes.find(({ name }) => name === 'wallet').entry.relatedId, record._id);
  assert.deepEqual(changes.find(({ name }) => name === 'schedule').update.$pull.items.course.$in, [
    'added',
  ]);
  const event = changes.find(({ name }) => name === 'charge').update.$push.events;
  assert.equal(event.walletTransaction, 'credit');
  assert.equal(event.actor, staff._id);
  assert.equal(event.reason, 'Approved cancellation');
  await assert.rejects(
    reverseFinancialRecord(staff, resource, record._id, { reason: 'Duplicate' }),
    { status: 409 },
  );
  assert.equal(changes.filter(({ name }) => name === 'wallet').length, 1);
});

test('REQ-102 cancels an outstanding deferral without a wallet credit', async (t) => {
  const { record, changes, resource } = fixture(t, { deferred: true });
  const result = await reverseFinancialRecord({ ...staff, role: 'ADMIN' }, resource, record._id, {
    reason: 'Approved cancellation',
  });
  assert.equal(result.status, 'CANCELLED');
  assert.equal(
    changes.some(({ name }) => name === 'wallet'),
    false,
  );
});

for (const [name, options] of Object.entries({
  'assigned slots': { slots: ['slot'] },
  'changed schedule version': { version: 9 },
  'processed schedule': { processed: true },
  'conflicting charge write': { failWrite: true },
})) {
  test('REQ-102 leaves no changes after ' + name, async (t) => {
    const { record, changes, resource } = fixture(t, options);
    await assert.rejects(
      reverseFinancialRecord(staff, resource, record._id, { reason: 'Cancellation' }),
      { status: 409 },
    );
    assert.deepEqual(changes, []);
  });
}

test('REQ-102 forbids other roles', async () => {
  await assert.rejects(
    reverseFinancialRecord({ role: 'ADVISOR' }, 'payments', 'charge', { reason: 'Cancellation' }),
    { status: 403 },
  );
});
