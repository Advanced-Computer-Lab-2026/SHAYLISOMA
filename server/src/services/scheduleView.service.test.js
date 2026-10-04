import assert from 'node:assert/strict';
import test from 'node:test';
import { canViewSchedule } from './scheduleView.service.js';

const normal = { _id: 'normal', role: 'STUDENT', studentProfile: { studentType: 'NORMAL' } };
const advising = {
  _id: 'advising',
  role: 'STUDENT',
  studentProfile: { studentType: 'ADVISING', workflowStatus: 'DRAFT' },
};
const processed = { source: 'TEMPLATE', processedAt: new Date() };

test('REQ-31 students may view only their own processed standard schedule', () => {
  assert.equal(canViewSchedule(normal, normal, processed), true);
  assert.equal(canViewSchedule({ ...normal, _id: 'other' }, normal, processed), false);
  assert.equal(canViewSchedule(normal, normal, { ...processed, processedAt: null }), false);
  assert.equal(canViewSchedule(normal, normal, { ...processed, source: 'ADVISING' }), false);
});
test('REQ-31 incomplete/reopened advising drafts stay hidden; review and final schedules are visible', () => {
  const draft = { source: 'ADVISING', processedAt: null };
  for (const status of ['DRAFT', 'REOPENED', 'NOT_STARTED']) {
    const student = {
      ...advising,
      studentProfile: { ...advising.studentProfile, workflowStatus: status },
    };
    assert.equal(canViewSchedule(student, student, draft), false);
    assert.equal(canViewSchedule(student, student, { ...draft, processedAt: new Date() }), false);
  }
  for (const status of [
    'READY_FOR_STUDENT_REVIEW',
    'CHANGE_REQUEST_PENDING',
    'PENDING_APPROVAL',
    'AWAITING_PAYMENT_CHOICE',
    'DEFERRED_TO_NEXT_INSTALLMENT',
    'READY_TO_PROCESS',
  ]) {
    const student = {
      ...advising,
      studentProfile: { ...advising.studentProfile, workflowStatus: status },
    };
    assert.equal(canViewSchedule(student, student, draft), true);
  }
  const final = {
    ...advising,
    studentProfile: { ...advising.studentProfile, workflowStatus: 'PROCESSED' },
  };
  assert.equal(canViewSchedule(final, final, draft), false);
  assert.equal(canViewSchedule(final, final, { ...draft, processedAt: new Date() }), true);
});
test('REQ-31 staff access: all advising students for Advisors; both types for Coordinator/Admin', () => {
  assert.equal(canViewSchedule({ role: 'ADVISOR' }, advising, null), true);
  assert.equal(canViewSchedule({ role: 'ADVISOR' }, normal, processed), false);
  for (const role of ['COORDINATOR', 'ADMIN']) {
    assert.equal(canViewSchedule({ role }, normal, processed), true);
    assert.equal(canViewSchedule({ role }, advising, null), true);
  }
});
