import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

// In-memory accounts only: no database connection or email delivery is performed.
process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '';
process.env.EMAIL_OVERRIDE_TO = '';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req12-tests-unused';
process.env.JWT_SECRET = 'req12-test-only-secret-with-at-least-32-characters';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AdvisorEmail } = await import('../models/AdvisorEmail.js');
const { signToken } = await import('../utils/token.js');

test('REQ-12 HTTP removal preserves accounts and supports REQ-11 adding back', async (t) => {
  t.mock.method(AdvisorEmail, 'create', async (email) => email);
  t.mock.method(console, 'info', () => {});
  const accounts = ['COORDINATOR', 'ADMIN', 'ADVISOR', 'STUDENT'].map((role, index) =>
    User.hydrate({
      _id: `00000000000000000000002${index + 1}`,
      fullName: `${role} Demo`,
      email: role === 'STUDENT' ? 'student@student.guc.edu.eg' : `${role.toLowerCase()}@guc.edu.eg`,
      role,
      isActive: true,
      sessionVersion: 0,
      passwordHash: 'never-return-this',
      resetOtpHash: 'never-return-otp',
      ...(role === 'ADVISOR' && {
        advisorProfile: {
          isInAdvisingSystem: true,
          addedAt: new Date('2026-09-01T00:00:00Z'),
          removedAt: null,
        },
      }),
      ...(role === 'STUDENT' && {
        studentProfile: {
          studentId: '64-12345',
          studentType: 'ADVISING',
          major: 'CS',
          currentSemester: 5,
          assignedAdvisor: '000000000000000000000023',
          workflowStatus: 'DRAFT',
        },
      }),
    }),
  );
  const [coordinator, admin, advisor, student] = accounts;
  const byId = (id) => accounts.find((account) => String(account._id) === String(id));
  t.mock.method(User, 'findById', (id) => Promise.resolve(byId(id)));
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () =>
      accounts.find(
        (account) =>
          (!filter.role || account.role === filter.role) &&
          (!filter.email || account.email === filter.email) &&
          (!filter._id || String(account._id) === String(filter._id)),
      ) ?? null,
  }));
  t.mock.method(User.prototype, 'comparePassword', async () => true);
  const write = t.mock.method(User, 'findOneAndUpdate', (filter, update) => {
    const target = byId(filter._id);
    const isRemoval = filter['advisorProfile.isInAdvisingSystem'] === true;
    const member = target?.advisorProfile?.isInAdvisingSystem === true;
    if (!target || target.role !== filter.role || member !== isRemoval) {
      return { select: async () => null };
    }
    target.set(update.$set);
    return { select: async () => target };
  });
  const members = () => accounts.filter((account) => account.advisorProfile?.isInAdvisingSystem);
  t.mock.method(User, 'find', () => {
    const cursor = {
      sort: () => cursor,
      skip: () => cursor,
      limit: () => cursor,
      select: async () => members(),
    };
    return cursor;
  });
  t.mock.method(User, 'countDocuments', async () => members().length);
  const deleteAccount = t.mock.method(User, 'deleteOne', async () => {
    throw new Error('REQ-12 must not delete accounts');
  });

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, actor = coordinator, method = 'GET', body) {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(actor && { cookie: `token=${signToken(actor)}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  await t.test('anonymous and every non-Coordinator role are blocked', async () => {
    for (const actor of [null, admin, advisor, student]) {
      const response = await request(`/advisors/${advisor._id}/remove`, actor, 'POST', {});
      assert.equal(response.status, actor ? 403 : 401);
    }
    assert.equal(write.mock.callCount(), 0);
  });
  await t.test(
    'malformed IDs, extra fields, and wrong-role or missing accounts are rejected',
    async () => {
      assert.equal(
        (await request('/advisors/invalid/remove', coordinator, 'POST', {})).status,
        400,
      );
      assert.equal(
        (await request(`/advisors/${advisor._id}/remove`, coordinator, 'POST', { isActive: false }))
          .status,
        400,
      );
      assert.equal(
        (await request(`/advisors/${student._id}/remove`, coordinator, 'POST', {})).status,
        404,
      );
      assert.equal(
        (await request('/advisors/000000000000000000000099/remove', coordinator, 'POST', {}))
          .status,
        404,
      );
    },
  );
  await t.test('email lookup does not remove the advisor', async () => {
    const response = await request('/advisors/lookup?email=advisor%40guc.edu.eg');
    assert.equal(response.status, 200);
    const { data } = await response.json();
    assert.equal(data.fullName, advisor.fullName);
    assert.equal(data.advisorProfile.isInAdvisingSystem, true);
  });
  await t.test(
    'removal preserves identity, addedAt, credentials, and student assignments',
    async () => {
      const studentBefore = student.toObject();
      const addedAt = advisor.advisorProfile.addedAt.toISOString();
      const response = await request(`/advisors/${advisor._id}/remove`, coordinator, 'POST', {});
      assert.equal(response.status, 200);
      const { data } = await response.json();
      assert.equal(data._id, String(advisor._id));
      assert.equal(data.advisorProfile.isInAdvisingSystem, false);
      assert.ok(data.advisorProfile.removedAt);
      assert.equal(data.advisorProfile.addedAt, addedAt);
      assert.equal(data.isActive, true);
      assert.equal('passwordHash' in data, false);
      assert.equal('resetOtpHash' in data, false);
      assert.equal(advisor.passwordHash, 'never-return-this');
      assert.deepEqual(student.toObject(), studentBefore);
      assert.equal(accounts.length, 4);
      assert.equal(deleteAccount.mock.callCount(), 0);
      const list = await request('/advisors');
      assert.equal(list.status, 200);
      assert.equal((await list.json()).meta.total, 0);
      const lookup = await request('/advisors/lookup?email=advisor%40guc.edu.eg');
      assert.equal(lookup.status, 200);
      assert.equal((await lookup.json()).data.advisorProfile.isInAdvisingSystem, false);
    },
  );
  await t.test(
    'removal is separate from deactivation and does not block active login',
    async () => {
      const response = await request('/auth/login', null, 'POST', {
        email: advisor.email,
        password: 'existing-password',
      });
      assert.equal(response.status, 200);
    },
  );
  await t.test('repeat removal preserves removedAt; REQ-11 can add back', async () => {
    const removedAt = advisor.advisorProfile.removedAt.toISOString();
    const response = await request(`/advisors/${advisor._id}/remove`, coordinator, 'POST', {});
    assert.equal(response.status, 409);
    assert.equal(advisor.advisorProfile.removedAt.toISOString(), removedAt);
    const addBack = await request(`/advisors/${advisor._id}/add`, coordinator, 'POST', {});
    assert.equal(addBack.status, 200);
    const { data } = await addBack.json();
    assert.equal(data.advisorProfile.isInAdvisingSystem, true);
    assert.equal(data.advisorProfile.removedAt, removedAt);
  });
});
