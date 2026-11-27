import assert from 'node:assert/strict';
import test from 'node:test';
import { databaseOptions, expectStatus, models } from './helpers/graduationTestEnvironment.js';
import { studentPlanFixtures } from './helpers/graduationStudentFixtures.js';

const base = '/graduation-plans';

test(
  'REQ-114 positive: own accepted plan persists with courses, terms and acceptance details',
  databaseOptions,
  async (t) => {
    const { request, advising, accepted, course, term, coordinator } = await studentPlanFixtures(t);
    const list = await request(`${base}?limit=1`, advising);
    expectStatus(list, 200);
    assert.equal(list.meta.total, 1);
    assert.deepEqual(
      list.data.map((p) => p._id),
      [String(accepted._id)],
    );
    const detail = expectStatus(await request(`${base}/${accepted._id}`, advising), 200);
    assert.equal(detail.status, 'ACCEPTED');
    assert.equal(detail.student, String(advising._id));
    assert.deepEqual(detail.items, [{ course: String(course._id), term: String(term._id) }]);
    assert.equal(detail.courseDetails[0].name, course.name);
    assert.equal(detail.termDetails[0].season, 'WINTER');
    assert.equal(detail.reviews.length, 1);
    assert.equal(detail.reviews[0].decision, 'APPROVED');
    assert.equal(detail.reviews[0].responseNote, 'Confirmed completion within one year');
    assert.equal(detail.reviews[0].decidedBy, String(coordinator._id));
    assert.ok(detail.reviews[0].decidedAt);
    assert.equal(JSON.stringify(detail).includes('PRIVATE'), false);
    for (const field of ['passwordHash', 'resetOtpHash', 'resetOtpExpiresAt', 'resetOtpAttempts'])
      assert.equal(JSON.stringify(detail).includes(field), false);
    const reloaded = expectStatus(await request(`${base}/${accepted._id}`, advising), 200);
    assert.deepEqual(reloaded, detail);
    // The student's response projection must not erase staff review history in MongoDB.
    assert.equal((await models.GraduationPlan.findById(accepted._id)).reviews.length, 2);
  },
);

test(
  'REQ-114 privacy: draft/submitted/other-student plans never appear in counts, searches or direct URLs',
  databaseOptions,
  async (t) => {
    const { request, advising, otherStudent, draft, submitted, accepted, other, secondAdvisor } =
      await studentPlanFixtures(t);
    for (const plan of [draft, submitted, other])
      expectStatus(await request(`${base}/${plan._id}`, advising), 404);
    expectStatus(await request(`${base}/${accepted._id}`, otherStudent), 404);
    for (const query of [
      `search=${encodeURIComponent(secondAdvisor.email)}`,
      `advisor=${secondAdvisor._id}`,
      'status=SUBMITTED',
      `search=${otherStudent.studentProfile.studentId}`,
      'page=2&limit=1',
    ]) {
      const result = await request(`${base}?${query}`, advising);
      expectStatus(result, 200);
      assert.deepEqual(result.data, []);
      assert.equal(result.meta.total, query.startsWith('page=') ? 1 : 0);
    }
    const searched = await request(
      `${base}?search=${advising.studentProfile.studentId}&status=ACCEPTED`,
      advising,
    );
    assert.equal(searched.meta.total, 1);
    for (const query of ['status=DRAFT', `student=${otherStudent._id}`, 'advisor=invalid'])
      expectStatus(await request(`${base}?${query}`, advising), 400);
    expectStatus(await request(`${base}/invalid`, advising), 400);
    expectStatus(await request(`${base}/000000000000000000000001`, advising), 404);
  },
);

test(
  'REQ-114 authorization: login and active Advising Student identity are required',
  databaseOptions,
  async (t) => {
    const { request, advising, normal, admin, accepted } = await studentPlanFixtures(t);
    for (const path of [base, `${base}/${accepted._id}`]) {
      expectStatus(await request(path, null), 401);
      for (const actor of [normal, admin]) expectStatus(await request(path, actor), 403);
    }
    await models.User.updateOne({ _id: advising._id }, { $set: { isActive: false } });
    expectStatus(await request(base, advising), 401);
    expectStatus(await request(`${base}/${accepted._id}`, advising), 401);
  },
);

test(
  'REQ-114 read-only: Students cannot create, edit, delete, submit or decide any plan',
  databaseOptions,
  async (t) => {
    const { request, advising, accepted, draft } = await studentPlanFixtures(t);
    const before = JSON.stringify(await models.GraduationPlan.find().sort({ _id: 1 }).lean());
    for (const plan of [accepted, draft]) {
      const path = `${base}/${plan._id}`;
      expectStatus(
        await request(path, advising, 'PATCH', { terms: [], items: [], version: plan.version }),
        403,
      );
      expectStatus(await request(path, advising, 'DELETE', { version: plan.version }), 403);
      expectStatus(
        await request(`${path}/submit`, advising, 'POST', { version: plan.version }),
        403,
      );
      for (const decision of ['APPROVED', 'REJECTED'])
        expectStatus(
          await request(`${path}/decide`, advising, 'POST', {
            version: plan.version,
            decision,
            responseNote: 'Attempt',
          }),
          403,
        );
    }
    expectStatus(
      await request(base, advising, 'POST', {
        student: String(advising._id),
        terms: [],
        items: [],
      }),
      403,
    );
    expectStatus(await request(`${base}/advisors`, advising), 403);
    expectStatus(await request(`${base}/options/${advising._id}`, advising), 403);
    assert.equal(
      JSON.stringify(await models.GraduationPlan.find().sort({ _id: 1 }).lean()),
      before,
    );
  },
);
