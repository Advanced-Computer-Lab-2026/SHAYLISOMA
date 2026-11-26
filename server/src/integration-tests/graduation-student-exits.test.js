import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseOptions, expectStatus, models } from './helpers/graduationTestEnvironment.js';
import { studentExitFixtures } from './helpers/graduationStudentFixtures.js';

const base = '/graduation-plans/exit-exams';

test(
  'REQ-115 positive: own pending, approved and rejected requests show their Coordinator responses',
  databaseOptions,
  async (t) => {
    const { request, advising, own, course, coordinator } = await studentExitFixtures(t);
    const list = await request(`${base}?limit=2`, advising);
    expectStatus(list, 200);
    assert.equal(list.meta.total, 3);
    assert.equal(list.data.length, 2);
    const second = await request(`${base}?limit=2&page=2`, advising);
    assert.equal(second.meta.total, 3);
    assert.equal(second.data.length, 1);
    assert.deepEqual(
      new Set([...list.data, ...second.data].map((r) => r.status)),
      new Set(['PENDING', 'APPROVED', 'REJECTED']),
    );
    for (const record of own) {
      const result = expectStatus(await request(`${base}/${record._id}`, advising), 200);
      assert.equal(result.student._id, String(advising._id));
      assert.equal(result.course.code, course.code);
      assert.equal(result.terms[0].season, 'WINTER');
      assert.equal(result.status, record.status);
      assert.equal(result.responseNote, record.responseNote);
      if (record.status === 'PENDING') {
        assert.equal(result.decidedBy, null);
        assert.equal(result.decidedAt, null);
      } else {
        assert.equal(result.decidedBy.fullName, coordinator.fullName);
        assert.ok(result.decidedAt);
      }
      for (const field of ['passwordHash', 'resetOtpHash', 'resetOtpExpiresAt', 'resetOtpAttempts'])
        assert.equal(JSON.stringify(result).includes(field), false);
    }
  },
);

test(
  'REQ-115 privacy: other-student requests are hidden in every status and cannot inflate own counts',
  databaseOptions,
  async (t) => {
    const { request, advising, otherStudent, own, other } = await studentExitFixtures(t);
    for (const record of other) expectStatus(await request(`${base}/${record._id}`, advising), 404);
    for (const record of own)
      expectStatus(await request(`${base}/${record._id}`, otherStudent), 404);
    const list = await request(base, advising);
    assert.equal(list.meta.total, 3);
    assert.ok(list.data.every((r) => r.student._id === String(advising._id)));
    assert.deepEqual(new Set(list.data.map((r) => r._id)), new Set(own.map((r) => String(r._id))));
    expectStatus(await request(`${base}?student=${otherStudent._id}`, advising), 400);
    expectStatus(
      await request(`${base}?search=${otherStudent.studentProfile.studentId}`, advising),
      400,
    );
    expectStatus(await request(`${base}/invalid`, advising), 400);
    expectStatus(await request(`${base}/000000000000000000000001`, advising), 404);
  },
);

test(
  'REQ-115 authorization: unauthenticated, Normal Student, admin and inactive access is denied',
  databaseOptions,
  async (t) => {
    const { request, advising, normal, admin, own } = await studentExitFixtures(t);
    for (const path of [base, `${base}/${own[0]._id}`]) {
      expectStatus(await request(path, null), 401);
      for (const actor of [normal, admin]) expectStatus(await request(path, actor), 403);
    }
    await models.User.updateOne({ _id: advising._id }, { $set: { isActive: false } });
    expectStatus(await request(base, advising), 401);
    expectStatus(await request(`${base}/${own[0]._id}`, advising), 401);
  },
);

test(
  'REQ-115 read-only: Students cannot submit, approve, reject, edit or delete exit requests',
  databaseOptions,
  async (t) => {
    const { request, advising, own, course, term } = await studentExitFixtures(t);
    const before = JSON.stringify(await models.ExitExamRequest.find().sort({ _id: 1 }).lean());
    expectStatus(
      await request(base, advising, 'POST', {
        student: String(advising._id),
        course: String(course._id),
        terms: [String(term._id)],
        reason: 'Attempt',
      }),
      403,
    );
    for (const record of own) {
      const path = `${base}/${record._id}`;
      for (const decision of ['APPROVED', 'REJECTED'])
        expectStatus(
          await request(`${path}/decide`, advising, 'POST', {
            version: record.version,
            decision,
            responseNote: 'Attempt',
          }),
          403,
        );
      for (const method of ['PATCH', 'DELETE'])
        expectStatus(await request(path, advising, method, { version: record.version }), 403);
    }
    assert.equal(
      JSON.stringify(await models.ExitExamRequest.find().sort({ _id: 1 }).lean()),
      before,
    );
  },
);
