import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req14-tests-unused';
process.env.JWT_SECRET = 'req14-test-only-secret-with-at-least-32-characters';
const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { NotificationDelivery } = await import('../models/NotificationDelivery.js');
const { signToken } = await import('../utils/token.js');

test('REQ-14/15 assignment and own-profile HTTP flow without a live database', async (t) => {
  t.mock.method(NotificationDelivery, 'updateOne', async () => ({ upsertedCount: 1 }));
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
  t.mock.method(User, 'updateOne', async () => ({ matchedCount: 1 }));

  const roles = ['COORDINATOR', 'ADMIN', 'ADVISOR', 'ADVISOR', 'STUDENT', 'STUDENT'];
  const accounts = roles.map((role, index) => ({
    _id: `00000000000000000000000${index + 1}`,
    role,
    fullName: `Account ${index + 1}`,
    email: `account${index + 1}@${role === 'STUDENT' ? 'student.' : ''}guc.edu.eg`,
    isActive: true,
    sessionVersion: 0,
    passwordHash: 'must-not-return',
    ...(role === 'ADVISOR' && { advisorProfile: { isInAdvisingSystem: true } }),
    ...(role === 'STUDENT' && {
      studentProfile: {
        studentType: index === 4 ? 'ADVISING' : 'NORMAL',
        assignedAdvisor: null,
        workflowStatus: 'DRAFT',
        walletBalance: 100,
        gpa: 2.5,
      },
    }),
  }));
  const [coordinator, admin, advisor, replacement, student, normal] = accounts;
  const byId = (id) => accounts.find((item) => item._id === String(id));
  t.mock.method(User, 'findById', (id) => {
    const result = Promise.resolve(byId(id));
    result.populate = async () => {
      const copy = structuredClone(byId(id));
      if (copy?.studentProfile)
        copy.studentProfile.assignedAdvisor = byId(copy.studentProfile.assignedAdvisor) ?? null;
      return copy;
    };
    return result;
  });
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () => {
      const account = byId(filter._id);
      return account?.role === filter.role ? account : null;
    },
  }));
  const write = t.mock.method(User, 'findOneAndUpdate', (filter, update) => ({
    select: async (projection) => {
      assert.equal(projection, '_id');
      const target = byId(filter._id);
      assert.equal(filter['studentProfile.assignedAdvisor'], target.studentProfile.assignedAdvisor);
      if (target.studentProfile.advisorHistory?.length) {
        assert.deepEqual(
          filter['studentProfile.advisorHistory'],
          target.studentProfile.advisorHistory,
        );
      } else {
        assert.deepEqual(filter.$or, [
          { 'studentProfile.advisorHistory': { $exists: false } },
          { 'studentProfile.advisorHistory': [] },
        ]);
      }
      target.studentProfile.assignedAdvisor = update.$set['studentProfile.assignedAdvisor'];
      target.studentProfile.advisorHistory = update.$set['studentProfile.advisorHistory'];
      return { _id: target._id };
    },
  }));
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(path, actor, body) {
    return fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(actor && { cookie: `token=${signToken(actor)}` }),
        ...(body && { 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  }
  const path = `/students/${student._id}/assign-advisor`;
  await t.test(
    'only Coordinator can assign, with authentication and strict validation',
    async () => {
      for (const actor of [null, admin, advisor, student]) {
        assert.equal(
          (await request(path, actor, { advisorId: advisor._id })).status,
          actor ? 403 : 401,
        );
      }
      for (const body of [
        {},
        { advisorId: 'bad' },
        { advisorId: advisor._id, workflowStatus: 'PROCESSED' },
      ]) {
        assert.equal((await request(path, coordinator, body)).status, 400);
      }
      assert.equal(write.mock.callCount(), 0);
    },
  );
  await t.test(
    'normal students, wrong roles, missing and removed advisors cannot be assigned',
    async () => {
      assert.equal(
        (
          await request(`/students/${normal._id}/assign-advisor`, coordinator, {
            advisorId: advisor._id,
          })
        ).status,
        409,
      );
      assert.equal((await request(path, coordinator, { advisorId: admin._id })).status, 404);
      assert.equal(
        (
          await request('/students/000000000000000000000099/assign-advisor', coordinator, {
            advisorId: advisor._id,
          })
        ).status,
        404,
      );
      advisor.advisorProfile.isInAdvisingSystem = false;
      assert.equal((await request(path, coordinator, { advisorId: advisor._id })).status, 409);
      advisor.advisorProfile.isInAdvisingSystem = true;
      assert.equal(write.mock.callCount(), 0);
    },
  );
  await t.test(
    'assign and reassign preserve history and appear in the student own profile',
    async () => {
      const original = structuredClone(accounts);
      for (const chosen of [advisor, replacement]) {
        const response = await request(path, coordinator, { advisorId: chosen._id });
        assert.equal(response.status, 200);
        assert.deepEqual((await response.json()).data, { _id: student._id });
        const profile = await request('/users/me', student);
        assert.equal(profile.status, 200);
        const result = (await profile.json()).data;
        assert.deepEqual(result.studentProfile.assignedAdvisor, {
          fullName: chosen.fullName,
          email: chosen.email,
        });
        assert.equal(result.passwordHash, undefined);
      }
      const expected = structuredClone(original);
      expected[4].studentProfile.assignedAdvisor = replacement._id;
      expected[4].studentProfile.advisorHistory = student.studentProfile.advisorHistory;
      assert.deepEqual(accounts, expected);
      const duplicate = await request(path, coordinator, { advisorId: replacement._id });
      assert.equal(duplicate.status, 409);
      assert.match((await duplicate.json()).message, /already assigned/i);
      assert.equal(write.mock.callCount(), 2);
      assert.deepEqual(write.mock.calls[0].arguments[2], {
        returnDocument: 'after',
        runValidators: true,
        session: {},
      });
    },
  );
  await t.test(
    'normal student profile remains unchanged and own-profile does not expose another user',
    async () => {
      const result = (await (await request('/users/me', normal)).json()).data;
      assert.equal(result._id, normal._id);
      assert.equal(result.studentProfile.assignedAdvisor, undefined);
      assert.equal((await request(`/users/${student._id}`, normal)).status, 403);
    },
  );
});
