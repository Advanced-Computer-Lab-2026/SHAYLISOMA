import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  startTestEnvironment,
  expectStatus,
  models,
} from './helpers/graduationTestEnvironment.js';
import { curriculumCodes } from '../services/graduationAcademic.service.js';

const base = '/graduation-plans';

async function submitted(env, changes = {}) {
  const content = { terms: [], items: [], exitExamRequest: null, ...changes };
  const submittedAt = changes.submittedAt ?? new Date('2026-11-05T10:00:00Z');
  return models.GraduationPlan.create({
    student: env.advising._id,
    advisor: env.advisor._id,
    status: 'SUBMITTED',
    version: 2,
    ...content,
    submittedAt,
    reviews: [
      {
        terms: content.terms,
        items: content.items,
        exitExamRequest: content.exitExamRequest,
        submissionVersion: 2,
        submittedAt,
      },
    ],
  });
}

async function academicFixture(t, { createSubmittedPlan = true } = {}) {
  const env = await startTestEnvironment(t);
  const { Course, CourseResult, CourseOffering } = models;
  const courses = await Course.insertMany(
    [
      ...curriculumCodes('CS').map((code) => ({ code, type: 'CORE' })),
      ...[900, 901, 902, 903].map((i) => ({ code: `TEST ${i}`, type: 'ELECTIVE' })),
    ].map((c) => ({
      ...c,
      name: c.code,
      creditHours: 4,
      lectureHours: 2,
      tutorialHours: 2,
      labHours: 0,
      faculty: 'MET',
      majors: ['CS'],
      recommendedSemester: 10,
      offeringSeasons: ['WINTER'],
      prerequisites: [],
    })),
  );
  const remaining = courses[0];
  await CourseResult.insertMany(
    courses.map((c) => ({
      student: env.advising._id,
      course: c._id,
      academicYear: '2025/2026',
      period: 'WINTER',
      grade: c === remaining ? 'F' : 'A',
      status: c === remaining ? 'FAILED' : 'PASSED',
      creditHours: 4,
    })),
  );
  const offering = await CourseOffering.create({
    course: remaining._id,
    term: env.term._id,
    isPublished: true,
    instructors: ['Isolated fixture'],
    eligibleGroups: [{ major: 'CS', semester: 10 }],
  });
  const content = {
    terms: [String(env.term._id)],
    items: [{ course: String(remaining._id), term: String(env.term._id) }],
    exitExamRequest: null,
  };
  if (!createSubmittedPlan) return { ...env, remaining, offering, content };

  const draft = expectStatus(
    await env.request(base, env.advisor, 'POST', { student: String(env.advising._id), ...content }),
    201,
  );
  const plan = expectStatus(
    await env.request(`${base}/${draft._id}/submit`, env.advisor, 'POST', {
      version: draft.version,
    }),
    200,
  );
  return { ...env, remaining, offering, content, plan };
}

