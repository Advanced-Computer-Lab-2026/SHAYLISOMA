import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

// Isolated HTTP tests use in-memory accounts and never connect to the configured database.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req10-tests-unused';
process.env.JWT_SECRET = 'req10-test-only-secret-with-at-least-32-characters';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('REQ-10 HTTP permissions, history preservation, and existing auth/profile routes', async (t) => {
  const accounts = new Map();
  for (const [index, role] of ['ADMIN', 'COORDINATOR', 'ADVISOR', 'STUDENT'].entries()) {
    const account = User.hydrate({
      _id: `00000000000000000000000${index + 1}`,
      fullName: `${role} Demo`,
      email: role === 'STUDENT' ? 'student@student.guc.edu.eg' : `${role.toLowerCase()}@guc.edu.eg`,
      role,
      isActive: true,
      passwordHash: 'never-return-this',
      resetOtpHash: 'never-return-otp',
      sessionVersion: 0,
      ...(role === 'STUDENT' && {
        studentProfile: {
          studentId: '64-12345',
          studentType: 'ADVISING',
          major: 'CS',
          currentSemester: 5,
          walletBalance: 100,
          workflowStatus: 'DRAFT',
        },
      }),
      ...(role === 'ADVISOR' && { advisorProfile: { isInAdvisingSystem: true } }),
    });
    accounts.set(String(account._id), account);
  }
  const [admin, coordinator, advisor, student] = [...accounts.values()];
  // Return an actual Promise so requireAuth can await it, with Mongoose chain methods attached.
  t.mock.method(User, 'findById', (id) =>
    Object.assign(Promise.resolve(accounts.get(String(id)) ?? null), {
      select: async () => accounts.get(String(id)) ?? null,
      populate: async () => accounts.get(String(id)) ?? null,
    }),
  );
  t.mock.method(User, 'findOne', ({ email }) => ({
    select: async () => [...accounts.values()].find((account) => account.email === email),
  }));
  t.mock.method(User.prototype, 'comparePassword', async () => true);
  const write = t.mock.method(User, 'findOneAndUpdate', (filter, update) => {
    const account = accounts.get(String(filter._id));
    if (account) account.isActive = update.$set.isActive;
    return { select: async () => account ?? null };
  });

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
  async function request(path, account, method = 'GET', body) {
    return fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(account && { cookie: `token=${signToken(account)}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  }

  await t.test('anonymous and non-Administrators cannot change accounts', async () => {
    for (const actor of [null, coordinator, advisor, student]) {
      for (const action of ['activate', 'deactivate']) {
        const response = await request(`/users/${student._id}/${action}`, actor, 'POST', {});
        assert.equal(response.status, actor ? 403 : 401);
      }
    }
    assert.equal(write.mock.callCount(), 0);
  });

  await t.test('invalid ids, unknown accounts, and injected fields are rejected', async () => {
    assert.equal((await request('/users/invalid/deactivate', admin, 'POST', {})).status, 400);
    assert.equal(
      (await request(`/users/${student._id}/deactivate`, admin, 'POST', { role: 'ADMIN' })).status,
      400,
    );
    assert.equal(
      (await request('/users/000000000000000000000099/deactivate', admin, 'POST', {})).status,
      404,
    );
  });

  await t.test('REQ-4 own-profile route remains available to every active role', async () => {
    for (const account of accounts.values()) {
      const response = await request('/users/me', account);
      assert.equal(response.status, 200);
      assert.equal((await response.json()).data.email, account.email);
    }
  });

  await t.test(
    'deactivation preserves profile and stops login and an existing session',
    async () => {
      const originalProfile = student.studentProfile.toObject();
      const oldCookie = `token=${signToken(student)}`;
      const response = await request(`/users/${student._id}/deactivate`, admin, 'POST', {});
      assert.equal(response.status, 200);
      const result = await response.json();
      assert.equal(result.data.isActive, false);
      assert.equal('passwordHash' in result.data, false);
      assert.equal('resetOtpHash' in result.data, false);
      assert.deepEqual(student.studentProfile.toObject(), originalProfile);
      assert.equal(accounts.has(String(student._id)), true);
      const session = await fetch(`${baseUrl}/users/me`, { headers: { cookie: oldCookie } });
      assert.equal(session.status, 401);
      assert.match(session.headers.get('set-cookie'), /token=;/);
      const login = await request('/auth/login', null, 'POST', {
        email: student.email,
        password: 'existing-password',
      });
      assert.equal(login.status, 403);
      assert.equal(
        (await request(`/users/${student._id}/activate`, admin, 'POST', {})).status,
        200,
      );
      assert.deepEqual(student.studentProfile.toObject(), originalProfile);
      const activeLogin = await request('/auth/login', null, 'POST', {
        email: student.email,
        password: 'existing-password',
      });
      assert.equal(activeLogin.status, 200);
      assert.match(activeLogin.headers.get('set-cookie'), /HttpOnly/i);
    },
  );

  await t.test(
    'all role accounts can be changed; self-deactivation clears the cookie',
    async () => {
      for (const account of [coordinator, advisor]) {
        assert.equal(
          (await request(`/users/${account._id}/deactivate`, admin, 'POST', {})).status,
          200,
        );
        assert.equal(
          (await request(`/users/${account._id}/activate`, admin, 'POST', {})).status,
          200,
        );
      }
      const response = await request(`/users/${admin._id}/deactivate`, admin, 'POST', {});
      assert.equal(response.status, 200);
      assert.match(response.headers.get('set-cookie'), /token=;/);
    },
  );
});
