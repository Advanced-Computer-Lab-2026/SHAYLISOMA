import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'req33-test-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User, AcademicTerm, StudentSchedule, Slot } = await import('../models/index.js');
const { signToken } = await import('../utils/token.js');

test('REQ-33 assigned course details through authenticated HTTP routes', async (t) => {
  const id = (n) => String(n).padStart(24, '0');
  const normal = {
    _id: id(1),
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentType: 'NORMAL' },
  };
  const advising = {
    ...normal,
    _id: id(2),
    studentProfile: { studentType: 'ADVISING', workflowStatus: 'READY_FOR_STUDENT_REVIEW' },
  };
  const other = { ...normal, _id: id(3) };
  const staff = ['ADMIN', 'COORDINATOR', 'ADVISOR'].map((role, i) => ({
    ...normal,
    _id: id(4 + i),
    role,
  }));
  const users = [normal, advising, other, ...staff];
  const courses = [
    { _id: id(10), code: 'CSEN 501', name: 'Course A', creditHours: 6 },
    { _id: id(11), code: 'DMET 501', name: 'Course B', creditHours: 4 },
  ];
  const term = { _id: id(20), season: 'WINTER', academicYear: '2026/2027' };
  let schedules, slots, missingStudent, missingTerm, dbError;
  function reset() {
    slots = ['LECTURE', 'TUTORIAL', 'LAB'].map((type, i) => ({
      _id: id(30 + i),
      course: id(10),
      term: term._id,
      type,
      groupNumber: i + 1,
      meetings: [{ day: 'SAT', startTime: '08:15', endTime: '09:45', room: `R${i}` }],
      assignedCount: 7,
      internalField: 'not-for-response',
    }));
    slots[0].meetings.push({ day: 'MON', startTime: '10:00', endTime: '11:30', room: 'H2' });
    slots.push({ ...slots[0], _id: id(40), groupNumber: 9 });
    slots.push({ ...slots[0], _id: id(41), course: id(11), groupNumber: 8 });
    schedules = new Map([
      [
        normal._id,
        {
          source: 'TEMPLATE',
          processedAt: new Date(),
          items: [
            { course: id(10), slots: [id(30), id(31), id(32)] },
            { course: id(11), slots: [id(41)] },
          ],
        },
      ],
      [
        advising._id,
        { source: 'ADVISING', processedAt: null, items: [{ course: id(10), slots: [id(40)] }] },
      ],
      [
        other._id,
        {
          source: 'TEMPLATE',
          processedAt: new Date(),
          items: [{ course: id(11), slots: [id(41)] }],
        },
      ],
    ]);
    missingStudent = false;
    missingTerm = false;
    dbError = null;
  }
  t.mock.method(User, 'findById', async (userId) => users.find((u) => u._id === userId));
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () =>
      missingStudent
        ? null
        : users.find((u) => u._id === String(filter._id) && u.role === filter.role),
  }));
  t.mock.method(AcademicTerm, 'findOne', () => ({
    select: async () => (missingTerm ? null : term),
  }));
  t.mock.method(StudentSchedule, 'findOne', (filter) => ({
    select: (fields) => {
      assert.equal(String(filter.term), term._id);
      const schedule = schedules.get(String(filter.student)) ?? null;
      if (fields === 'items') return Promise.resolve(schedule);
      return {
        populate: async () =>
          schedule && {
            ...schedule,
            items: schedule.items.map((item) => ({
              ...item,
              course: courses.find((c) => c._id === item.course),
            })),
          },
      };
    },
  }));
  const slotRead = t.mock.method(Slot, 'find', (filter) => ({
    select: async () => {
      if (dbError) throw dbError;
      return slots.filter((slot) => filter._id.$in.includes(slot._id));
    },
  }));
  t.mock.method(console, 'error', () => {});
  t.mock.method(console, 'warn', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(actor = normal, courseId = id(10), query = '') {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/registrations/mine/courses/${courseId}${query}`,
      {
        headers: actor ? { cookie: `token=${signToken(actor)}` } : {},
      },
    );
    return { status: response.status, ...(await response.json()) };
  }
  async function check(name, fn) {
    await t.test(name, async () => {
      reset();
      await fn();
    });
  }
  await check(
    'Normal Student gets selected course and only assigned lecture/tutorial/lab groups',
    async () => {
      const result = await request();
      assert.equal(result.status, 200);
      assert.deepEqual(result.data.course, courses[0]);
      assert.deepEqual(
        result.data.slots.map((s) => s._id),
        [id(30), id(31), id(32)],
      );
      assert.deepEqual(
        result.data.slots.map((s) => [s.type, s.groupNumber]),
        [
          ['LECTURE', 1],
          ['TUTORIAL', 2],
          ['LAB', 3],
        ],
      );
      for (let i = 0; i < 3; i++)
        assert.deepEqual(result.data.slots[i].meetings, slots[i].meetings);
    },
  );
  await check('Advising Student gets their different assignment for the same course', async () => {
    const result = await request(advising);
    assert.equal(result.status, 200);
    assert.deepEqual(
      result.data.slots.map((s) => s._id),
      [id(40)],
    );
    assert.equal(result.data.slots[0].groupNumber, 9);
  });
  for (const [type, slotId] of [
    ['LAB', id(32)],
    ['TUTORIAL', id(31)],
  ]) {
    await check(`Missing optional ${type} is a valid result`, async () => {
      schedules.get(normal._id).items[0].slots = schedules
        .get(normal._id)
        .items[0].slots.filter((s) => s !== slotId);
      const result = await request();
      assert.equal(result.status, 200);
      assert.equal(
        result.data.slots.some((s) => s.type === type),
        false,
      );
    });
  }
  await check('No assigned slots returns an empty list', async () => {
    schedules.get(normal._id).items[0].slots = [];
    assert.deepEqual((await request()).data.slots, []);
  });
  await check('Course B never returns course A slots', async () => {
    const result = await request(normal, id(11));
    assert.equal(result.status, 200);
    assert.deepEqual(result.data.course, courses[1]);
    assert.deepEqual(
      result.data.slots.map((s) => s._id),
      [id(41)],
    );
  });
  await check('Unregistered course cannot be read and does not query slots', async () => {
    const count = slotRead.mock.callCount();
    assert.equal((await request(other)).status, 404);
    assert.equal(slotRead.mock.callCount(), count);
  });
  await check('Query IDs cannot select another student schedule', async () => {
    const result = await request(normal, id(10), `?studentId=${advising._id}&id=${advising._id}`);
    assert.deepEqual(
      result.data.slots.map((s) => s._id),
      [id(30), id(31), id(32)],
    );
  });
  await check('Unauthenticated request is rejected', async () => {
    assert.equal((await request(null)).status, 401);
  });
  for (const actor of staff)
    await check(`${actor.role} is rejected`, async () => {
      assert.equal((await request(actor)).status, 403);
    });
  await check('Malformed identifier is 400', async () => {
    assert.equal((await request(normal, 'invalid')).status, 400);
  });
  await check('Nonexistent course is 404', async () => {
    assert.equal((await request(normal, id(999))).status, 404);
  });
  await check('Missing student is 404', async () => {
    missingStudent = true;
    assert.equal((await request()).status, 404);
  });
  await check('Missing schedule is 404', async () => {
    schedules.delete(normal._id);
    assert.equal((await request()).status, 404);
  });
  await check('No current term is 404', async () => {
    missingTerm = true;
    assert.equal((await request()).status, 404);
  });
  await check('Hidden schedule remains forbidden', async () => {
    schedules.get(normal._id).processedAt = null;
    assert.equal((await request()).status, 403);
  });
  await check('Deleted assigned slot is a useful 409, not partial details', async () => {
    slots = slots.filter((s) => s._id !== id(31));
    const result = await request();
    assert.equal(result.status, 409);
    assert.match(result.message, /Contact/);
    assert.equal(result.data, undefined);
  });
  for (const field of ['course', 'term'])
    await check(`Mismatched slot ${field} is rejected`, async () => {
      slots[0][field] = id(999);
      assert.equal((await request()).status, 409);
    });
  await check('Duplicate references are returned once', async () => {
    schedules.get(normal._id).items[0].slots.push(id(30));
    assert.equal((await request()).data.slots.length, 3);
  });
  await check('Missing room returns an empty string safely', async () => {
    delete slots[0].meetings[0].room;
    assert.equal((await request()).data.slots[0].meetings[0].room, '');
  });
  await check('Only course and assigned-slot display fields are exposed', async () => {
    const result = await request();
    assert.deepEqual(Object.keys(result.data).sort(), ['course', 'slots']);
    for (const slot of result.data.slots)
      assert.deepEqual(Object.keys(slot).sort(), ['_id', 'groupNumber', 'meetings', 'type']);
  });
  await check('Repeated requests do not mutate schedules or slots', async () => {
    const before = structuredClone({ schedules: [...schedules], slots });
    await request();
    await request();
    assert.deepEqual({ schedules: [...schedules], slots }, before);
  });
  await check('Database failures use existing error handling', async () => {
    dbError = Object.assign(new Error('offline'), { name: 'MongoNetworkError' });
    assert.equal((await request()).status, 503);
  });
});
