import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'req34-test-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User, AcademicTerm, StudentSchedule, ScheduleTemplate } =
  await import('../models/index.js');
const { signToken } = await import('../utils/token.js');
const { sameCourseCodeSet } = await import('../services/eligibleSwapGroups.service.js');

test('REQ-34 exact code set equality', () => {
  assert.equal(
    sameCourseCodeSet(['CSEN 501', 'MATH 501'], ['MATH501', 'csen  501', 'CSEN 501']),
    true,
  );
  assert.equal(sameCourseCodeSet(['CSEN 501', 'MATH 501'], ['CSEN 501']), false);
  assert.equal(sameCourseCodeSet(['CSEN 501'], ['CSEN 501', 'MATH 501']), false);
  assert.equal(sameCourseCodeSet(['CSEN 501'], ['DMET 501']), false);
  assert.equal(sameCourseCodeSet([''], ['']), false);
});

test('REQ-34 eligible groups through real HTTP authorization', async (t) => {
  const normal = {
    _id: '000000000000000000000001',
    role: 'STUDENT',
    isActive: true,
    studentProfile: { studentType: 'NORMAL' },
  };
  const advising = {
    ...normal,
    _id: '000000000000000000000002',
    studentProfile: { studentType: 'ADVISING' },
  };
  const others = ['ADMIN', 'ADVISOR', 'COORDINATOR'].map((role, i) => ({
    ...normal,
    _id: `00000000000000000000001${i}`,
    role,
  }));
  const actors = [normal, advising, ...others];
  const term = { _id: 'term', season: 'WINTER', academicYear: '2026/2027' };
  const a = {
    _id: 'a',
    code: 'CSEN 501',
    name: 'A',
    creditHours: 6,
    lectureHours: 4,
    tutorialHours: 2,
    labHours: 2,
  };
  const b = { _id: 'b', code: 'MATH 501', name: 'B', creditHours: 4, lectureHours: 2 };
  const c = { ...b, _id: 'c', code: 'DMET 501' };
  function slot(course, type, day) {
    return {
      _id: `${course._id}-${type}`,
      course,
      type,
      term: term._id,
      groupNumber: 2,
      offering: { course: course._id, term: term._id, isPublished: true },
      meetings: [
        { day, startTime: '08:15', endTime: '09:45', room: 'R1' },
        ...(course === a && type === 'LECTURE'
          ? [{ day: 'THU', startTime: '10:00', endTime: '11:30', room: 'R2' }]
          : []),
      ],
    };
  }
  const complete = () => [
    slot(a, 'LECTURE', 'SAT'),
    slot(a, 'TUTORIAL', 'SUN'),
    slot(a, 'LAB', 'MON'),
    slot(b, 'LECTURE', 'TUE'),
  ];
  let current, candidates, noTerm, noStudent, dbError, filters;
  function reset() {
    current = {
      source: 'TEMPLATE',
      processedAt: new Date(),
      template: 'current',
      items: [{ course: a }, { course: b }],
    };
    candidates = [
      {
        _id: 'destination',
        term: term._id,
        groupNumber: 2,
        major: 'CS',
        semester: 5,
        isPublished: true,
        slots: complete(),
      },
    ];
    noTerm = false;
    noStudent = false;
    dbError = null;
    filters = [];
  }
  t.mock.method(User, 'findById', async (id) => actors.find((actor) => actor._id === id));
  t.mock.method(User, 'findOne', () => ({ select: async () => (noStudent ? null : normal) }));
  t.mock.method(AcademicTerm, 'findOne', () => ({ select: async () => (noTerm ? null : term) }));
  t.mock.method(StudentSchedule, 'findOne', (filter) => {
    filters.push(filter);
    return {
      select: (fields) =>
        fields === 'template' ? Promise.resolve(current) : { populate: async () => current },
    };
  });
  t.mock.method(ScheduleTemplate, 'find', (filter) => ({
    populate: async () => {
      assert.deepEqual(filter, { term: term._id, isPublished: true, _id: { $ne: 'current' } });
      if (dbError) throw dbError;
      return candidates;
    },
  }));
  t.mock.method(console, 'warn', () => {});
  t.mock.method(console, 'error', () => {});
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  async function request(actor = normal, suffix = '') {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/registrations/mine/eligible-swap-groups${suffix}`,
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
  await check('Normal Student receives exact-match group and all weekly meetings', async () => {
    const result = await request();
    assert.equal(result.status, 200);
    assert.equal(result.data.groups.length, 1);
    const group = result.data.groups[0];
    assert.equal(group.groupNumber, 2);
    assert.equal(group._id, 'destination');
    assert.deepEqual(
      group.items.map((i) => i.course.code),
      [a.code, b.code],
    );
    for (const type of ['LECTURE', 'TUTORIAL', 'LAB']) {
      const actual = group.items[0].slots.find((s) => s.type === type);
      assert.equal(actual.groupNumber, 2);
      assert.deepEqual(actual.meetings, candidates[0].slots.find((s) => s.type === type).meetings);
    }
  });
  await check('Different code ordering is included', async () => {
    candidates[0].slots.reverse();
    assert.equal((await request()).data.groups.length, 1);
  });
  await check('Missing course is excluded', async () => {
    candidates[0].slots = candidates[0].slots.filter((s) => s.course._id !== 'b');
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Extra course is excluded', async () => {
    candidates[0].slots.push(slot(c, 'LECTURE', 'WED'));
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Same count but different code is excluded', async () => {
    candidates[0].slots[3] = slot(c, 'LECTURE', 'TUE');
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Another term is excluded', async () => {
    candidates[0].term = 'historical';
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Repeated course and slot references do not affect equality', async () => {
    current.items.push({ course: a });
    candidates[0].slots.push(candidates[0].slots[0]);
    const result = await request();
    assert.equal(result.data.groups.length, 1);
    assert.equal(result.data.groups[0].items[0].slots.length, 3);
  });
  await check('Current group is excluded', async () => {
    candidates[0]._id = 'current';
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Unpublished group is excluded', async () => {
    candidates[0].isPublished = false;
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('No matching destinations returns a consistent empty envelope', async () => {
    candidates = [];
    assert.deepEqual(await request(), {
      status: 200,
      data: { term, hasSchedule: true, groups: [] },
    });
  });
  await check('Advising Student is rejected', async () => {
    assert.equal((await request(advising)).status, 403);
  });
  await check('Unauthenticated request is rejected', async () => {
    assert.equal((await request(null)).status, 401);
  });
  for (const actor of others)
    await check(`${actor.role} is rejected`, async () => {
      assert.equal((await request(actor)).status, 403);
    });
  await check('Injected student and term IDs cannot change the source', async () => {
    assert.equal((await request(normal, `?studentId=${advising._id}&term=historical`)).status, 200);
    assert.ok(filters.length);
    assert.ok(filters.every((f) => f.student === normal._id && f.term === term._id));
  });
  await check('Missing current schedule returns empty groups', async () => {
    current = null;
    assert.deepEqual((await request()).data.groups, []);
    assert.equal((await request()).data.hasSchedule, false);
  });
  await check('Missing current term returns empty groups', async () => {
    noTerm = true;
    assert.deepEqual((await request()).data, { term: null, hasSchedule: false, groups: [] });
  });
  await check('Zero registered courses returns empty groups', async () => {
    current.items = [];
    assert.deepEqual((await request()).data.groups, []);
    assert.equal((await request()).data.hasSchedule, false);
  });
  await check('Missing student returns 404', async () => {
    noStudent = true;
    assert.equal((await request()).status, 404);
  });
  await check('Hidden current schedule is rejected', async () => {
    current.processedAt = null;
    assert.equal((await request()).status, 403);
  });
  await check('Broken current course reference is a safe error', async () => {
    current.items[0].course = null;
    assert.equal((await request()).status, 409);
  });
  for (const broken of ['slot', 'course', 'offering'])
    await check(`Broken candidate ${broken} is safely omitted`, async () => {
      if (broken === 'slot') candidates[0].slots[0] = null;
      else candidates[0].slots[0][broken] = null;
      assert.deepEqual((await request()).data.groups, []);
    });
  await check('Incomplete weekly schedule is excluded', async () => {
    candidates[0].slots[0].meetings.pop();
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Mismatched slot term is excluded', async () => {
    candidates[0].slots[0].term = 'other';
    assert.deepEqual((await request()).data.groups, []);
  });
  await check('Read-only requests preserve registration and destination data', async () => {
    const before = structuredClone({ current, candidates });
    await request();
    await request();
    assert.deepEqual({ current, candidates }, before);
  });
  await check('Response does not expose students or offering internals', async () => {
    const body = JSON.stringify((await request()).data);
    assert.equal(body.includes(normal._id), false);
    assert.equal(body.includes('offering'), false);
  });
  await check('Database failures are not mistaken for an empty result', async () => {
    dbError = Object.assign(new Error('offline'), { name: 'MongoNetworkError' });
    assert.equal((await request()).status, 503);
  });
});
