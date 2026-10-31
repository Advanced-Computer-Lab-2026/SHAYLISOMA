import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { ScheduleActivity } from '../models/ScheduleActivity.js';
import { User } from '../models/User.js';
import { scheduleActivityQuery } from '../validators/scheduleActivity.validators.js';
import { listScheduleActivities } from './scheduleActivity.service.js';

const query = (result) => {
  const q = {
    sort: () => q,
    skip: () => q,
    limit: () => q,
    select: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

test('REQ-124/125 filters persisted history by action, date range and staff/student search', async (t) => {
  let historyFilter;
  t.mock.method(ScheduleActivity, 'find', (filter) => {
    historyFilter = filter;
    return query([]);
  });
  t.mock.method(ScheduleActivity, 'countDocuments', async () => 0);
  t.mock.method(User, 'findOne', (filter) => {
    assert.equal(filter.role, ROLES.STUDENT);
    return { select: async () => ({ _id: 'student-doc', studentProfile: { studentType: STUDENT_TYPES.ADVISING } }) };
  });

  const parsed = scheduleActivityQuery.parse({
    studentId: '64-12345',
    action: 'reopened',
    fromDate: '2026-02-01',
    toDate: '2026-02-28',
    search: 'coordinator@guc.edu.eg',
  });
  const result = await listScheduleActivities(parsed);

  assert.equal(historyFilter.student, 'student-doc');
  assert.equal(historyFilter.action, 'reopened');
  assert.equal(historyFilter.occurredAt.$gte.toISOString(), '2026-01-31T22:00:00.000Z');
  assert.equal(historyFilter.occurredAt.$lt.toISOString(), '2026-02-28T22:00:00.000Z');
  assert.deepEqual(
    historyFilter.$or.map((entry) => Object.keys(entry)[0]).sort(),
    ['staffEmail', 'staffFullName', 'studentId'],
  );
  assert.deepEqual(result.data, []);
});

test('REQ-124 rejects invalid date ranges and date values', () => {
  assert.equal(
    scheduleActivityQuery.safeParse({ fromDate: '2026-10-31', toDate: '2026-10-01' }).success,
    false,
  );
  assert.equal(scheduleActivityQuery.safeParse({ fromDate: '2026-02-31' }).success, false);
});
