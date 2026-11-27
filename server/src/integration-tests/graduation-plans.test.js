import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  startTestEnvironment,
  expectStatus,
  models,
} from './helpers/graduationTestEnvironment.js';
import { curriculumCodes } from '../services/graduationAcademic.service.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { ExitExamRequest } from '../models/ExitExamRequest.js';

// REQ-104/106: an incomplete draft must retain the exact course/term assignment.
test(
  'saving one draft assignment persists through PATCH and a fresh GET',
  databaseOptions,
  async (t) => {
    const { request, advisor, advising, term } = await startTestEnvironment(t);
    const course = await models.Course.create({
      code: 'CSEN 102',
      name: 'Introduction to Computer Science',
      creditHours: 4,
      lectureHours: 2,
      tutorialHours: 2,
      labHours: 0,
      type: 'CORE',
      faculty: 'MET',
      majors: ['CS'],
      recommendedSemester: 1,
      offeringSeasons: ['WINTER'],
      prerequisites: [],
    });
    const draft = expectStatus(
      await request('/graduation-plans', advisor, 'POST', {
        student: String(advising._id),
        terms: [],
        items: [],
      }),
      201,
    );
    // Same JSON body as Save draft, with only one configured term and no complete plan.
    const payload = {
      items: [{ course: String(course._id), term: String(term._id) }],
      terms: [String(term._id)],
      exitExamRequest: null,
      version: draft.version,
    };
    const path = `/graduation-plans/${draft._id}`;
    const saved = expectStatus(await request(path, advisor, 'PATCH', payload), 200);
    assert.deepEqual(saved.items, payload.items);
    assert.equal(saved.version, draft.version + 1);
    assert.equal(saved.status, 'DRAFT');
    const stored = await GraduationPlan.findById(draft._id).lean();
    assert.deepEqual(JSON.parse(JSON.stringify(stored.items)), payload.items);
    assert.deepEqual(stored.terms.map(String), payload.terms);
    const reloaded = expectStatus(await request(path, advisor), 200);
    assert.deepEqual(reloaded.items, payload.items);
    assert.deepEqual(reloaded.terms, payload.terms);
    assert.equal(reloaded.status, 'DRAFT');
    assert.equal(reloaded.version, saved.version);
    expectStatus(await request(`${path}/submit`, advisor, 'POST', { version: saved.version }), 409);
  },
);

