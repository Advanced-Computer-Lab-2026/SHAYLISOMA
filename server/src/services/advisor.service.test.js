import assert from 'node:assert/strict';
import test, { beforeEach } from 'node:test';
import { User } from '../models/User.js';
import { addAdvisor, listAdvisors, lookupAdvisor, removeAdvisor } from './advisor.service.js';


beforeEach((t) => {
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
});

const id = '000000000000000000000011';

test('REQ-12 removal updates only membership and removedAt with a safe projection', async (t) => {
  const advisor = { _id: id, advisorProfile: { isInAdvisingSystem: false } };
  let projection;
  const write = t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async (fields) => {
      projection = fields;
      return advisor;
    },
  }));
  t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 }));
  assert.equal(await removeAdvisor(id), advisor);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: id,
    role: 'ADVISOR',
    'advisorProfile.isInAdvisingSystem': true,
  });
  assert.deepEqual(Object.keys(update), ['$set']);
  assert.deepEqual(Object.keys(update.$set).sort(), [
    'advisorProfile.isInAdvisingSystem',
    'advisorProfile.removedAt',
  ]);
  assert.equal(update.$set['advisorProfile.isInAdvisingSystem'], false);
  assert.ok(update.$set['advisorProfile.removedAt'] instanceof Date);
  assert.deepEqual(options, { returnDocument: 'after', runValidators: true, session: {} });
  assert.equal(projection, '_id fullName email isActive advisorProfile');
});

test("REQ-12 removal unassigns the advisor's students and keeps their history", async (t) => {
  const order = [];
  t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async () => {
      order.push('membership');
      return { _id: id, advisorProfile: { isInAdvisingSystem: false } };
    },
  }));
  const unassign = t.mock.method(User, 'updateMany', async () => {
    order.push('students');
    return { modifiedCount: 2 };
  });
  await removeAdvisor(id);
  // Students are only touched after the membership change succeeded
  assert.deepEqual(order, ['membership', 'students', 'students']);
  const removedAt =
    unassign.mock.calls[1].arguments[1].$set['studentProfile.advisorHistory.$[open].to'];
  assert.ok(removedAt instanceof Date);
  const assigned = { role: 'STUDENT', 'studentProfile.assignedAdvisor': id };

  // 1) a legacy assignment with no open history entry gets a closed one, so nothing is lost
  assert.deepEqual(unassign.mock.calls[0].arguments, [
    { ...assigned, 'studentProfile.advisorHistory': { $not: { $elemMatch: { to: null } } } },
    { $push: { 'studentProfile.advisorHistory': { advisor: id, from: null, to: removedAt } } },
    { session: {} },
  ]);
  // 2) every student of this advisor becomes unassigned; the open entry ends now (never deleted)
  assert.deepEqual(unassign.mock.calls[1].arguments, [
    assigned,
    {
      $set: {
        'studentProfile.assignedAdvisor': null,
        'studentProfile.advisorHistory.$[open].to': removedAt,
      },
    },
    { arrayFilters: [{ 'open.to': null }], session: {} },
  ]);
});

test('REQ-12 repeated removal is 409 and missing or non-Advisor accounts are 404', async (t) => {
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  const unassign = t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 }));
  const find = t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: id }) }));
  await assert.rejects(removeAdvisor(id), { status: 409 });
  assert.deepEqual(find.mock.calls[0].arguments, [{ _id: id, role: 'ADVISOR' }, null, { session: {} }]);
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(removeAdvisor(id), { status: 404 });
  assert.equal(unassign.mock.callCount(), 0);
});

test('REQ-12 propagates failed writes instead of reporting successful removal', async (t) => {
  const failure = new Error('Database update failed');
  t.mock.method(User, 'findOneAndUpdate', () => ({
    select: async () => {
      throw failure;
    },
  }));
  await assert.rejects(removeAdvisor(id), (error) => error === failure);
});

test('REQ-11 lookup returns an existing Advisor name and email with a safe projection', async (t) => {
  const advisor = { _id: id, fullName: 'Youssef Ibrahim', email: 'advisor4.demo@guc.edu.eg' };
  let projection;
  const find = t.mock.method(User, 'findOne', () => ({
    select: async (fields) => {
      projection = fields;
      return { ...advisor, toJSON: () => advisor };
    },
  }));
  const students = t.mock.method(User, 'find', () => {
    throw new Error('an advisor outside the system has no students to warn about');
  });
  assert.deepEqual(await lookupAdvisor(advisor.email), { ...advisor, assignedStudents: [] });
  assert.equal(students.mock.callCount(), 0);
  assert.deepEqual(find.mock.calls[0].arguments, [{ email: advisor.email, role: 'ADVISOR' }]);
  assert.equal(projection, '_id fullName email isActive advisorProfile');
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(lookupAdvisor('missing@guc.edu.eg'), (error) => {
    assert.equal(error.status, 404);
    assert.equal(error.errors[0].field, 'email');
    return true;
  });
});

