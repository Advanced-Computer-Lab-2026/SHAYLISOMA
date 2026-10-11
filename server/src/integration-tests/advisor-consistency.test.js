import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseOptions, models, startTestEnvironment } from './helpers/test-environment.js';
import { assignAdvisor } from '../services/advisorAssignment.service.js';
import { removeAdvisor } from '../services/advisor.service.js';
import { setAccountActive } from '../services/user.service.js';

// REQ-10/12/14: isolated replica-set tests; never use the application's seeded database.
test('Advisor deactivation rollback and concurrent assignment/removal', databaseOptions, async (t) => {
  await startTestEnvironment(t, { empty: true });
  const { User } = models;
  async function fixture(assigned = true) {
    await User.deleteMany({});
    const advisor = await User.create({ fullName: 'Consistency advisor', role: 'ADVISOR',
      email: 'consistency@guc.edu.eg', passwordHash: 'test-only-hash',
      advisorProfile: { isInAdvisingSystem: true, removedAt: new Date('2026-08-01') },
    });
    const students = await User.create([0, 1].map((i) => ({
      fullName: `Consistency student ${i}`, email: `consistency${i}@student.guc.edu.eg`,
      role: 'STUDENT', passwordHash: 'test-only-hash', studentProfile: {
        studentType: 'ADVISING', studentId: `65-${8101 + i}`, major: 'CS', currentSemester: 5,
        assignedAdvisor: assigned ? advisor._id : null,
        advisorHistory: assigned && !i ? [{ advisor: advisor._id, from: null, to: null }] : [],
      },
    })));
    return { advisor, students };
  }
  for (const partial of [false, true]) {
    await t.test(`deactivation aborts after ${partial ? 'partial unassignment' : 'legacy history'}`, async (subtest) => {
      const { advisor, students } = await fixture();
      const before = await User.find({}).sort({ _id: 1 }).lean();
      const updateMany = User.updateMany.bind(User);
      subtest.mock.method(User, 'updateMany', async (filter, update, options) => {
        assert.ok(options.session);
        if (update.$push) return updateMany(filter, update, options);
        if (partial) await updateMany({ ...filter, _id: students[0]._id }, update, options);
        throw new Error('Injected cleanup failure');
      });
      await assert.rejects(setAccountActive(advisor._id, false), /Injected cleanup failure/);
      assert.deepEqual(await User.find({}).sort({ _id: 1 }).lean(), before);
    });
  }
  await t.test('removal commits before an already-started assignment guard', async (subtest) => {
    const { advisor, students } = await fixture(false);
    let signal;
    let release;
    const reached = new Promise((resolve) => { signal = resolve; });
    const resume = new Promise((resolve) => { release = resolve; });
    const updateOne = User.updateOne.bind(User);
    let paused = false;
    subtest.mock.method(User, 'updateOne', async (filter, update, options) => {
      if (update.$inc?.__v && !paused) {
        paused = true;
        signal();
        await resume;
      }
      return updateOne(filter, update, options);
    });
    const assignment = assignAdvisor(students[0]._id, advisor._id);
    const result = assignment.then(() => 'assigned', (error) => error);
    await reached;
    try { await removeAdvisor(advisor._id); } finally { release(); }
    assert.equal((await result).status, 409);
    assert.equal(await User.countDocuments({ 'studentProfile.assignedAdvisor': advisor._id }), 0);
  });
  await t.test('assignment first and repeated concurrent attempts preserve the invariant', async () => {
    for (let attempt = 0; attempt < 10; attempt++) {
      const { advisor, students } = await fixture(false);
      if (!attempt) {
        await assignAdvisor(students[0]._id, advisor._id);
        await removeAdvisor(advisor._id);
      } else {
        const results = await Promise.allSettled([
          assignAdvisor(students[0]._id, advisor._id), removeAdvisor(advisor._id),
        ]);
        assert.equal(results[1].status, 'fulfilled');
        if (results[0].status === 'rejected') assert.equal(results[0].reason.status, 409);
      }
      const current = await User.findById(advisor._id);
      assert.equal(current.advisorProfile.isInAdvisingSystem, false);
      assert.equal(await User.countDocuments({ 'studentProfile.assignedAdvisor': advisor._id }), 0);
    }
  });
});