test(
  'REQ-110: own Advisor plans, all Coordinator submissions, private drafts and mutation separation',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const { request, advisor, secondAdvisor, coordinator, advising, normal, admin } = env;
    const a = await submitted(env);
    const b = await submitted(env, { advisor: secondAdvisor._id, status: 'ACCEPTED' });
    const draft = await models.GraduationPlan.create({
      student: advising._id,
      advisor: advisor._id,
    });
    expectStatus(await request(base, null), 401);
    for (const actor of [normal, admin]) {
      expectStatus(await request(base, actor), 403);
      expectStatus(await request(`${base}/${a._id}`, actor), 403);
    }
    // REQ-114: Advising Students can list accepted own plans, never pending submissions.
    expectStatus(await request(base, advising), 200);
    expectStatus(await request(`${base}/${a._id}`, advising), 404);
    const all = await request(base, coordinator);
    expectStatus(all, 200);
    assert.equal(all.meta.total, 2);
    assert.deepEqual(new Set(all.data.map((p) => p._id)), new Set([String(a._id), String(b._id)]));
    const own = await request(base, advisor);
    assert.equal(own.meta.total, 2);
    assert.ok(own.data.every((p) => p.advisor._id === String(advisor._id)));
    expectStatus(await request(`${base}/${draft._id}`, coordinator), 404);
    expectStatus(await request(`${base}/${draft._id}`, secondAdvisor), 404);
    expectStatus(await request(`${base}/${draft._id}`, advisor), 200);
    expectStatus(await request(`${base}/${a._id}`, secondAdvisor), 404);
    const detail = expectStatus(await request(`${base}/${a._id}`, coordinator), 200);
    assert.equal(detail.advisorDetails.email, advisor.email);
    assert.equal(JSON.stringify(detail).includes('passwordHash'), false);
    for (const [method, suffix, body] of [
      ['PATCH', '', { version: 2, terms: [], items: [] }],
      ['DELETE', '', { version: 2 }],
      ['POST', '/submit', { version: 2 }],
    ])
      expectStatus(await request(`${base}/${a._id}${suffix}`, coordinator, method, body), 403);
    expectStatus(await request(`${base}/options/${advising._id}`, coordinator), 403);
    expectStatus(
      await request(base, coordinator, 'POST', {
        student: String(advising._id),
        terms: [],
        items: [],
      }),
      403,
    );
    await models.User.updateOne(
      { _id: advisor._id },
      { $set: { 'advisorProfile.isInAdvisingSystem': false } },
    );
    expectStatus(await request(base, advisor), 403);
    expectStatus(await request(`${base}/${a._id}`, coordinator), 200);
    await models.User.updateOne({ _id: coordinator._id }, { $set: { isActive: false } });
    expectStatus(await request(base, coordinator), 401);
  },
);

test(
  'REQ-111: combined status/Advisor/Cairo submission dates filter before pagination and count',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const { request, coordinator, advisor, secondAdvisor, advising } = env;
    const start = await submitted(env, { submittedAt: new Date('2026-11-04T22:00:00Z') });
    const end = await submitted(env, { submittedAt: new Date('2026-11-05T21:59:59.999Z') });
    await submitted(env, { submittedAt: new Date('2026-11-04T21:59:59.999Z') });
    await submitted(env, { submittedAt: new Date('2026-11-05T22:00:00Z') });
    await submitted(env, { status: 'ACCEPTED' });
    await models.GraduationPlan.create({
      advisor: secondAdvisor._id,
      student: advising._id,
      submittedAt: new Date('2026-11-05T10:00:00Z'),
    });
    const query = `status=SUBMITTED&advisor=${advisor._id}&submittedFrom=2026-11-05&submittedTo=2026-11-05&limit=1`;
    const first = await request(`${base}?${query}&page=1`, coordinator);
    expectStatus(first, 200);
    assert.equal(first.meta.total, 2);
    assert.equal(first.data[0]._id, String(end._id));
    const second = await request(`${base}?${query}&page=2`, coordinator);
    assert.equal(second.meta.total, 2);
    assert.equal(second.data[0]._id, String(start._id));
    assert.equal(
      (await request(`${base}?advisor=${secondAdvisor._id}`, coordinator)).meta.total,
      0,
    );
    const options = expectStatus(await request(`${base}/advisors`, coordinator), 200);
    assert.deepEqual(
      options.map((a) => a._id),
      [String(advisor._id)],
    );
    expectStatus(await request(`${base}/advisors`, advisor), 403);
    assert.equal((await request(`${base}?status=ACCEPTED`, coordinator)).meta.total, 1);
    for (const q of [
      'status=DRAFT',
      'advisor=invalid',
      'submittedFrom=2026-02-30',
      'submittedFrom=2026-11-06&submittedTo=2026-11-05',
    ])
      expectStatus(await request(`${base}?${q}`, coordinator), 400);
  },
);

