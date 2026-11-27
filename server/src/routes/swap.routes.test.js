import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'swap-routes-test-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('REQ-35, REQ-37 and REQ-39 endpoints enforce Normal Student auth and strict input', async (t) => {
  const normal = {
    _id: '000000000000000000000001',
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentType: 'NORMAL' },
  };
  const advising = {
    ...normal,
    _id: '000000000000000000000002',
    studentProfile: { studentType: 'ADVISING' },
  };
  const admin = { ...normal, _id: '000000000000000000000003', role: 'ADMIN' };
  const actors = [normal, advising, admin];
  t.mock.method(User, 'findById', async (id) => actors.find((actor) => actor._id === String(id)));
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function request(path, { actor, method = 'POST', body } = {}) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/swaps${path}`, {
      method,
      headers: {
        ...(actor && { cookie: `token=${signToken(actor)}` }),
        ...(body && { 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json() };
  }

  assert.equal(
    (await request('/', { body: { desiredGroupIds: ['64a1b2c3d4e5f67890123456'] } })).status,
    401,
  );
  assert.equal(
    (
      await request('/', {
        actor: advising,
        body: { desiredGroupIds: ['64a1b2c3d4e5f67890123456'] },
      })
    ).status,
    403,
  );
  assert.equal(
    (await request('/', { actor: admin, body: { desiredGroupIds: ['64a1b2c3d4e5f67890123456'] } }))
      .status,
    403,
  );
  assert.equal(
    (
      await request('/', {
        actor: normal,
        body: { desiredGroupIds: ['64a1b2c3d4e5f67890123456'], requester: 'injected' },
      })
    ).status,
    400,
  );
  assert.equal((await request('/not-an-id/withdraw', { actor: normal })).status, 400);
  assert.equal((await request('/not-an-id/withdraw', { actor: admin })).status, 403);
  assert.equal((await request('/eligible', { method: 'GET' })).status, 401);
  assert.equal((await request('/eligible', { actor: advising, method: 'GET' })).status, 403);
  assert.equal((await request('/eligible', { actor: admin, method: 'GET' })).status, 403);
  assert.equal((await request('/not-an-id/complete', { actor: normal })).status, 400);
  assert.equal((await request('/not-an-id/complete', { actor: admin })).status, 403);
  assert.equal((await request('/not-an-id/complete')).status, 401);
});
