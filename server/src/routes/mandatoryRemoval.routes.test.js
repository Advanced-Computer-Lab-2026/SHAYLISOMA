import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/mandatory-removal-unused';
process.env.JWT_SECRET = 'mandatory-removal-tests-secret-at-least-32-characters';
process.env.SMTP_HOST = '';

const express = (await import('express')).default;
const cookieParser = (await import('cookie-parser')).default;
const mandatoryRemovalRoutes = (await import('./mandatoryRemoval.routes.js')).default;
const { errorHandler } = await import('../middleware/errorHandler.js');
const { User } = await import('../models/User.js');
const { CourseResult } = await import('../models/CourseResult.js');
const { MandatoryRemovalRequest } = await import('../models/MandatoryRemovalRequest.js');
const { signToken } = await import('../utils/token.js');

test('REQ-64 HTTP request authorization, validation and pending persistence', async (t) => {
  const advisorId = '000000000000000000000001';
  const studentId = '000000000000000000000002';
  const courseId = '000000000000000000000003';
  const mandatory = [
    {
      course: { _id: courseId, code: 'CSEN 301', name: 'Data Structures' },
      status: 'FAILED',
      academicYear: '2025/2026',
      period: 'WINTER',
    },
  ];
  const accounts = new Map([
    [
      advisorId,
      {
        _id: advisorId,
        role: 'ADVISOR',
        isActive: true,
        sessionVersion: 0,
        advisorProfile: { isInAdvisingSystem: true },
      },
    ],
    [
      '000000000000000000000004',
      {
        _id: '000000000000000000000004',
        role: 'ADVISOR',
        isActive: true,
        sessionVersion: 0,
        advisorProfile: { isInAdvisingSystem: false },
      },
    ],
    [
      '000000000000000000000005',
      {
        _id: '000000000000000000000005',
        role: 'COORDINATOR',
        isActive: true,
        sessionVersion: 0,
      },
    ],
    [
      '000000000000000000000006',
      {
        _id: '000000000000000000000006',
        role: 'STUDENT',
        isActive: true,
        sessionVersion: 0,
        studentProfile: { studentType: 'ADVISING' },
      },
    ],
  ]);
  const requests = [];
  let studentType = 'ADVISING';
  let candidateResults = mandatory;
  const byId = (id) => accounts.get(String(id));

  t.mock.method(User, 'findById', async (id) => byId(id));
  t.mock.method(User, 'findOne', (filter) => ({
    select: () => ({
      lean: async () =>
        filter._id === studentId && filter['studentProfile.studentType'] === studentType
          ? { _id: studentId }
          : null,
    }),
  }));
  t.mock.method(CourseResult, 'find', () => ({
    populate() {
      return this;
    },
    select() {
      return this;
    },
    lean: async () => candidateResults,
  }));
  t.mock.method(MandatoryRemovalRequest, 'create', async (input) => {
    if (requests.some((item) => item.student === input.student && item.course === input.course)) {
      const duplicate = new Error('duplicate pending request');
      duplicate.code = 11000;
      throw duplicate;
    }
    const request = { ...input, _id: `request-${requests.length + 1}`, submittedAt: new Date() };
    requests.push(request);
    return request;
  });

  const app = express();
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/mandatory-course-removal-requests', mandatoryRemovalRoutes);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');

  async function submit(actor, body, withAuth = true) {
    const response = await fetch(
      `http://127.0.0.1:${server.address().port}/api/mandatory-course-removal-requests`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(withAuth && actor ? { cookie: `token=${signToken(actor)}` } : {}),
        },
        body: JSON.stringify(body),
      },
    );
    return { status: response.status, body: await response.json() };
  }

  const valid = {
    studentId,
    courseId,
    reason: 'The student meets the deferral criteria; please review the transcript.',
  };

  await t.test('unauthenticated users, non-Advisors and removed Advisors are denied', async () => {
    assert.equal((await submit(null, valid, false)).status, 401);
    assert.equal((await submit(byId('000000000000000000000005'), valid)).status, 403);
    assert.equal((await submit(byId('000000000000000000000006'), valid)).status, 403);
    assert.equal((await submit(byId('000000000000000000000004'), valid)).status, 403);
  });

  await t.test('blank reason and non-advising student are refused', async () => {
    assert.equal((await submit(byId(advisorId), { ...valid, reason: ' ' })).status, 400);
    studentType = 'NORMAL';
    assert.equal((await submit(byId(advisorId), valid)).status, 404);
    studentType = 'ADVISING';
  });

  await t.test(
    'non-mandatory course is refused and a valid request is stored pending',
    async () => {
      candidateResults = [];
      assert.equal((await submit(byId(advisorId), valid)).status, 409);
      candidateResults = mandatory;
      const response = await submit(byId(advisorId), valid);
      assert.equal(response.status, 201);
      assert.equal(response.body.data.status, 'PENDING');
      assert.equal(String(response.body.data.student), studentId);
      assert.equal(String(response.body.data.course), courseId);
      assert.equal(String(response.body.data.advisor), advisorId);
      assert.equal(requests.length, 1);
    },
  );

  await t.test('a duplicate pending student/course submission is refused', async () => {
    const response = await submit(byId(advisorId), valid);
    assert.equal(response.status, 409);
    assert.match(response.body.message, /pending removal request already exists/);
    assert.equal(requests.length, 1);
  });
});
