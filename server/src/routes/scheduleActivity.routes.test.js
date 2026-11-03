import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/req123-history-tests-unused';
process.env.JWT_SECRET = 'req123-history-test-secret-at-least-32-characters';
process.env.SMTP_HOST = '';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('REQ-123–125 history endpoint permits only Coordinators and Administrators', async (t) => {
  const accounts = new Map(
    ['COORDINATOR', 'ADMIN', 'ADVISOR', 'STUDENT'].map((role, index) => {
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
        ...(role === 'STUDENT' && { studentProfile: { studentType: 'ADVISING' } }),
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

  const request = (account, query = '') =>
    fetch(`http://127.0.0.1:${server.address().port}/api/schedule-activities${query}`, {
      headers: account ? { cookie: `token=${signToken(account)}` } : {},
    });

  assert.equal((await request(accounts.get('000000000000000000000001'), '?action=invalid')).status, 400);
  assert.equal((await request(accounts.get('000000000000000000000002'), '?action=invalid')).status, 400);
  assert.equal((await request(null)).status, 401);
  for (const account of [...accounts.values()].filter((user) => !['COORDINATOR', 'ADMIN'].includes(user.role))) {
    assert.equal((await request(account)).status, 403);
  }
});