// REQ-103–109: the helper creates and drops ONLY a random test database.
test(
  'graduation workflow persists through HTTP with private drafts and exit decisions',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const { request, advisor, secondAdvisor, coordinator, advising, normal, admin, term } = env;
    const { Course, CourseResult, AcademicTerm, Notification } = models;
    const future = [];
    for (const [season, startDate, endDate] of [
      ['SPRING', '2027-02-02', '2027-06-01'],
      ['SUMMER', '2027-06-02', '2027-08-30'],
    ]) {
      future.push(
        await AcademicTerm.create({
          season,
          academicYear: '2026/2027',
          startDate,
          endDate,
          teachingStartDate: startDate,
          teachingEndDate: endDate,
          advisingDeadline: startDate,
          swapDeadline: startDate,
        }),
      );
    }
    const terms = [term, ...future].map((v) => String(v._id));
    const courses = await Course.insertMany(
      curriculumCodes('CS').map((code) => ({
        code,
        name: code,
        creditHours: 4,
        lectureHours: 2,
        tutorialHours: 2,
        labHours: 0,
        type: 'CORE',
        faculty: 'MET',
        majors: ['CS'],
        recommendedSemester: 3,
        offeringSeasons: ['WINTER'],
        prerequisites: [],
      })),
    );
    const failed = courses.find((c) => c.code === 'MATH 103');
    for (let i = 0; i < 4; i++)
      courses.push(
        await Course.create({
          code: `TEST ${900 + i}`,
          name: `Elective ${i}`,
          creditHours: 4,
          lectureHours: 2,
          tutorialHours: 2,
          labHours: 0,
          type: 'ELECTIVE',
          faculty: 'MET',
          majors: ['CS'],
          recommendedSemester: 9,
          offeringSeasons: ['WINTER'],
          prerequisites: [],
        }),
      );
    const courseResults = courses.map((course) => ({
      course: course._id,
      academicYear: '2025/2026',
      period: 'WINTER',
      grade: course === failed ? 'F' : 'A',
      status: course === failed ? 'FAILED' : 'PASSED',
      creditHours: course.creditHours,
    }));
    await CourseResult.insertMany(
      courseResults.map((result) => ({ ...result, student: advising._id })),
    );
    const base = '/graduation-plans';
    const body = { student: String(advising._id), terms: [], items: [] };
    expectStatus(await request(base, null), 401);
    for (const actor of [coordinator, normal, admin])
      expectStatus(await request(base, actor, 'POST', body), 403);
    expectStatus(
      await request(base, advisor, 'POST', { ...body, advisor: String(secondAdvisor._id) }),
      400,
    );
    const draft = expectStatus(await request(base, advisor, 'POST', body), 201);
    assert.equal((await GraduationPlan.findById(draft._id)).status, 'DRAFT');
    expectStatus(await request(`${base}/${draft._id}`, secondAdvisor), 404);
    assert.equal(expectStatus(await request(base, secondAdvisor), 200).length, 0);
    expectStatus(await request(`${base}/${draft._id}`, coordinator), 404);
    const saved = expectStatus(
      await request(`${base}/${draft._id}`, advisor, 'PATCH', { terms, items: [], version: 1 }),
      200,
    );
    assert.equal(saved.version, 2);
    expectStatus(
      await request(`${base}/${draft._id}`, advisor, 'PATCH', { terms, items: [], version: 1 }),
      409,
    );
    expectStatus(
      await request(`${base}/${draft._id}/submit`, advisor, 'POST', { version: 2 }),
      409,
    );
    const exitBody = {
      student: String(advising._id),
      course: String(failed._id),
      terms,
      reason: 'No published repeat in any next term',
    };
    const exit = expectStatus(await request(`${base}/exit-exams`, advisor, 'POST', exitBody), 201);
    expectStatus(
      await request(`${base}/exit-exams/${exit._id}/decide`, advisor, 'POST', {
        version: 1,
        decision: 'APPROVED',
        responseNote: 'Verified',
      }),
      403,
    );
    expectStatus(
      await request(`${base}/exit-exams/${exit._id}/decide`, coordinator, 'POST', {
        version: 1,
        decision: 'APPROVED',
        responseNote: '',
      }),
      400,
    );
    expectStatus(
      await request(`${base}/exit-exams/${exit._id}/decide`, coordinator, 'POST', {
        version: 1,
        decision: 'APPROVED',
        responseNote: 'Verified academic history and absence of offerings',
      }),
      200,
    );
    expectStatus(
      await request(`${base}/exit-exams/${exit._id}/decide`, coordinator, 'POST', {
        version: 1,
        decision: 'REJECTED',
        responseNote: 'Stale',
      }),
      409,
    );
    const decision = await ExitExamRequest.findById(exit._id);
    assert.equal(String(decision.decidedBy), String(coordinator._id));
    assert.ok(decision.decidedAt);
    assert.equal(
      (await CourseResult.findOne({ student: advising._id, course: failed._id })).status,
      'FAILED',
    );
    expectStatus(
      await request(`${base}/${draft._id}`, advisor, 'PATCH', {
        terms,
        items: [],
        exitExamRequest: exit._id,
        version: 2,
      }),
      200,
    );
    const submitted = expectStatus(
      await request(`${base}/${draft._id}/submit`, advisor, 'POST', { version: 3 }),
      200,
    );
    assert.equal(submitted.status, 'SUBMITTED');
    assert.equal((await GraduationPlan.findById(draft._id)).reviews.length, 1);
    expectStatus(await request(`${base}/${draft._id}`, advisor, 'DELETE', { version: 4 }), 409);
    expectStatus(
      await request(`${base}/${draft._id}`, advisor, 'PATCH', { terms, items: [], version: 4 }),
      409,
    );
    const duplicate = await request(base, advisor, 'POST', body);
    expectStatus(duplicate, 409);
    assert.match(duplicate.message, /already has a graduation plan \(submitted\)/);

    const otherStudent = await models.User.create({
      fullName: 'Disposable Draft Student',
      email: 'disposable.draft@student.guc.edu.eg',
      passwordHash: advising.passwordHash,
      role: 'STUDENT',
      studentProfile: {
        studentId: '65-7103',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 10,
        gpa: 2,
      },
    });
    const otherBody = { ...body, student: String(otherStudent._id) };
    const disposable = expectStatus(await request(base, advisor, 'POST', otherBody), 201);
    expectStatus(
      await request(`${base}/${disposable._id}`, advisor, 'DELETE', { version: 2 }),
      409,
    );
    expectStatus(
      await request(`${base}/${disposable._id}`, advisor, 'DELETE', { version: 1 }),
      200,
    );
    assert.equal(await GraduationPlan.findById(disposable._id), null);
    assert.ok(
      await Notification.exists({ user: coordinator._id, title: 'Graduation plan submitted' }),
    );
    assert.ok(await Notification.exists({ user: advisor._id, type: 'EXIT_EXAM_DECISION' }));
    assert.ok(await Notification.exists({ user: advising._id, type: 'EXIT_EXAM_DECISION' }));

    // Use the student whose draft was deleted so the original submitted plan stays in place.
    await CourseResult.insertMany(
      courseResults.map((result) => ({ ...result, student: otherStudent._id })),
    );
    const pending = await ExitExamRequest.create({
      ...exitBody,
      student: otherStudent._id,
      advisor: advisor._id,
    });
    const decisions = await Promise.all(
      [1, 2].map(() =>
        request(`${base}/exit-exams/${pending._id}/decide`, coordinator, 'POST', {
          version: 1,
          decision: 'REJECTED',
          responseNote: 'Placement must be resolved by the Advisor',
        }),
      ),
    );
    assert.deepEqual(decisions.map((r) => r.status).sort(), [200, 409]);
    const rejected = await ExitExamRequest.findById(pending._id);
    assert.equal(rejected.status, 'REJECTED');
    assert.ok(rejected.decidedAt);
    const regular = expectStatus(await request(base, advisor, 'POST', otherBody), 201);
    expectStatus(
      await request(`${base}/${regular._id}`, advisor, 'PATCH', {
        terms,
        items: [],
        exitExamRequest: String(pending._id),
        version: 1,
      }),
      409,
    );
    await models.CourseOffering.create({
      course: failed._id,
      term: term._id,
      isPublished: true,
      instructors: ['P5 fixture instructor'],
      eligibleGroups: [{ major: 'CS', semester: 10 }],
    });
    const edits = await Promise.all(
      [1, 2].map(() =>
        request(`${base}/${regular._id}`, advisor, 'PATCH', {
          terms: [String(term._id)],
          items: [{ course: String(failed._id), term: String(term._id) }],
          version: 1,
        }),
      ),
    );
    assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409]);
    // Notification failure must roll back the state transition and snapshot.
    await models.User.updateOne({ _id: coordinator._id }, { $set: { isActive: false } });
    expectStatus(
      await request(`${base}/${regular._id}/submit`, advisor, 'POST', { version: 2 }),
      409,
    );
    const rolledBack = await GraduationPlan.findById(regular._id);
    assert.equal(rolledBack.status, 'DRAFT');
    assert.equal(rolledBack.version, 2);
    assert.equal(rolledBack.reviews.length, 0);
    await models.User.updateOne({ _id: coordinator._id }, { $set: { isActive: true } });
    expectStatus(
      await request(`${base}/${regular._id}/submit`, advisor, 'POST', { version: 2 }),
      200,
    );
  },
);