test('REQ-12 lookup of a member lists the students who would become unassigned', async (t) => {
  const advisor = { _id: id, fullName: 'Salma Adel', advisorProfile: { isInAdvisingSystem: true } };
  t.mock.method(User, 'findOne', () => ({
    select: async () => ({ ...advisor, toJSON: () => advisor }),
  }));
  let sort;
  let projection;
  const find = t.mock.method(User, 'find', () => {
    const cursor = {
      sort(order) {
        sort = order;
        return cursor;
      },
      select: async (fields) => {
        projection = fields;
        return [
          { _id: 's1', fullName: 'Mariam Tarek', studentProfile: { studentId: '58-1001' } },
          { _id: 's2', fullName: 'Mostafa Adel', studentProfile: { studentId: '58-1002' } },
        ];
      },
    };
    return cursor;
  });
  const result = await lookupAdvisor('advisor3.demo@guc.edu.eg');
  assert.deepEqual(find.mock.calls[0].arguments, [
    { role: 'STUDENT', 'studentProfile.assignedAdvisor': id },
  ]);
  assert.deepEqual(sort, { fullName: 1, _id: 1 });
  assert.equal(projection, '_id fullName studentProfile.studentId');
  assert.deepEqual(result.assignedStudents, [
    { _id: 's1', fullName: 'Mariam Tarek', studentId: '58-1001' },
    { _id: 's2', fullName: 'Mostafa Adel', studentId: '58-1002' },
  ]);
  assert.equal(result.fullName, 'Salma Adel');
});

test('REQ-11 add changes membership and addedAt without changing activation or past removal', async (t) => {
  const advisor = { _id: id, isActive: false, advisorProfile: { isInAdvisingSystem: true } };
  const write = t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => advisor }));
  assert.equal(await addAdvisor(id), advisor);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(filter, {
    _id: id,
    role: 'ADVISOR',
    isActive: true,
    'advisorProfile.isInAdvisingSystem': { $ne: true },
  });
  assert.deepEqual(Object.keys(update.$set).sort(), [
    'advisorProfile.addedAt',
    'advisorProfile.isInAdvisingSystem',
  ]);
  assert.equal(update.$set['advisorProfile.isInAdvisingSystem'], true);
  assert.ok(update.$set['advisorProfile.addedAt'] instanceof Date);
  assert.deepEqual(options, { returnDocument: 'after', runValidators: true });
});

test('REQ-11 distinguishes duplicate membership from missing or wrong-role accounts', async (t) => {
  t.mock.method(User, 'findOneAndUpdate', () => ({ select: async () => null }));
  const find = t.mock.method(User, 'findOne', () => ({
    select: async () => ({ _id: id, isActive: true, advisorProfile: { isInAdvisingSystem: true } }),
  }));
  await assert.rejects(addAdvisor(id), { status: 409, message: /already in the advising system/ });
  assert.deepEqual(find.mock.calls[0].arguments, [{ _id: id, role: 'ADVISOR' }]);
  // REQ-10/11: a deactivated advisor is refused with its own clear reason
  find.mock.mockImplementation(() => ({
    select: async () => ({
      _id: id,
      isActive: false,
      advisorProfile: { isInAdvisingSystem: false },
    }),
  }));
  await assert.rejects(addAdvisor(id), { status: 409, message: /deactivated/ });
  find.mock.mockImplementation(() => ({ select: async () => null }));
  await assert.rejects(addAdvisor(id), { status: 404 });
});

test('REQ-11 membership list includes only Advisors in the system', async (t) => {
  const cursor = {
    sort() {
      return this;
    },
    skip() {
      return this;
    },
    limit() {
      return this;
    },
    select: async () => [],
  };
  const find = t.mock.method(User, 'find', () => cursor);
  t.mock.method(User, 'countDocuments', async () => 0);
  assert.deepEqual(await listAdvisors({}), { data: [], meta: { page: 1, limit: 20, total: 0 } });
  assert.deepEqual(find.mock.calls[0].arguments, [
    { role: 'ADVISOR', 'advisorProfile.isInAdvisingSystem': true },
  ]);
});

