import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1/home-route-tests-unused';
process.env.JWT_SECRET = 'home-route-test-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';

const { createApp } = await import('../app.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { Course } = await import('../models/Course.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { Notification } = await import('../models/Notification.js');
const { Slot } = await import('../models/Slot.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { User } = await import('../models/User.js');
const { signToken } = await import('../utils/token.js');

const chain = (value) => {
  const promise = Promise.resolve(value);
  const wrap = {
    then: (...args) => promise.then(...args),
    catch: (...args) => promise.catch(...args),
    finally: (...args) => promise.finally(...args),
    sort: () => wrap,
    skip: () => wrap,
    limit: () => wrap,
    select: () => wrap,
    populate: () => wrap,
    lean: () => wrap,
  };
  return wrap;
};

test('GET /api/home enforces auth, gzips large responses, and returns role envelopes', async (t) => {
  const admin = User.hydrate({
    _id: '000000000000000000000001',
    fullName: 'Admin Demo',
    email: 'admin@guc.edu.eg',
    role: 'ADMIN',
    isActive: true,
    sessionVersion: 0,
  });
  const student = User.hydrate({
    _id: '000000000000000000000002',
    fullName: 'Student Demo',
    email: 'student@student.guc.edu.eg',
    role: 'STUDENT',
    isActive: true,
    sessionVersion: 0,
    studentProfile: {
      studentId: '64-12345',
      studentType: 'NORMAL',
      major: 'CS',
      currentSemester: 5,
      workflowStatus: 'SCHEDULE_ASSIGNED',
    },
  });
  const accounts = new Map([
    [String(admin._id), admin],
    [String(student._id), student],
  ]);

  const term = AcademicTerm.hydrate({
    _id: '100000000000000000000001',
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: new Date('2026-10-01T00:00:00Z'),
    endDate: new Date('2027-01-31T00:00:00Z'),
    teachingStartDate: new Date('2026-10-10T00:00:00Z'),
    teachingEndDate: new Date('2027-01-15T00:00:00Z'),
    advisingDeadline: new Date('2026-10-20T21:59:59Z'),
    swapDeadline: new Date('2026-10-25T21:59:59Z'),
    isCurrent: true,
  });

  // Pad offerings so the JSON response crosses the 1 KB gzip threshold
  const unpublishedOfferings = Array.from({ length: 6 }, (_, i) => ({
    _id: `20000000000000000000000${i + 1}`,
    course: `30000000000000000000000${i + 1}`,
    term: term._id,
    isPublished: false,
  }));
  const courses = unpublishedOfferings.map((o, i) => ({
    _id: o.course,
    code: `CSEN 50${i + 1}`,
    name: `Course Number ${i + 1} With A Descriptive Title`,
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 0,
  }));

  t.mock.method(User, 'findById', (id) => chain(accounts.get(String(id)) ?? null));
  t.mock.method(User, 'findOne', ({ _id }) => chain(accounts.get(String(_id)) ?? null));
  t.mock.method(User, 'aggregate', async () => [
    {
      _id: {
        role: 'STUDENT',
        isActive: true,
        studentType: 'NORMAL',
        workflowStatus: 'NOT_STARTED',
      },
      count: 4,
    },
    {
      _id: { role: 'ADVISOR', isActive: true },
      count: 2,
    },
  ]);
  t.mock.method(AcademicTerm, 'find', () => chain([term]));
  t.mock.method(AcademicTerm, 'findOne', () => chain(term));
  t.mock.method(Course, 'countDocuments', async () => 12);
  t.mock.method(Course, 'find', () => chain(courses));
  t.mock.method(CourseOffering, 'find', () => chain(unpublishedOfferings));
  t.mock.method(CourseOffering, 'countDocuments', async () => 0);
  t.mock.method(Slot, 'find', () => chain([]));
  t.mock.method(StudentSchedule, 'findOne', () => chain(null));
  t.mock.method(Notification, 'find', () => chain([]));
  t.mock.method(Notification, 'countDocuments', async () => 0);

  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api/home`;

  const unauth = await fetch(url);
  assert.equal(unauth.status, 401);

  const adminRes = await fetch(url, {
    headers: { cookie: `token=${signToken(admin)}`, 'accept-encoding': 'gzip' },
  });
  assert.equal(adminRes.status, 200);
  assert.equal(adminRes.headers.get('content-encoding'), 'gzip');
  const adminJson = await adminRes.json();
  assert.equal(adminJson.data.role, 'ADMIN');
  assert.equal(adminJson.data.courseCount, 12);
  assert.equal(adminJson.data.unpublishedCount, 6);
  assert.equal(adminJson.data.unpublishedDetails.length, 6);
  assert.equal(adminJson.data.counts.normal, 4);
  assert.equal(adminJson.data.counts.advisorAccounts, 2);

  const studentRes = await fetch(url, {
    headers: { cookie: `token=${signToken(student)}`, 'accept-encoding': 'gzip' },
  });
  assert.equal(studentRes.status, 200);
  const studentJson = await studentRes.json();
  assert.equal(studentJson.data.role, 'STUDENT');
  assert.equal(studentJson.data.profile.email, student.email);
  assert.deepEqual(studentJson.data.unread, []);
});
