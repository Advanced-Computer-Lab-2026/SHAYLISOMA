import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/analytics-test-unused';
process.env.JWT_SECRET = 'analytics-test-only-secret-at-least-32-characters';

const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { EnrollmentDemand } = await import('../models/EnrollmentDemand.js');
const { Slot } = await import('../models/Slot.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { signToken } = await import('../utils/token.js');

test('analytics routes authorize staff, validate filters, and return aggregate demand and details', async (t) => {
  const actors = new Map(
    ['ADMIN', 'COORDINATOR', 'STUDENT', 'ADVISOR'].map((role, index) => [
      role,
      { _id: String(index + 1).padStart(24, '0'), role, isActive: true },
    ]),
  );
  const getQuery = (data) => ({
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    async lean() {
      return data;
    },
  });
  const term = { _id: '000000000000000000000010', isCurrent: true, advisingDeadline: '2099-12-01' };
  const offeringId = '000000000000000000000020';
  const course = {
    _id: '000000000000000000000030',
    code: 'CSEN 501',
    name: 'Course',
    lectureHours: 2,
  };
  const student = {
    ...actors.get('STUDENT'),
    studentProfile: { studentType: 'NORMAL', major: 'CS', currentSemester: 5 },
  };
  t.mock.method(User, 'findById', async (id) =>
    [...actors.values()].find((actor) => actor._id === id),
  );
  t.mock.method(AcademicTerm, 'find', () => getQuery([term]));
  t.mock.method(AcademicTerm, 'findById', () => getQuery(term));
  t.mock.method(CourseOffering, 'findById', () => getQuery({ term: term._id }));
  t.mock.method(CourseOffering, 'find', () =>
    getQuery([{ _id: offeringId, course, isPublished: true }]),
  );
  t.mock.method(Slot, 'find', () =>
    getQuery([{ offering: offeringId, type: 'LECTURE', capacity: 1, assignedCount: 1 }]),
  );
  t.mock.method(StudentSchedule, 'find', () => getQuery([]));
  t.mock.method(EnrollmentDemand, 'find', () =>
    getQuery([
      {
        student,
        term: term._id,
        offering: offeringId,
        component: 'LECTURE',
        source: 'TEMPLATE',
        scheduleVersion: 0,
      },
    ]),
  );

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const path = `http://127.0.0.1:${server.address().port}/api/demand-analytics`;
  function get(role, suffix = '') {
    const actor = actors.get(role);
    return fetch(path + suffix, {
      headers: actor ? { Authorization: `Bearer ${signToken(actor)}` } : {},
    });
  }
  assert.equal((await get()).status, 401);
  assert.equal((await get('STUDENT')).status, 403);
  assert.equal((await get('ADVISOR')).status, 403);
  assert.equal((await get('ADMIN', '?semester=17')).status, 400);
  assert.equal((await get('COORDINATOR', '?term=bad')).status, 400);
  const response = await get('COORDINATOR', '?major=CS&semester=5&component=LECTURE');
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.summary.uniqueStudents, 1);
  assert.equal(data.rows[0].components.LECTURE.pressure, 200);
  assert.equal(data.rows[0].components.LECTURE.shortage, 1);
  assert.ok(!JSON.stringify(data).includes(student._id));
  const detail = await get('ADMIN', `/offerings/${offeringId}/components/LECTURE?major=DMET`);
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).data.metrics.unmet, 0);
});
