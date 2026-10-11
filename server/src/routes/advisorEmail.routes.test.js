import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.SMTP_HOST = '';
process.env.EMAIL_OVERRIDE_TO = '';
process.env.MONGO_URI = 'mongodb://127.0.0.1/inbox-tests-unused';
process.env.JWT_SECRET = 'inbox-test-only-secret-with-at-least-32-characters';
const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AdvisorEmail } = await import('../models/AdvisorEmail.js');
const { Notification } = await import('../models/Notification.js');
const { signToken } = await import('../utils/token.js');

test('REQ-13 received email inbox HTTP flow with in-memory persistence', async (t) => {
  t.mock.method(User.db, 'transaction', async (callback) => callback({}));
  t.mock.method(console, 'info', () => {});
  const accounts = ['COORDINATOR', 'ADVISOR', 'ADVISOR', 'ADMIN', 'STUDENT'].map((role, index) =>
    User.hydrate({
      _id: `00000000000000000000000${index + 1}`,
      fullName: `Demo ${index}`,
      email: `demo${index}@${role === 'STUDENT' ? 'student.' : ''}guc.edu.eg`,
      role,
      isActive: true,
      sessionVersion: 0,
      ...(role === 'ADVISOR' && { advisorProfile: { isInAdvisingSystem: false } }),
    }),
  );
  const [coordinator, advisor, otherAdvisor, admin, student] = accounts;
  const byId = (id) => accounts.find((item) => String(item._id) === String(id));
  const copies = [];
  const notificationWrites = t.mock.method(Notification, 'create', async () => {
    throw new Error('Inbox must not use Notifications');
  });
  t.mock.method(User, 'findById', (id) => Promise.resolve(byId(id)));
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () => {
      const account = byId(filter._id);
      return account?.role === filter.role ? account : null;
    },
  }));
  t.mock.method(User, 'findOneAndUpdate', (filter, update) => ({
    select: async () => {
      const target = byId(filter._id);
      const member = target?.advisorProfile?.isInAdvisingSystem;
      const expected = filter['advisorProfile.isInAdvisingSystem'];
      if (!target || target.role !== filter.role || (expected === true ? !member : member))
        return null;
      target.set(update.$set);
      return target;
    },
  }));
  // REQ-12: removal unassigns the advisor's students; no student here is assigned to them
  const unassign = t.mock.method(User, 'updateMany', async () => ({ modifiedCount: 0 }));
  t.mock.method(AdvisorEmail, 'create', async (input) => {
    const copy = {
      ...input,
      _id: (copies.length + 20).toString(16).padStart(24, '0'),
      createdAt: new Date().toISOString(),
    };
    copies.push(copy);
    return copy;
  });
  t.mock.method(AdvisorEmail, 'find', (filter) => {
    let skip = 0;
    let limit = 20;
    const cursor = {
      sort: () => cursor,
      skip: (value) => {
        skip = value;
        return cursor;
      },
      limit: (value) => {
        limit = value;
        return cursor;
      },
      select: async () =>
        copies
          .filter((item) => String(item.advisor) === String(filter.advisor))
          .toReversed()
          .slice(skip, skip + limit)
          .map(({ _id, subject, recipientEmail, createdAt }) => ({
            _id,
            subject,
            recipientEmail,
            createdAt,
          })),
    };
    return cursor;
  });
  t.mock.method(
    AdvisorEmail,
    'countDocuments',
    async (filter) =>
      copies.filter((item) => String(item.advisor) === String(filter.advisor)).length,
  );
  t.mock.method(AdvisorEmail, 'findOne', (filter) => ({
    select: async () =>
      copies.find(
        (item) => item._id === filter._id && String(item.advisor) === String(filter.advisor),
      ) ?? null,
  }));
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(path, actor = advisor, method = 'GET', body) {
    return fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method,
      headers: {
        ...(actor && { cookie: `token=${signToken(actor)}` }),
        ...(body && { 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  }
  await t.test('empty inbox, strict pagination and server role guards', async () => {
    const empty = await request('/advisor-emails');
    assert.equal(empty.status, 200);
    assert.deepEqual((await empty.json()).data, []);
    for (const actor of [null, coordinator, admin, student]) {
      assert.equal((await request('/advisor-emails', actor)).status, actor ? 403 : 401);
      assert.equal(
        (await request('/advisor-emails/000000000000000000000020', actor)).status,
        actor ? 403 : 401,
      );
    }
    assert.equal((await request('/advisor-emails?page=0')).status, 400);
    assert.equal((await request(`/advisor-emails?advisor=${otherAdvisor._id}`)).status, 400);
    assert.equal((await request('/advisor-emails/bad')).status, 400);
  });
  await t.test(
    'Coordinator add generates a stored email automatically even with no SMTP',
    async () => {
      const response = await request(`/advisors/${advisor._id}/add`, coordinator, 'POST', {});
      assert.equal(response.status, 200);
      assert.match((await response.json()).message, /Email sent to the Advisor Inbox/);
      const result = await (await request('/advisor-emails')).json();
      assert.equal(result.meta.total, 1);
      assert.match(result.data[0].subject, /added to/);
      assert.equal(result.data[0].recipientEmail, advisor.email);
      assert.equal(result.data[0].text, undefined);
      const detail = await (await request(`/advisor-emails/${copies[0]._id}`)).json();
      assert.match(detail.data.text, /added to/);
      assert.equal(detail.data.subject, copies[0].subject);
    },
  );
  await t.test('duplicate actions generate no additional email', async () => {
    assert.equal(
      (await request(`/advisors/${advisor._id}/add`, coordinator, 'POST', {})).status,
      409,
    );
    assert.equal(copies.length, 1);
  });
  await t.test(
    'removal generates email and active removed Advisor keeps inbox and earlier emails',
    async () => {
      assert.equal(
        (await request(`/advisors/${advisor._id}/remove`, coordinator, 'POST', {})).status,
        200,
      );
      assert.equal(advisor.isActive, true);
      assert.equal(advisor.advisorProfile.isInAdvisingSystem, false);
      assert.equal(unassign.mock.callCount(), 2);
      for (let refresh = 0; refresh < 2; refresh++) {
        const response = await request('/advisor-emails');
        assert.equal(response.status, 200);
        const result = await response.json();
        assert.equal(result.meta.total, 2);
        assert.match(result.data[0].subject, /removed from/);
        assert.match(result.data[1].subject, /added to/);
      }
      const detail = await (await request(`/advisor-emails/${copies[1]._id}`)).json();
      assert.match(detail.data.text, /removed from/);
      const page = await (await request('/advisor-emails?page=2&limit=1')).json();
      assert.equal(page.data.length, 1);
      assert.equal(page.meta.total, 2);
      assert.match(page.data[0].subject, /added to/);
    },
  );
  await t.test(
    'other Advisors cannot read the recipient inbox and REQ-5 receives no writes',
    async () => {
      assert.deepEqual((await (await request('/advisor-emails', otherAdvisor)).json()).data, []);
      assert.equal((await request(`/advisor-emails/${copies[0]._id}`, otherAdvisor)).status, 404);
      assert.equal(notificationWrites.mock.callCount(), 0);
      advisor.isActive = false;
      assert.equal((await request('/advisor-emails')).status, 401);
    },
  );
});
