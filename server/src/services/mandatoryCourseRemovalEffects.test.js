import assert from 'node:assert/strict';
import test from 'node:test';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { decideMandatoryRemovalRequest } from './mandatoryRemoval.service.js';
import { excludeApprovedMandatoryRemovalCandidates } from './mandatoryCourseRemovalExceptions.service.js';

const chain = (value) => {
  const query = {
    select: () => query,
    session: () => query,
    lean: async () => value,
  };
  return query;
};

test('approved exceptions remove only the matching approved mandatory candidate', async (t) => {
  const approvedFind = t.mock.method(MandatoryRemovalRequest, 'find', (filter) => {
    assert.equal(filter.status, REQUEST_STATUSES.APPROVED);
    assert.deepEqual(filter.course.$in, ['course-1', 'course-2']);
    return {
      select: () => ({ lean: async () => [{ course: 'course-1' }] }),
    };
  });
  const candidates = [
    { course: { _id: 'course-1', code: 'CSEN 601' }, status: 'FAILED' },
    { course: { _id: 'course-2', code: 'CSEN 602' }, status: 'UNATTENDED' },
  ];
  const remaining = await excludeApprovedMandatoryRemovalCandidates('student-1', candidates);
  assert.deepEqual(remaining, [candidates[1]]);
  assert.equal(approvedFind.mock.callCount(), 1);
});

test('REQ-69 approval and removal from an unprocessed draft commit together', async (t) => {
  const pending = {
    _id: 'request-1',
    student: 'student-1',
    course: 'course-1',
    status: REQUEST_STATUSES.PENDING,
    version: 4,
  };
  const draft = {
    _id: 'schedule-1',
    student: 'student-1',
    source: 'ADVISING',
    version: 7,
    processedAt: null,
    items: [
      { course: 'course-1', slots: ['slot-1', 'slot-1', 'slot-2'] },
      { course: 'course-2', slots: [] },
    ],
  };
  t.mock.method(MandatoryRemovalRequest, 'findById', () => chain(pending));
  const decisionUpdate = t.mock.method(MandatoryRemovalRequest, 'findOneAndUpdate', () =>
    chain({
      _id: 'request-1',
      status: REQUEST_STATUSES.APPROVED,
      responseNote: 'Approved for correction',
      version: 5,
    }),
  );
  const session = { session: true };
  t.mock.method(StudentSchedule.db, 'transaction', async (callback) => callback(session));
  const draftsQuery = {
    select: () => draftsQuery,
    session: () => draftsQuery,
    lean: async () => [draft],
  };
  const scheduleFind = t.mock.method(StudentSchedule, 'find', () => draftsQuery);
  const seatRelease = t.mock.method(Slot, 'updateMany', async () => ({ matchedCount: 2 }));
  const scheduleUpdate = t.mock.method(StudentSchedule, 'findOneAndUpdate', async () => ({
    _id: 'schedule-1',
  }));

  const result = await decideMandatoryRemovalRequest(
    'request-1',
    { _id: 'coordinator-1' },
    { decision: REQUEST_STATUSES.APPROVED, responseNote: '  Approved for correction  ' },
  );

  assert.equal(result.status, REQUEST_STATUSES.APPROVED);
  assert.equal(decisionUpdate.mock.calls[0].arguments[0].version, 4);
  assert.equal(
    decisionUpdate.mock.calls[0].arguments[1].$set.responseNote,
    'Approved for correction',
  );
  assert.equal(decisionUpdate.mock.calls[0].arguments[1].$set.decidedBy, 'coordinator-1');
  assert.ok(decisionUpdate.mock.calls[0].arguments[1].$set.decidedAt instanceof Date);
  assert.equal(decisionUpdate.mock.calls[0].arguments[2].session, session);
  assert.deepEqual(scheduleFind.mock.calls[0].arguments[0], {
    student: 'student-1',
    source: 'ADVISING',
    processedAt: null,
    'items.course': 'course-1',
  });
  assert.deepEqual(seatRelease.mock.calls[0].arguments[0]._id.$in, ['slot-1', 'slot-2']);
  assert.deepEqual(seatRelease.mock.calls[0].arguments[1], { $inc: { assignedCount: -1 } });
  assert.equal(seatRelease.mock.calls[0].arguments[2].session, session);
  assert.deepEqual(scheduleUpdate.mock.calls[0].arguments[0], {
    _id: 'schedule-1',
    version: 7,
    processedAt: null,
    student: 'student-1',
    source: 'ADVISING',
  });
  assert.deepEqual(scheduleUpdate.mock.calls[0].arguments[1].$set.items, [
    { course: 'course-2', slots: [] },
  ]);
  assert.equal(scheduleUpdate.mock.calls[0].arguments[2].session, session);
});

