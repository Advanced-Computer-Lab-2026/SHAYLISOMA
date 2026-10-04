import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { processedScheduleRows } from '../../../client/src/features/registration/processedScheduleRows.js';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'req49-tests-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User, AcademicTerm, StudentSchedule } = await import('../models/index.js');
const { signToken } = await import('../utils/token.js');

test('REQ-49 processed schedule HTTP and print preparation', async (t) => {
  const normal = {
    _id: '000000000000000000000001',
    fullName: 'Normal Demo',
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentId: '65-1001', studentType: 'NORMAL' },
  };
  const advising = {
    ...normal,
    _id: '000000000000000000000002',
    fullName: 'Advising Demo',
    studentProfile: { studentId: '65-1002', studentType: 'ADVISING', workflowStatus: 'PROCESSED' },
  };
  const staff = ['ADMIN', 'ADVISOR', 'COORDINATOR'].map((role, i) => ({
    ...normal,
    _id: `00000000000000000000001${i}`,
    role,
  }));
  const actors = [normal, advising, ...staff];
  const term = { _id: 'term', season: 'WINTER', academicYear: '2026/2027' };
  let schedules, noStudent, noTerm, dbError, filters;
  const course = {
    _id: 'course',
    code: 'CSEN 501',
    name: 'Data Base I',
    lectureHours: 2,
    tutorialHours: 2,
    labHours: 2,
  };
  const makeSlots = () =>
    ['LECTURE', 'TUTORIAL', 'LAB'].map((type, index) => ({
      _id: `slot${index}`,
      type,
      groupNumber: index + 1,
      course: { ...course },
      term: 'term',
      offering: { course: 'course', term: 'term', isPublished: true },
      meetings: [
        {
          day: ['SAT', 'SUN', 'MON'][index],
          startTime: '08:15',
          endTime: '09:45',
          room: `Room ${index}`,
        },
      ],
    }));
  function reset() {
    schedules = new Map(
      actors.slice(0, 2).map((actor) => [
        actor._id,
        {
          processedAt: new Date('2026-10-01T10:00:00Z'),
          source: actor === normal ? 'TEMPLATE' : 'ADVISING',
          items: [{ course: { ...course }, slots: makeSlots() }],
        },
      ]),
    );
    schedules.get(advising._id).items[0].slots[0].groupNumber = 7;
    advising.studentProfile.workflowStatus = 'PROCESSED';
    noStudent = false;
    noTerm = false;
    dbError = null;
    filters = [];
  }
  t.mock.method(User, 'findById', async (id) => actors.find((actor) => actor._id === id));
  t.mock.method(User, 'findOne', (filter) => ({
    select: async () =>
      noStudent ? null : actors.find((actor) => actor._id === String(filter._id)),
  }));
  t.mock.method(AcademicTerm, 'findOne', () => ({ select: async () => (noTerm ? null : term) }));
  t.mock.method(StudentSchedule, 'findOne', (filter) => {
    filters.push(filter);
    let count = 0;
    const query = {
      populate: () => {
        count++;
        if (count === 1) return query;
        if (dbError) return Promise.reject(dbError);
        return Promise.resolve(schedules.get(String(filter.student)) ?? null);
      },
    };
    return query;
  });
  t.mock.method(console, 'warn', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(actor = normal, suffix = '') {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/registrations/mine/processed-schedule${suffix}`,
      { headers: actor ? { cookie: `token=${signToken(actor)}` } : {} },
    );
    assert.equal(response.headers.get('content-type').includes('application/json'), true);
    return {
      status: response.status,
      body: await response.json(),
      cache: response.headers.get('cache-control'),
    };
  }
  async function check(name, fn) {
    await t.test(name, async () => {
      reset();
      await fn();
    });
  }
  for (const actor of [normal, advising])
    await check(
      `${actor.studentProfile.studentType} can print own processed schedule`,
      async () => {
        const response = await request(actor);
        assert.equal(response.status, 200);
        assert.equal(response.cache, 'no-store');
        const data = response.body.data;
        assert.deepEqual(data.student, {
          fullName: actor.fullName,
          studentId: actor.studentProfile.studentId,
        });
        assert.deepEqual(data.term, { season: 'WINTER', academicYear: '2026/2027' });
        assert.deepEqual(data.items[0].course, { code: 'CSEN 501', name: 'Data Base I' });
        assert.deepEqual(
          data.items[0].slots.map((s) => s.type),
          ['LECTURE', 'TUTORIAL', 'LAB'],
        );
        assert.equal(data.items[0].slots[0].groupNumber, actor === normal ? 1 : 7);
        for (let index = 0; index < 3; index++)
          assert.deepEqual(data.items[0].slots[index].meetings, makeSlots()[index].meetings);
      },
    );
  await check('Unauthenticated user is rejected', async () => {
    assert.equal((await request(null)).status, 401);
  });
  for (const actor of staff)
    await check(`${actor.role} is rejected`, async () => {
      assert.equal((await request(actor)).status, 403);
    });
  await check('Injected identity cannot select another student', async () => {
    const response = await request(normal, `?studentId=${advising._id}`);
    assert.equal(response.body.data.student.studentId, normal.studentProfile.studentId);
    assert.deepEqual(filters, [{ student: normal._id, term: 'term' }]);
  });
  await check('There is no student-ID export route', async () => {
    assert.equal((await request(normal, '/' + advising._id)).status, 404);
  });
  for (const actor of [normal, advising])
    await check(
      `${actor.studentProfile.studentType} without processedAt has no printable data`,
      async () => {
        schedules.get(actor._id).processedAt = null;
        assert.equal((await request(actor)).body.data, null);
      },
    );
  for (const status of [
    'DRAFT',
    'REOPENED',
    'READY_FOR_STUDENT_REVIEW',
    'READY_TO_PROCESS',
    'PENDING_APPROVAL',
  ])
    await check(`${status} advising state is not processed even with a timestamp`, async () => {
      advising.studentProfile.workflowStatus = status;
      assert.equal((await request(advising)).body.data, null);
    });
  await check('Wrong source is not printable', async () => {
    schedules.get(normal._id).source = 'ADVISING';
    assert.equal((await request()).body.data, null);
  });
  await check('Missing schedule returns clean null result', async () => {
    schedules.delete(normal._id);
    assert.deepEqual((await request()).body, { data: null });
  });
  await check('Missing term returns clean null result', async () => {
    noTerm = true;
    assert.deepEqual((await request()).body, { data: null });
  });
  await check('Missing student returns 404', async () => {
    noStudent = true;
    assert.equal((await request()).status, 404);
  });
  await check('Broken course reference returns useful 409', async () => {
    schedules.get(normal._id).items[0].course = null;
    assert.equal((await request()).status, 409);
  });
  await check('Broken slot reference returns useful 409', async () => {
    schedules.get(normal._id).items[0].slots[0] = null;
    assert.equal((await request()).status, 409);
  });
  await check('Wrong course slot is rejected', async () => {
    schedules.get(normal._id).items[0].slots[0].course = { _id: 'other' };
    assert.equal((await request()).status, 409);
  });
  await check('Incomplete processed record cannot print', async () => {
    schedules.get(normal._id).items[0].slots = [];
    assert.equal((await request()).status, 409);
  });
  await check('Optional slot types need not exist', async () => {
    const item = schedules.get(normal._id).items[0];
    item.course.tutorialHours = 0;
    item.course.labHours = 0;
    item.slots = [item.slots[0]];
    item.slots[0].course = item.course;
    assert.equal((await request()).body.data.items[0].slots.length, 1);
  });
  await check('Only useful identification and schedule fields are exposed', async () => {
    const data = (await request()).body.data;
    assert.deepEqual(Object.keys(data).sort(), ['items', 'processedAt', 'student', 'term']);
    assert.equal(JSON.stringify(data).includes('workflowStatus'), false);
    assert.equal(JSON.stringify(data).includes('offering'), false);
  });
  await check(
    'Printing preparation preserves every meeting, ordering and fallback text',
    async () => {
      const data = (await request()).body.data;
      data.items[0].slots[0].meetings.push({
        day: 'THU',
        startTime: '10:00',
        endTime: '11:30',
        room: '',
      });
      const before = structuredClone(data);
      const rows = processedScheduleRows(data);
      assert.equal(rows.length, 4);
      assert.deepEqual(
        rows.map((r) => r.day),
        ['SAT', 'SUN', 'MON', 'THU'],
      );
      assert.equal(rows[3].room, 'Not specified');
      assert.equal(rows[0].code, 'CSEN 501');
      assert.deepEqual(data, before);
    },
  );
  await check('Repeated reads preserve the persisted fixture', async () => {
    const before = structuredClone([...schedules]);
    await request();
    await request();
    assert.deepEqual([...schedules], before);
  });
  await check('Database unavailable is 503', async () => {
    dbError = Object.assign(new Error('offline'), { name: 'MongoNetworkError' });
    assert.equal((await request()).status, 503);
  });
});