test(
  'REQ-112: ID/name/GUC email searches combine with filters and never expose private results/counts',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const { request, coordinator, advisor, secondAdvisor, advising } = env;
    await submitted(env);
    await submitted(env, { status: 'ACCEPTED' });
    await models.GraduationPlan.create({ student: advising._id, advisor: secondAdvisor._id });
    for (const search of [
      advising.studentProfile.studentId,
      advisor.fullName.toUpperCase(),
      advisor.email.toUpperCase(),
    ]) {
      const result = await request(
        `${base}?search=${encodeURIComponent(search)}&status=SUBMITTED&advisor=${advisor._id}&submittedFrom=2026-11-05&submittedTo=2026-11-05&limit=1`,
        coordinator,
      );
      expectStatus(result, 200);
      assert.equal(result.meta.total, 1);
      assert.equal(result.data.length, 1);
    }
    for (const search of [secondAdvisor.email, '.*', 'no-such-student']) {
      const result = await request(`${base}?search=${encodeURIComponent(search)}`, coordinator);
      expectStatus(result, 200);
      assert.equal(result.meta.total, 0);
      assert.deepEqual(result.data, []);
    }
    const paged = await request(
      `${base}?search=${encodeURIComponent(advisor.email)}&limit=1&page=2`,
      coordinator,
    );
    assert.equal(paged.meta.total, 2);
    assert.equal(paged.data.length, 1);
  },
);

test(
  'REQ-113: rejection restores private creator editing; resubmission preserves history; acceptance locks plan',
  databaseOptions,
  async (t) => {
    const env = await academicFixture(t);
    const { request, plan, advisor, secondAdvisor, coordinator, advising, admin, normal, content } =
      env;
    const path = `${base}/${plan._id}`;
    // REQ-114: a real submitted plan stays hidden until the Coordinator accepts it.
    expectStatus(await request(path, advising), 404);
    const input = {
      version: plan.version,
      decision: 'REJECTED',
      responseNote: 'Correct the proposed placement',
    };
    for (const actor of [advisor, secondAdvisor, advising, normal, admin])
      expectStatus(await request(`${path}/decide`, actor, 'POST', input), 403);
    expectStatus(await request(`${path}/decide`, null, 'POST', input), 401);
    for (const change of [
      { responseNote: ' ' },
      { responseNote: 'a'.repeat(3001) },
      { decision: 'ACCEPTED' },
      { version: 0 },
      { advisor: String(secondAdvisor._id) },
    ])
      expectStatus(
        await request(`${path}/decide`, coordinator, 'POST', { ...input, ...change }),
        400,
      );
    expectStatus(
      await request(`${path}/decide`, coordinator, 'POST', { ...input, version: plan.version - 1 }),
      409,
    );
    const rejected = expectStatus(await request(`${path}/decide`, coordinator, 'POST', input), 200);
    assert.equal(rejected.status, 'DRAFT');
    assert.equal(rejected.items, undefined);
    assert.equal(rejected.review.decision, 'REJECTED');
    expectStatus(await request(path, coordinator), 404);
    assert.equal(
      (await request(`${base}?search=${advising.studentProfile.studentId}`, coordinator)).meta
        .total,
      0,
    );
    expectStatus(await request(path, secondAdvisor), 404);
    expectStatus(
      await request(path, secondAdvisor, 'PATCH', { ...content, version: rejected.version }),
      404,
    );
    const returned = expectStatus(await request(path, advisor), 200);
    assert.equal(returned.advisor, String(advisor._id));
    assert.equal(returned.submittedAt, null);
    const prior = JSON.stringify(returned.reviews[0]);
    const edited = expectStatus(
      await request(path, advisor, 'PATCH', { ...content, items: [], version: returned.version }),
      200,
    );
    assert.deepEqual(edited.items, []);
    assert.equal(JSON.stringify(edited.reviews[0]), prior);
    expectStatus(
      await request(`${path}/submit`, advisor, 'POST', { version: edited.version }),
      409,
    );
    const saved = expectStatus(
      await request(path, advisor, 'PATCH', { ...content, version: edited.version }),
      200,
    );
    const resubmitted = expectStatus(
      await request(`${path}/submit`, advisor, 'POST', { version: saved.version }),
      200,
    );
    assert.equal(resubmitted.reviews.length, 2);
    assert.equal(JSON.stringify(resubmitted.reviews[0]), prior);
    expectStatus(await request(`${path}/decide`, coordinator, 'POST', input), 409);
    const accepted = expectStatus(
      await request(`${path}/decide`, coordinator, 'POST', {
        version: resubmitted.version,
        decision: 'APPROVED',
        responseNote: '  Confirmed all remaining requirements fit within one year  ',
      }),
      200,
    );
    assert.equal(accepted.status, 'ACCEPTED');
    const stored = expectStatus(await request(path, coordinator), 200);
    const studentPlan = expectStatus(await request(path, advising), 200);
    assert.equal(studentPlan.reviews.length, 1);
    assert.equal(studentPlan.reviews[0].decision, 'APPROVED');
    assert.equal(stored.reviews[1].decision, 'APPROVED');
    assert.equal(stored.reviews[1].decidedBy, String(coordinator._id));
    assert.ok(stored.reviews[1].decidedAt);
    assert.equal(
      stored.reviews[1].responseNote,
      'Confirmed all remaining requirements fit within one year',
    );
    assert.equal(JSON.stringify(stored.reviews[0]), prior);
    expectStatus(
      await request(path, advisor, 'PATCH', { ...content, version: accepted.version }),
      409,
    );
    expectStatus(await request(path, advisor, 'DELETE', { version: accepted.version }), 409);
    expectStatus(
      await request(`${path}/submit`, advisor, 'POST', { version: accepted.version }),
      409,
    );
    expectStatus(
      await request(`${path}/decide`, coordinator, 'POST', { ...input, version: accepted.version }),
      409,
    );
    assert.equal(
      (await models.CourseResult.findOne({ student: advising._id, course: env.remaining._id }))
        .status,
      'FAILED',
    );
    assert.equal(
      await models.Notification.countDocuments({
        user: advisor._id,
        type: 'GRADUATION_PLAN_DECISION',
      }),
      2,
    );
  },
);

