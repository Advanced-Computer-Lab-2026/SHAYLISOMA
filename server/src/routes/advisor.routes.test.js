import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

// No live database or SMTP access: this test uses in-memory accounts only.
process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '';
process.env.EMAIL_OVERRIDE_TO = '';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req11-tests-unused';
process.env.JWT_SECRET = 'req11-test-only-secret-with-at-least-32-characters';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AdvisorEmail } = await import('../models/AdvisorEmail.js');
const { signToken } = await import('../utils/token.js');

test('REQ-11 Coordinator lookup and add through the real HTTP routes', async (t) => {
  t.mock.method(AdvisorEmail, 'create', async (email) => email);
  t.mock.method(console, 'info', () => {});
  const accounts = ['COORDINATOR', 'ADMIN', 'ADVISOR', 'STUDENT'].map((role, index) =>
    User.hydrate({
      _id: `00000000000000000000001${index + 1}`,
      fullName: `${role} Demo`,
      email: role === 'STUDENT' ? 'student@student.guc.edu.eg' : `${role.toLowerCase()}@guc.edu.eg`,
      role,
      isActive: true,
      sessionVersion: 0,
      passwordHash: 'must-not-return',
      resetOtpHash: 'must-not-return-otp',
      ...(role === 'ADVISOR' && {
        advisorProfile: {
          isInAdvisingSystem: false,
          addedAt: null,
          removedAt: new Date('2026-09-01T00:00:00Z'),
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
          account.role === filter.role &&
          (!filter.email || account.email === filter.email) &&
          (!filter._id || String(account._id) === String(filter._id)),
      ) ?? null,
  }));
  const write = t.mock.method(User, 'findOneAndUpdate', (filter, update) => {
    const target = byId(filter._id);
    if (
      !target ||
      target.role !== filter.role ||
      target.advisorProfile?.isInAdvisingSystem === true
    ) {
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

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/advisors`;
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

  await t.test('only Coordinators can list, look up, or add advisors', async () => {
    for (const actor of [null, admin, advisor, student]) {
      assert.equal((await request('/', actor)).status, actor ? 403 : 401);
      assert.equal(
        (await request('/lookup?email=advisor%40guc.edu.eg', actor)).status,
        actor ? 403 : 401,
      );
      assert.equal(
        (await request(`/${advisor._id}/add`, actor, 'POST', {})).status,
        actor ? 403 : 401,
      );
    }
    assert.equal(write.mock.callCount(), 0);
  });

  await t.test(
    'invalid emails, wrong-role accounts, and injected fields are rejected',
    async () => {
      for (const email of ['invalid', 'student@student.guc.edu.eg']) {
        assert.equal((await request(`/lookup?email=${encodeURIComponent(email)}`)).status, 400);
      }
      assert.equal((await request('/lookup?email=admin%40guc.edu.eg')).status, 404);
      assert.equal((await request('/lookup?email=missing%40guc.edu.eg')).status, 404);
      assert.equal((await request('/invalid/add', coordinator, 'POST', {})).status, 400);
      assert.equal(
        (await request(`/${advisor._id}/add`, coordinator, 'POST', { isActive: true })).status,
        400,
      );
      assert.equal((await request(`/${student._id}/add`, coordinator, 'POST', {})).status, 404);
    },
  );

  await t.test(
    'lookup displays the existing full name without writing or returning secrets',
    async () => {
      const callsBefore = write.mock.callCount();
      const response = await request('/lookup?email=%20ADVISOR%40GUC.EDU.EG%20');
      assert.equal(response.status, 200);
      const { data } = await response.json();
      assert.equal(data.fullName, advisor.fullName);
      assert.equal(data.email, advisor.email);
      assert.equal(data.advisorProfile.isInAdvisingSystem, false);
      assert.equal('passwordHash' in data, false);
      assert.equal('resetOtpHash' in data, false);
      assert.equal(write.mock.callCount(), callsBefore);
    },
  );

  await t.test(
    'adding membership preserves removedAt, activation, and account identity',
    async () => {
      const originalRemoval = advisor.advisorProfile.removedAt.toISOString();
      const originalId = String(advisor._id);
      const response = await request(`/${advisor._id}/add`, coordinator, 'POST', {});
      assert.equal(response.status, 200);
      const { data } = await response.json();
      assert.equal(data.advisorProfile.isInAdvisingSystem, true);
      assert.ok(data.advisorProfile.addedAt);
      assert.equal(data.advisorProfile.removedAt, originalRemoval);
      assert.equal(data.isActive, true);
      assert.equal(data._id, originalId);
      const list = await request('/');
      assert.equal(list.status, 200);
      const result = await list.json();
      assert.equal(result.meta.total, 1);
      assert.equal(result.data[0]._id, originalId);
    },
  );

  await t.test('duplicate adds return 409 and leave the first addedAt unchanged', async () => {
    const date = advisor.advisorProfile.addedAt.toISOString();
    const response = await request(`/${advisor._id}/add`, coordinator, 'POST', {});
    assert.equal(response.status, 409);
    assert.equal(advisor.advisorProfile.addedAt.toISOString(), date);
  });
});
