import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/occupancy-tests-unused';
process.env.JWT_SECRET = 'occupancy-tests-only-secret-at-least-32-characters';

const { createApp } = await import('../app.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('EF-09 calculates current occupancy for staff through the registered read endpoint', async (t) => {
  const roles = ['ADMIN', 'COORDINATOR', 'ADVISOR', 'STUDENT'];
  const accounts = roles.map((role, index) => ({
    _id: String(index + 1).padStart(24, '0'),
    role,
    isActive: true,
  }));
  const lecture = { _id: 'g1', type: 'LECTURE', groupNumber: 1, capacity: 40, assignedCount: 10 };
  const offerings = [
    {
      _id: 'o1',
      groups: [
        lecture,
        { _id: 'g2', type: 'LECTURE', groupNumber: 2, capacity: 10, assignedCount: 8 },
        { _id: 'g3', type: 'LAB', groupNumber: 1, capacity: 5, assignedCount: 6 },
        { _id: 'g4', type: 'LAB', groupNumber: 2, capacity: 0 },
      ],
    },
    {
      _id: 'o2',
      groups: [{ _id: 'g5', type: 'TUTORIAL', groupNumber: 1, capacity: 15 }],
    },
    { _id: 'o3', groups: [] },
  ];
  const read = t.mock.method(CourseOffering, 'aggregate', async (pipeline) => {
    assert.deepEqual(
      pipeline.map((stage) => Object.keys(stage)[0]),
      ['$sort', '$project', '$lookup'],
    );
    assert.equal(pipeline[2].$lookup.foreignField, 'offering');
    return structuredClone(offerings);
  });
  t.mock.method(CourseOffering, 'populate', async (rows) => rows);
  t.mock.method(User, 'findById', async (id) => accounts.find((account) => account._id === id));
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  function request(account) {
    return fetch(`http://127.0.0.1:${server.address().port}/api/seat-occupancy`, {
      headers: account ? { cookie: `token=${signToken(account)}` } : {},
    });
  }

  assert.equal((await request()).status, 401);
  assert.equal((await request(accounts[2])).status, 403);
  assert.equal((await request(accounts[3])).status, 403);
  assert.equal(read.mock.callCount(), 0);

  const response = await request(accounts[0]);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const { data } = await response.json();
  const [first, second, third] = data.offerings;
  assert.equal(first.assignedCount, 18);
  assert.equal(first.capacity, 50);
  assert.equal(first.occupancyPercentage, 36);
  assert.equal(first.basisType, 'LECTURE');
  assert.deepEqual(
    first.groups.map((group) => group.occupancyPercentage),
    [25, 80, 120, null],
  );
  assert.equal(second.basisType, 'TUTORIAL');
  assert.equal(second.occupancyPercentage, 0);
  assert.equal(third.basisType, null);
  assert.equal(third.occupancyPercentage, null);
  assert.deepEqual(third.groups, []);

  lecture.assignedCount = 17;
  const updated = await request(accounts[1]);
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).data.offerings[0].occupancyPercentage, 50);
  assert.equal(read.mock.callCount(), 2);
});
