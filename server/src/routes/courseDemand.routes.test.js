import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/course-demand-tests-unused';
process.env.JWT_SECRET = 'course-demand-tests-only-secret-at-least-32-chars';

const { createApp } = await import('../app.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

test('EF-10 authorizes only Admin and Coordinator and returns supported-source zero', async (t) => {
  const users = ['ADMIN', 'COORDINATOR', 'ADVISOR', 'STUDENT'].map((role, index) => ({
    _id: String(index + 1).padStart(24, '0'),
    role,
    isActive: true,
  }));
  t.mock.method(User, 'findById', async (id) => users.find((user) => user._id === id));
  const term = { _id: 'term', isCurrent: true, season: 'WINTER', academicYear: '2026/2027' };
  const offering = {
    _id: 'offering',
    term: term._id,
    isPublished: true,
    course: { _id: 'course', code: 'CSEN 101', name: 'Course', lectureHours: 2 },
  };
  const readOfferings = t.mock.method(CourseOffering, 'find', () => ({
    select: () => ({ populate: () => ({ lean: async () => [offering] }) }),
  }));
  t.mock.method(AcademicTerm, 'find', () => ({ select: () => ({ lean: async () => [term] }) }));
  t.mock.method(ExtraHoursRequest, 'find', (filter) => {
    assert.equal(filter.term, term._id);
    assert.equal(filter.decision, 'PENDING');
    return { lean: async () => [] };
  });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const request = (user) =>
    fetch(`http://127.0.0.1:${server.address().port}/api/course-demand`, {
      headers: user ? { cookie: `token=${signToken(user)}` } : {},
    });

  assert.equal((await request()).status, 401);
  assert.equal((await request(users[2])).status, 403);
  assert.equal((await request(users[3])).status, 403);
  assert.equal(readOfferings.mock.callCount(), 0);
  for (const user of users.slice(0, 2)) {
    const response = await request(user);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    const { data } = await response.json();
    assert.equal(data.coverage, 'partial');
    assert.equal(data.offerings[0].uniqueStudents, 0);
    assert.equal(data.offerings[0].bySource.registrationAttempts, null);
  }
});
