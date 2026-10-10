import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

// Isolated tests: in-memory accounts, the configured database is never used.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req3-tests-unused';
process.env.JWT_SECRET = 'req3-test-only-secret-with-at-least-32-characters';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');
const { logout } = await import('./auth.service.js');

const id = '000000000000000000000001';

test('REQ-3 logout bumps sessionVersion only while the token is still current', async (t) => {
  const write = t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }));

  await logout(signToken({ _id: id, role: 'STUDENT', sessionVersion: 2 }));
  assert.deepEqual(write.mock.calls.at(-1).arguments, [
    { _id: id, sessionVersion: 2 },
    { $inc: { sessionVersion: 1 } },
  ]);

  // Accounts created before sessionVersion existed have no field: `null` matches them
  await logout(signToken({ _id: id, role: 'STUDENT' }));
  assert.deepEqual(write.mock.calls.at(-1).arguments[0], {
    _id: id,
    sessionVersion: { $in: [0, null] },
  });
});

test('REQ-3 logout without a usable token succeeds and changes nothing', async (t) => {
  const write = t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }));
  await logout(undefined);
  await logout(null);
  await logout('not-a-token');
  assert.equal(write.mock.callCount(), 0);
});

test('REQ-3 a token copied before logout is refused afterwards', async (t) => {
  const account = User.hydrate({
    _id: id,
    fullName: 'Student Demo',
    email: 'student@student.guc.edu.eg',
    role: 'STUDENT',
    isActive: true,
    sessionVersion: 0,
  });
  t.mock.method(User, 'findById', (lookup) => {
    const found = String(lookup) === id ? account : null;
    return Object.assign(Promise.resolve(found), { populate: async () => found });
  });
  t.mock.method(User, 'updateOne', async (filter, update) => {
    const current = account.sessionVersion ?? 0;
    const expected = filter.sessionVersion?.$in ? 0 : filter.sessionVersion;
    if (String(filter._id) !== id || current !== expected) return { modifiedCount: 0 };
    account.sessionVersion = current + update.$inc.sessionVersion;
    return { modifiedCount: 1 };
  });

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
  const copied = signToken(account);
  const asCookie = (token) => ({ cookie: `token=${token}` });
  const asTab = (token) => ({ authorization: `Bearer ${token}` });

  assert.equal((await fetch(`${baseUrl}/me`, { headers: asCookie(copied) })).status, 200);

  const loggedOut = await fetch(`${baseUrl}/logout`, { method: 'POST', headers: asTab(copied) });
  assert.equal(loggedOut.status, 200);
  assert.match(loggedOut.headers.get('set-cookie') ?? '', /token=;/);

  for (const headers of [asCookie(copied), asTab(copied)]) {
    const me = await fetch(`${baseUrl}/me`, { headers });
    assert.equal(me.status, 401);
    assert.match((await me.json()).message, /session has ended/);
  }

  // Logging out again (or with an ended token) still succeeds; a new login gets a working token
  assert.equal(
    (await fetch(`${baseUrl}/logout`, { method: 'POST', headers: asCookie(copied) })).status,
    200,
  );
  assert.equal((await fetch(`${baseUrl}/logout`, { method: 'POST' })).status, 200);
  assert.equal(account.sessionVersion, 1);
  const fresh = signToken(account);
  assert.equal((await fetch(`${baseUrl}/me`, { headers: asCookie(fresh) })).status, 200);
});
