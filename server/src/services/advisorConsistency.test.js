import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { User } from '../models/User.js';
import { setAccountActive } from './user.service.js';
import { assignAdvisor } from './advisorAssignment.service.js';
import { removeAdvisor } from './advisor.service.js';

beforeEach((t) => {
  t.mock.method(NotificationDelivery, 'updateOne', async () => ({ upsertedCount: 1 }));
});

const advisorId = '000000000000000000000001';
const studentId = '000000000000000000000002';
const fixture = () => ({
  advisor: { _id: advisorId, role: 'ADVISOR', isActive: true, __v: 0,
    advisorProfile: { isInAdvisingSystem: true, removedAt: new Date('2026-08-01') } },
  students: [0, 1].map((i) => ({ _id: i ? '000000000000000000000003' : studentId,
    role: 'STUDENT', studentProfile: { studentType: 'ADVISING', major: 'CS',
      assignedAdvisor: advisorId,
      advisorHistory: i ? [] : [{ advisor: advisorId, from: null, to: null }] } })),
});

for (const failure of ['legacy', 'partial', null]) {
  test(`REQ-10 advisor deactivation ${failure ?? 'success'} is atomic`, async (t) => {
    const original = fixture();
    let committed = structuredClone(original);
    let staged;
    const session = {};
    t.mock.method(User.db, 'transaction', async (callback) => {
      staged = structuredClone(committed);
      const result = await callback(session);
      committed = staged;
      return result;
    });
    t.mock.method(User, 'findOneAndUpdate', (_filter, update, options) => ({ select: async () => {
      assert.equal(options.session, session);
      staged.advisor.isActive = update.$set.isActive;
      return staged.advisor;
    } }));
    t.mock.method(User, 'updateMany', async (_filter, update, options) => {
      assert.equal(options.session, session);
      if (update.$push) {
        staged.students[1].studentProfile.advisorHistory.push(update.$push['studentProfile.advisorHistory']);
        if (failure === 'legacy') throw new Error('Injected failure');
      } else {
        for (const student of staged.students) {
          student.studentProfile.assignedAdvisor = null;
          for (const entry of student.studentProfile.advisorHistory) {
            if (!entry.to) entry.to = update.$set['studentProfile.advisorHistory.$[open].to'];
          }
          if (failure === 'partial') throw new Error('Injected failure');
        }
      }
    });
    if (failure) {
      await assert.rejects(setAccountActive(advisorId, false, 'admin'), /Injected failure/);
      assert.deepEqual(committed, original);
    } else {
      await setAccountActive(advisorId, false, 'admin');
      assert.equal(committed.advisor.isActive, false);
      assert.deepEqual(committed.advisor.advisorProfile, original.advisor.advisorProfile);
      for (const student of committed.students) {
        assert.equal(student.studentProfile.assignedAdvisor, null);
        assert.equal(student.studentProfile.major, 'CS');
        assert.equal(student.studentProfile.advisorHistory.length, 1);
        assert.ok(student.studentProfile.advisorHistory[0].to instanceof Date);
      }
    }
  });
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

// Model the Advisor guard's conditional write/serialization, using the actual service paths.
for (const removalFirst of [true, false]) {
  test(`REQ-12/14 deterministic interleaving: ${removalFirst ? 'removal' : 'assignment'} commits first`, async (t) => {
    const state = fixture();
    const student = state.students[0];
    student.studentProfile.assignedAdvisor = null;
    student.studentProfile.advisorHistory = [];
    state.students = [student];
    let reached;
    let resume;
    let guardSession;
    t.mock.method(User.db, 'transaction', async (callback) => callback({}));
    t.mock.method(User, 'findOne', (filter, _projection, options) => ({ select: async () => {
      assert.ok(options.session);
      return structuredClone(filter.role === 'STUDENT' ? student : state.advisor);
    } }));
    t.mock.method(User, 'updateOne', async (filter, update, options) => {
      assert.deepEqual(filter, { _id: advisorId, role: 'ADVISOR', isActive: true,
        'advisorProfile.isInAdvisingSystem': true });
      assert.deepEqual(update, { $inc: { __v: 1 } });
      guardSession = options.session;
      reached.resolve();
      await resume.promise;
      if (!state.advisor.advisorProfile.isInAdvisingSystem) return { matchedCount: 0 };
      state.advisor.__v++;
      return { matchedCount: 1 };
    });
    t.mock.method(User, 'findOneAndUpdate', (filter, update, options) => ({ select: async () => {
      assert.ok(options.session);
      if (filter.role === 'ADVISOR') {
        state.advisor.advisorProfile.isInAdvisingSystem = false;
        state.advisor.advisorProfile.removedAt = update.$set['advisorProfile.removedAt'];
        return state.advisor;
      }
      assert.equal(options.session, guardSession);
      student.studentProfile.assignedAdvisor = update.$set['studentProfile.assignedAdvisor'];
      student.studentProfile.advisorHistory = update.$set['studentProfile.advisorHistory'];
      return { _id: studentId };
    } }));
    t.mock.method(User, 'updateMany', async (_filter, update, options) => {
      assert.ok(options.session);
      if (student.studentProfile.assignedAdvisor !== advisorId) return;
      if (update.$set) {
        student.studentProfile.assignedAdvisor = null;
        student.studentProfile.advisorHistory[0].to = update.$set['studentProfile.advisorHistory.$[open].to'];
      }
    });
    for (let attempt = 0; attempt < 10; attempt++) {
      reached = deferred();
      resume = deferred();
      state.advisor.advisorProfile.isInAdvisingSystem = true;
      student.studentProfile.assignedAdvisor = null;
      student.studentProfile.advisorHistory = [];
      const assignment = assignAdvisor(studentId, advisorId);
      // Attach the rejection handler before releasing either operation.
      const outcome = assignment.then(() => 'assigned', (error) => error.status);
      await reached.promise;
      if (removalFirst) {
        await removeAdvisor(advisorId);
        resume.resolve();
        assert.equal(await outcome, 409);
      } else {
        resume.resolve();
        assert.equal(await outcome, 'assigned');
        await removeAdvisor(advisorId);
      }
      assert.equal(state.advisor.advisorProfile.isInAdvisingSystem, false);
      assert.equal(state.students.filter((s) => s.studentProfile.assignedAdvisor === advisorId).length, 0);
    }
  });
}