// REQ-12: model transaction-local state so only a completed callback commits writes.
function removalState(t, failurePoint) {
  const original = {
    advisor: { _id: id, isActive: true, passwordHash: 'unchanged', advisorProfile: {
      isInAdvisingSystem: true, addedAt: new Date('2026-09-01'), removedAt: new Date('2026-08-01'),
    } },
    students: [
      { assignedAdvisor: id, advisorHistory: [{ advisor: id, from: new Date('2026-09-02'), to: null }], major: 'CS' },
      { assignedAdvisor: id, advisorHistory: [], major: 'DMET' },
    ],
  };
  let committed = structuredClone(original);
  let staged;
  const session = {};
  const stages = [];
  t.mock.method(User.db, 'transaction', async (callback) => {
    staged = structuredClone(committed);
    const result = await callback(session);
    if (failurePoint === 'commit') throw new Error('commit failed');
    committed = structuredClone(staged);
    stages.push('commit');
    return result;
  });
  t.mock.method(User, 'findOneAndUpdate', (_filter, update, options) => ({
    select: async () => {
      assert.equal(options.session, session);
      staged.advisor.advisorProfile.isInAdvisingSystem = false;
      staged.advisor.advisorProfile.removedAt = update.$set['advisorProfile.removedAt'];
      stages.push('membership');
      return staged.advisor;
    },
  }));
  t.mock.method(User, 'updateMany', async (_filter, update, options) => {
    assert.equal(options.session, session);
    if (update.$push) {
      staged.students[1].advisorHistory.push(update.$push['studentProfile.advisorHistory']);
      stages.push('legacy history');
      return { modifiedCount: 1 };
    }
    if (failurePoint === 'after legacy' || failurePoint === 'no compensation') {
      throw new Error('student write failed');
    }
    for (const student of staged.students) {
      student.assignedAdvisor = null;
      for (const entry of student.advisorHistory) {
        if (entry.to === null) entry.to = update.$set['studentProfile.advisorHistory.$[open].to'];
      }
      stages.push('unassigned');
      if (failurePoint === 'after first student') throw new Error('student write failed');
    }
    return { modifiedCount: 2 };
  });
  const compensation = t.mock.method(User, 'updateOne', async () => {
    throw new Error('compensation must never run');
  });
  return { original, current: () => committed, stages, compensation };
}

for (const [name, failurePoint] of [
  ['TEST 1: failure after legacy history write restores exact original documents', 'after legacy'],
  ['TEST 2: failure after partial unassignment restores every student', 'after first student'],
  ['TEST 3: student failure aborts without a compensating membership write', 'no compensation'],
]) {
  test('REQ-12 ' + name, async (t) => {
    const fixture = removalState(t, failurePoint);
    await assert.rejects(removeAdvisor(id), /student write failed/);
    assert.deepEqual(fixture.current(), fixture.original);
    assert.ok(fixture.stages.includes('legacy history'));
    if (failurePoint === 'after first student') assert.ok(fixture.stages.includes('unassigned'));
    assert.equal(fixture.compensation.mock.callCount(), 0);
  });
}

test('REQ-12 successful transaction preserves unrelated fields and closes both history forms', async (t) => {
  const fixture = removalState(t);
  const result = await removeAdvisor(id);
  const state = fixture.current();
  assert.equal(state.advisor.advisorProfile.isInAdvisingSystem, false);
  assert.ok(state.advisor.advisorProfile.removedAt instanceof Date);
  const at = state.advisor.advisorProfile.removedAt;
  assert.deepEqual(result, state.advisor);
  for (let i = 0; i < state.students.length; i++) {
    assert.equal(state.students[i].assignedAdvisor, null);
    assert.equal(state.students[i].advisorHistory.length, 1);
    assert.deepEqual(state.students[i].advisorHistory[0].to, at);
    assert.equal(state.students[i].major, fixture.original.students[i].major);
  }
  assert.equal(state.students[1].advisorHistory[0].from, null);
  assert.deepEqual(state.students[0].advisorHistory[0].from, fixture.original.students[0].advisorHistory[0].from);
  assert.equal(state.advisor.passwordHash, fixture.original.advisor.passwordHash);
  assert.equal(state.advisor.isActive, true);
  assert.deepEqual(state.advisor.advisorProfile.addedAt, fixture.original.advisor.advisorProfile.addedAt);
  assert.equal(fixture.compensation.mock.callCount(), 0);
});
