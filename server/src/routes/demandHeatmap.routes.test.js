import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/heatmap-tests-unused';
process.env.JWT_SECRET = 'heatmap-tests-only-secret-at-least-32-characters';

const { createApp } = await import('../app.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { Slot } = await import('../models/Slot.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('EF-11/12 exposes only heatmap metadata to active Coordinators and Admins', async (t) => {
  const users = ['COORDINATOR', 'ADMIN', 'ADVISOR', 'STUDENT', 'COORDINATOR'].map(
    (role, index) => ({
      _id: String(index + 1).padStart(24, '0'),
      role,
      isActive: index !== 4,
    }),
  );
  const meeting = { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'C1' };
  t.mock.method(User, 'findById', async (id) => users.find((user) => user._id === id));
  const read = t.mock.method(CourseOffering, 'find', () => ({
    select: () => ({
      populate: () => ({
        lean: async () => [
          {
            _id: 'a',
            course: { faculty: 'MET' },
            eligibleGroups: [{ semester: 4 }, { semester: 3 }, { semester: 3 }],
          },
          { _id: 'b', course: null },
        ],
      }),
    }),
  }));
  t.mock.method(Slot, 'find', () => ({
    select: () => ({
      lean: async () => [{ _id: 'g1', offering: 'a', meetings: [meeting], capacity: 10 }],
    }),
  }));
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(user) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/demand-heatmap`, {
      headers: user ? { Authorization: `Bearer ${signToken(user)}` } : {},
    });
    return { status: response.status, body: await response.json() };
  }
  assert.equal((await request()).status, 401);
  for (const user of users.slice(2, 4)) assert.equal((await request(user)).status, 403);
  assert.equal((await request(users[4])).status, 401);
  assert.equal(read.mock.callCount(), 0);
  for (const user of users.slice(0, 2)) {
    assert.deepEqual(await request(user), {
      status: 200,
      body: {
        data: {
          offerings: [
            { offeringId: 'a', faculty: 'MET', semesters: [3, 4] },
            { offeringId: 'b', faculty: null, semesters: [] },
          ],
          groups: [{ groupId: 'g1', offeringId: 'a', meetings: [meeting] }],
          batchAvailable: false,
        },
      },
    });
  }
});
