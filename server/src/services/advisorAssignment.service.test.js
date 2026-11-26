import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { User } from '../models/User.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { assignAdvisor } from './advisorAssignment.service.js';

beforeEach((t) => {
  t.mock.method(NotificationDelivery, 'updateOne', async () => ({ upsertedCount: 1 }));
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
  t.mock.method(User, 'updateOne', async () => ({ matchedCount: 1 }));
});

const studentId = '000000000000000000000001';
const advisorIds = [2, 3, 4].map((id) => `00000000000000000000000${id}`);

function setup(t, { legacy = false, conflict = false } = {}) {
  const student = {
    _id: studentId,
    fullName: 'Student',
    isActive: true,
    studentProfile: {
      studentType: 'ADVISING',
      assignedAdvisor: legacy ? advisorIds[0] : null,
      advisorHistory: [],
      gpa: 2.5,
      walletBalance: 100,
      workflowStatus: 'DRAFT',
    },
  };
  t.mock.method(User, 'findOne', ({ role }) => ({
    select: async () =>
      role === 'STUDENT' ? student : { advisorProfile: { isInAdvisingSystem: true } },
  }));
  const write = t.mock.method(User, 'findOneAndUpdate', (filter, update, options) => ({
    select: async () => {
      assert.equal(
        filter['studentProfile.assignedAdvisor'],
        student.studentProfile.assignedAdvisor,
      );
      const history = student.studentProfile.advisorHistory ?? [];
      if (history.length) assert.deepEqual(filter['studentProfile.advisorHistory'], history);
      else
        assert.deepEqual(filter.$or, [
          { 'studentProfile.advisorHistory': { $exists: false } },
          { 'studentProfile.advisorHistory': [] },
        ]);
      assert.deepEqual(options, { returnDocument: 'after', runValidators: true, session: {} });
      if (conflict) return null;
      for (const [path, value] of Object.entries(update.$set)) {
        student.studentProfile[path.split('.')[1]] = value;
      }
      return { _id: studentId };
    },
  }));
  return { student, write };
}

// REQ-14: exact fake dates prove each completed assignment's boundaries without timing races.
test('REQ-14 first assignment and A → B → C retain ordered history and unrelated data', async (t) => {
  const { student, write } = setup(t);
  const original = structuredClone(student);
  const times = [0, 1, 2].map((day) => new Date(Date.UTC(2026, 9, 3 + day)));
  t.mock.timers.enable({ apis: ['Date'], now: times[0].getTime() });
  await assignAdvisor(studentId, advisorIds[0]);
  assert.equal(student.studentProfile.assignedAdvisor, advisorIds[0]);
  assert.deepEqual(student.studentProfile.advisorHistory, [
    { advisor: advisorIds[0], from: times[0], to: null },
  ]);

  for (let index = 1; index < advisorIds.length; index++) {
    t.mock.timers.setTime(times[index].getTime());
    await assignAdvisor(studentId, advisorIds[index]);
    assert.equal(student.studentProfile.assignedAdvisor, advisorIds[index]);
    assert.deepEqual(
      student.studentProfile.advisorHistory,
      advisorIds.slice(0, index + 1).map((advisor, position) => ({
        advisor,
        from: times[position],
        to: position === index ? null : times[position + 1],
      })),
    );
  }
  const expected = structuredClone(original);
  expected.studentProfile.assignedAdvisor = advisorIds[2];
  expected.studentProfile.advisorHistory = student.studentProfile.advisorHistory;
  assert.deepEqual(student, expected);
  await assert.rejects(assignAdvisor(studentId, advisorIds[2]), {
    status: 409,
    message: 'This Advisor is already assigned to this student. Choose a different Advisor.',
  });
  assert.equal(write.mock.callCount(), 3);
  assert.deepEqual(student, expected);
});

test('REQ-14 legacy assignment retains an unknown start as null', async (t) => {
  const { student } = setup(t, { legacy: true });
  const now = new Date('2026-10-03T10:00:00Z');
  t.mock.timers.enable({ apis: ['Date'], now: now.getTime() });
  await assignAdvisor(studentId, advisorIds[1]);
  assert.deepEqual(student.studentProfile.advisorHistory, [
    { advisor: advisorIds[0], from: null, to: now },
    { advisor: advisorIds[1], from: now, to: null },
  ]);
  assert.equal(student.studentProfile.assignedAdvisor, advisorIds[1]);
});

test('REQ-14 concurrency conflict leaves history and current assignment unchanged', async (t) => {
  const { student, write } = setup(t, { legacy: true, conflict: true });
  const original = structuredClone(student);
  await assert.rejects(assignAdvisor(studentId, advisorIds[1]), {
    status: 409,
    message: 'The student changed. Refresh and try again',
  });
  assert.deepEqual(student, original);
  const update = write.mock.calls[0].arguments[1];
  assert.equal(update.$set['studentProfile.advisorHistory'].length, 2);
  assert.ok(update.$set);
});

test('REQ-14 schema uses User references, nullable starts, and no history subdocument IDs', async () => {
  const user = new User({
    studentProfile: {
      studentType: 'ADVISING',
      major: 'CS',
      currentSemester: 5,
      advisorHistory: [{ advisor: advisorIds[0], from: null, to: null }],
    },
  });
  assert.equal(user.studentProfile.schema.path('assignedAdvisorFrom'), undefined);
  const entry = user.studentProfile.advisorHistory[0];
  assert.equal(String(entry.advisor), advisorIds[0]);
  assert.equal(entry.from, null);
  assert.equal(entry.to, null);
  assert.equal(entry._id, undefined);
  assert.equal(entry.schema.path('advisor').options.ref, 'User');
  await entry.validate();
});

test('REQ-14 history comparison rejects an A -> B -> A race without overwriting it', async (t) => {
  const { student } = setup(t, { legacy: true });
  const concurrentHistory = [
    { advisor: advisorIds[0], from: null, to: new Date('2026-10-01') },
    { advisor: advisorIds[1], from: new Date('2026-10-01'), to: new Date('2026-10-02') },
    { advisor: advisorIds[0], from: new Date('2026-10-02'), to: null },
  ];
  t.mock.method(User, 'findOneAndUpdate', (filter) => ({
    select: async () => {
      student.studentProfile.advisorHistory = structuredClone(concurrentHistory);
      assert.equal(
        filter['studentProfile.assignedAdvisor'],
        student.studentProfile.assignedAdvisor,
      );
      assert.deepEqual(filter.$or, [
        { 'studentProfile.advisorHistory': { $exists: false } },
        { 'studentProfile.advisorHistory': [] },
      ]);
      return null;
    },
  }));
  await assert.rejects(assignAdvisor(studentId, advisorIds[2]), { status: 409 });
  assert.equal(student.studentProfile.assignedAdvisor, advisorIds[0]);
  assert.deepEqual(student.studentProfile.advisorHistory, concurrentHistory);
});

test('REQ-14 rejects inconsistent open history before writing', async (t) => {
  const { student, write } = setup(t, { legacy: true });
  student.studentProfile.advisorHistory = [
    { advisor: advisorIds[0], from: null, to: null },
    { advisor: advisorIds[1], from: null, to: null },
  ];
  const original = structuredClone(student);
  await assert.rejects(assignAdvisor(studentId, advisorIds[2]), { status: 409 });
  assert.equal(write.mock.callCount(), 0);
  assert.deepEqual(student, original);
});
