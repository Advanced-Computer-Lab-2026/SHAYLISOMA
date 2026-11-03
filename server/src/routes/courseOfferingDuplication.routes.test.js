import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req24-duplication-tests-unused';
process.env.JWT_SECRET = 'req24-duplication-test-secret-at-least-32-characters';
process.env.SMTP_HOST = '';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('REQ-24 duplication endpoint checks Admin role and validates term ids', async (t) => {
  const accounts = new Map(
    ['ADMIN', 'COORDINATOR', 'ADVISOR', 'STUDENT'].map((role, index) => {
      const account = {
        _id: `00000000000000000000000${index + 1}`,
        fullName: `${role} Demo`,
        email:
          role === 'STUDENT'
            ? 'student@student.guc.edu.eg'
            : `${role.toLowerCase()}@guc.edu.eg`,
        role,
        isActive: true,
        sessionVersion: 0,
        ...(role === 'STUDENT' && { studentProfile: { studentType: 'NORMAL' } }),
      };
      return [String(account._id), account];
    }),
  );
  t.mock.method(User, 'findById', (id) =>
    Object.assign(Promise.resolve(accounts.get(String(id)) ?? null), {
      select: async () => accounts.get(String(id)) ?? null,
    }),
  );
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  const request = (account, body) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/course-offering-duplications`, {
      method: 'POST',
      headers: {
        ...(account && { cookie: `token=${signToken(account)}` }),
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    });

  for (const account of accounts.values()) {
    const response = await request(account, { sourceTermId: 'bad', targetTermId: 'bad' });
    assert.equal(response.status, account.role === 'ADMIN' ? 400 : 403, account.role);
  }
  assert.equal(
    (await request(null, { sourceTermId: 'bad', targetTermId: 'bad' })).status,
    401,
  );
});