test(
  'REQ-113: acceptance revalidates offerings, curriculum and one-year boundary; rejection still works',
  databaseOptions,
  async (t) => {
    const env = await academicFixture(t);
    const { request, coordinator, plan, offering, term, remaining } = env;
    const path = `${base}/${plan._id}/decide`;
    const input = { version: plan.version, decision: 'APPROVED', responseNote: 'Verified' };
    await models.CourseOffering.updateOne({ _id: offering._id }, { $set: { isPublished: false } });
    expectStatus(await request(path, coordinator, 'POST', input), 409);
    await models.CourseOffering.updateOne({ _id: offering._id }, { $set: { isPublished: true } });
    await models.Course.updateOne(
      { _id: remaining._id },
      { $set: { prerequisites: ['UNKNOWN 999'] } },
    );
    expectStatus(await request(path, coordinator, 'POST', input), 409);
    await models.Course.updateOne({ _id: remaining._id }, { $set: { prerequisites: [] } });
    await models.AcademicTerm.updateOne(
      { _id: term._id },
      { $set: { endDate: new Date('2027-09-02') } },
    );
    expectStatus(await request(path, coordinator, 'POST', input), 409);
    let stored = await models.GraduationPlan.findById(plan._id).lean();
    assert.equal(stored.status, 'SUBMITTED');
    assert.equal(stored.version, plan.version);
    assert.equal(stored.reviews[0].decision, null);
    expectStatus(
      await request(path, coordinator, 'POST', {
        ...input,
        decision: 'REJECTED',
        responseNote: 'Correct academic issues',
      }),
      200,
    );
    stored = await models.GraduationPlan.findById(plan._id).lean();
    assert.equal(stored.status, 'DRAFT');
  },
);