async function prepareApprovalWithSeatCount(t, { matchedCount, slots = ['slot-3', 'slot-4'] }) {
  const pending = {
    _id: 'request-2',
    student: 'student-2',
    course: 'course-2',
    status: REQUEST_STATUSES.PENDING,
    version: 1,
  };
  const draft = {
    _id: 'schedule-2',
    student: 'student-2',
    source: 'ADVISING',
    version: 3,
    processedAt: null,
    items: [{ course: 'course-2', slots }],
  };
  t.mock.method(MandatoryRemovalRequest, 'findById', () => chain(pending));
  t.mock.method(MandatoryRemovalRequest, 'findOneAndUpdate', () =>
    chain({ _id: pending._id, status: REQUEST_STATUSES.APPROVED }),
  );
  const session = { transaction: true };
  const transaction = t.mock.method(StudentSchedule.db, 'transaction', (callback) =>
    callback(session),
  );
  t.mock.method(StudentSchedule, 'find', () => ({
    select: () => ({
      session: () => ({ lean: async () => [draft] }),
    }),
  }));
  const seatRelease = t.mock.method(Slot, 'updateMany', async () => ({ matchedCount }));
  const scheduleUpdate = t.mock.method(StudentSchedule, 'findOneAndUpdate', async () => ({
    _id: draft._id,
  }));
  const approval = decideMandatoryRemovalRequest(
    pending._id,
    { _id: 'coordinator-2' },
    { decision: REQUEST_STATUSES.APPROVED, responseNote: 'Reviewed' },
  );
  return { approval, transaction, seatRelease, scheduleUpdate, session };
}

test('REQ-69 a missing referenced slot aborts approval', async (t) => {
  const { approval, transaction, seatRelease, scheduleUpdate, session } =
    await prepareApprovalWithSeatCount(t, { matchedCount: 0, slots: ['missing-slot'] });
  await assert.rejects(approval, { status: 409 });
  assert.equal(transaction.mock.callCount(), 1);
  assert.equal(seatRelease.mock.calls[0].arguments[2].session, session);
  assert.deepEqual(seatRelease.mock.calls[0].arguments[0]._id.$in, ['missing-slot']);
  assert.equal(scheduleUpdate.mock.callCount(), 0);
});

test('REQ-69 a slot with zero assigned seats aborts approval', async (t) => {
  const { approval, transaction, seatRelease, scheduleUpdate, session } =
    await prepareApprovalWithSeatCount(t, { matchedCount: 0, slots: ['zero-seat-slot'] });
  await assert.rejects(approval, { status: 409 });
  assert.equal(transaction.mock.callCount(), 1);
  assert.deepEqual(seatRelease.mock.calls[0].arguments[0].assignedCount, { $gt: 0 });
  assert.deepEqual(seatRelease.mock.calls[0].arguments[0]._id.$in, ['zero-seat-slot']);
  assert.equal(seatRelease.mock.calls[0].arguments[2].session, session);
  assert.equal(scheduleUpdate.mock.callCount(), 0);
});

test('REQ-69 a partial seat release aborts approval without returning success', async (t) => {
  const { approval, transaction, seatRelease, scheduleUpdate, session } =
    await prepareApprovalWithSeatCount(t, { matchedCount: 1 });
  await assert.rejects(approval, { status: 409 });
  assert.equal(transaction.mock.callCount(), 1);
  assert.equal(seatRelease.mock.calls[0].arguments[2].session, session);
  assert.equal(scheduleUpdate.mock.callCount(), 0);
});

test('REQ-69 does not decide an already-decided request again', async (t) => {
  t.mock.method(MandatoryRemovalRequest, 'findById', () =>
    chain({
      _id: 'request-1',
      status: REQUEST_STATUSES.REJECTED,
      version: 2,
    }),
  );
  const transaction = t.mock.method(StudentSchedule.db, 'transaction', async () => {});
  await assert.rejects(
    decideMandatoryRemovalRequest(
      'request-1',
      { _id: 'coordinator-1' },
      { decision: REQUEST_STATUSES.APPROVED, responseNote: 'Try again' },
    ),
    { status: 409 },
  );
  assert.equal(transaction.mock.callCount(), 0);
});
