import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';
import { removeAdvisor } from '../services/advisor.service.js';

// REQ-12: verify actual MongoDB rollback after writes, not just rejected promises.
test('Advisor removal rolls back membership and student history together', databaseOptions, async (t) => {
  await startTestEnvironment(t, { empty: true });
  const { User } = models;
  for (const failure of ['after legacy', 'after first student', 'no compensation']) {
    await t.test(failure, async (subtest) => {
      await User.deleteMany({});
      const advisor = await User.create({
        fullName: 'Rollback advisor', email: 'rollback@guc.edu.eg', role: 'ADVISOR',
        passwordHash: 'test-only-hash', advisorProfile: {
          isInAdvisingSystem: true, addedAt: new Date('2026-09-01'),
          removedAt: new Date('2026-08-01'),
        },
      });
      const students = await User.create([0, 1].map((index) => ({
        fullName: `Rollback student ${index}`, email: `rollback${index}@student.guc.edu.eg`,
        role: 'STUDENT', passwordHash: 'test-only-hash', studentProfile: {
          studentId: `65-${7101 + index}`, studentType: 'ADVISING', major: 'CS',
          currentSemester: 5, assignedAdvisor: advisor._id,
          advisorHistory: index === 0 ? [{ advisor: advisor._id, from: null, to: null }] : [],
        },
      })));
      const read = () => User.find({}).sort({ _id: 1 }).lean();
      const before = await read();
      const originalUpdateMany = User.updateMany.bind(User);
      subtest.mock.method(User, 'updateMany', async (filter, update, options) => {
        assert.ok(options.session);
        if (update.$push) return originalUpdateMany(filter, update, options);
        if (failure === 'after first student') {
          await originalUpdateMany({ ...filter, _id: students[0]._id }, update, options);
        }
        throw new Error('Injected student failure');
      });
      const compensation = subtest.mock.method(User, 'updateOne', () => {
        throw new Error('Compensation must not run');
      });
      await assert.rejects(removeAdvisor(advisor._id), /Injected student failure/);
      assert.deepEqual(await read(), before);
      assert.equal(compensation.mock.callCount(), 0);
    });
  }
});