test(
  'REQ-113: competing decisions commit once and an inconsistent snapshot is never decided',
  databaseOptions,
  async (t) => {
    const env = await academicFixture(t);
    const { request, coordinator, plan } = env;
    const input = {
      version: plan.version,
      decision: 'APPROVED',
      responseNote: 'Confirmed within one year',
    };
    const results = await Promise.all(
      [1, 2].map(() => request(`${base}/${plan._id}/decide`, coordinator, 'POST', input)),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await models.Notification.countDocuments({ type: 'GRADUATION_PLAN_DECISION' }), 1);
    const bad = await submitted(env);
    await models.GraduationPlan.updateOne(
      { _id: bad._id },
      { $set: { 'reviews.0.submissionVersion': 1 } },
    );
    expectStatus(
      await request(`${base}/${bad._id}/decide`, coordinator, 'POST', {
        ...input,
        version: 2,
        decision: 'REJECTED',
      }),
      409,
    );
  },
);

test(
  'REQ-113: acceptance revalidates an approved exit exception without altering it or academic history',
  databaseOptions,
  async (t) => {
    const env = await academicFixture(t, { createSubmittedPlan: false });
    const { request, advisor, coordinator, advising, term, remaining, offering } = env;
    const terms = [String(term._id)];
    for (const [season, startDate, endDate] of [
      ['SPRING', '2027-02-02', '2027-06-01'],
      ['SUMMER', '2027-06-02', '2027-08-30'],
    ]) {
      const future = await models.AcademicTerm.create({
        season,
        academicYear: '2026/2027',
        startDate,
        endDate,
        teachingStartDate: startDate,
        teachingEndDate: endDate,
        advisingDeadline: startDate,
        swapDeadline: startDate,
      });
      terms.push(String(future._id));
    }
    await models.CourseOffering.updateOne({ _id: offering._id }, { $set: { isPublished: false } });
    const exit = expectStatus(
      await request(`${base}/exit-exams`, advisor, 'POST', {
        student: String(advising._id),
        course: String(remaining._id),
        terms,
        reason: 'No published repeat exists across these three terms',
      }),
      201,
    );
    expectStatus(
      await request(`${base}/exit-exams/${exit._id}/decide`, coordinator, 'POST', {
        version: exit.version,
        decision: 'APPROVED',
        responseNote: 'Verified single failure and no repeat offering',
      }),
      200,
    );
    const exitBefore = JSON.stringify(await models.ExitExamRequest.findById(exit._id).lean());
    const historyBefore = JSON.stringify(
      await models.CourseResult.find({ student: advising._id }).sort({ _id: 1 }).lean(),
    );
    const draft = expectStatus(
      await request(base, advisor, 'POST', {
        student: String(advising._id),
        terms,
        items: [],
        exitExamRequest: exit._id,
      }),
      201,
    );
    const plan = expectStatus(
      await request(`${base}/${draft._id}/submit`, advisor, 'POST', { version: draft.version }),
      200,
    );
    const input = {
      version: plan.version,
      decision: 'APPROVED',
      responseNote: 'Confirmed one-year plan with approved exit exception',
    };
    // An approval from Batch 1 must be rechecked if repeat offerings change after submission.
    await models.CourseOffering.updateOne({ _id: offering._id }, { $set: { isPublished: true } });
    expectStatus(await request(`${base}/${plan._id}/decide`, coordinator, 'POST', input), 409);
    await models.CourseOffering.updateOne({ _id: offering._id }, { $set: { isPublished: false } });
    const accepted = expectStatus(
      await request(`${base}/${plan._id}/decide`, coordinator, 'POST', input),
      200,
    );
    assert.equal(accepted.status, 'ACCEPTED');
    assert.equal(
      JSON.stringify(await models.ExitExamRequest.findById(exit._id).lean()),
      exitBefore,
    );
    assert.equal(
      JSON.stringify(
        await models.CourseResult.find({ student: advising._id }).sort({ _id: 1 }).lean(),
      ),
      historyBefore,
    );
  },
);
