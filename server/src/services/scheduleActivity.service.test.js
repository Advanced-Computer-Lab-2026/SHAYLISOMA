import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { ScheduleActivity } from '../models/ScheduleActivity.js';
import { User } from '../models/User.js';
import { recordScheduleActivity } from './scheduleActivity.service.js';

const student = {
  _id: '000000000000000000000001',
  studentProfile: { studentId: '64-12345', studentType: STUDENT_TYPES.ADVISING },
};
const actor = {
  _id: '000000000000000000000002',
  fullName: 'Coordinator Demo',
  email: 'coordinator.demo@guc.edu.eg',
  role: ROLES.COORDINATOR,
};

test('REQ-123 records a processed activity with staff and student identity snapshots', async (t) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => student }));
  let inserted;
  t.mock.method(ScheduleActivity, 'create', async ([record], options) => {
    inserted = { record, options };
    return [{ ...record, _id: 'activity-1' }];
  });

  const session = { id: 'transaction-session' };
  const result = await recordScheduleActivity({
    studentId: student._id,
    action: SCHEDULE_ACTIVITY_ACTIONS.PROCESSED,
    scheduleVersion: 3,
    actor,
    session,
  });

  assert.equal(result._id, 'activity-1');
  assert.equal(inserted.record.studentId, '64-12345');
  assert.equal(inserted.record.action, SCHEDULE_ACTIVITY_ACTIONS.PROCESSED);
  assert.equal(inserted.record.scheduleVersion, 3);
  assert.equal(inserted.record.staffFullName, actor.fullName);
  assert.equal(inserted.record.staffEmail, actor.email);
  assert.equal(inserted.record.staffRole, actor.role);
  assert.equal(inserted.record.occurredAt, undefined);
  assert.deepEqual(inserted.options, { session });
});

test('REQ-123 records reopening reason and rejects reopening without one', async (t) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => student }));
  let inserted;
  t.mock.method(ScheduleActivity, 'create', async ([record]) => {
    inserted = record;
    return [record];
  });

  await assert.rejects(
    recordScheduleActivity({
      studentId: student._id,
      action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
      scheduleVersion: 4,
      actor,
    }),
    { status: 400, message: 'A reopening reason is required' },
  );
  assert.equal(inserted, undefined);

  await recordScheduleActivity({
    studentId: student._id,
    action: SCHEDULE_ACTIVITY_ACTIONS.REOPENED,
    scheduleVersion: 4,
    actor,
    reason: 'Wrong tutorial group',
  });
  assert.equal(inserted.reason, 'Wrong tutorial group');
});
