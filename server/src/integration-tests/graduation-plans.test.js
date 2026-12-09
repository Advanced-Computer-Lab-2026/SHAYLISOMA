import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { WorkloadReliefRequest } from '../models/WorkloadReliefRequest.js';
import { AdvisorWorkforceConfiguration } from '../models/AdvisorWorkforceConfiguration.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { Notification } from '../models/Notification.js';
import { drainNotificationDeliveries } from '../services/notificationDelivery.service.js';
import { scanReliefRequests } from '../services/workloadRelief.service.js';
import { scanDelegationLifecycle } from '../services/advisorDelegationLifecycle.service.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import {
  databaseOptions,
  startTestEnvironment,
  expectStatus,
  models,
} from './helpers/graduationTestEnvironment.js';
import { curriculumCodes } from '../services/graduationAcademic.service.js';
import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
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

test(
  'private draft coverage allows only the named advisor to edit and submit',
  databaseOptions,
  async (t) => {
    const { request, advisor, secondAdvisor, coordinator, advising, term } =
      await startTestEnvironment(t);
    const other = await models.User.create({
      fullName: 'Unrelated Advisor',
      email: 'unrelated@guc.edu.eg',
      passwordHash: 'unused-test-hash',
      role: 'ADVISOR',
      advisorProfile: { isInAdvisingSystem: true },
    });
    await models.User.updateOne(
      { _id: advising._id },
      { 'studentProfile.assignedAdvisor': advisor._id },
    );
    const requirements = curriculumCodes('CS');
    const courses = await models.Course.insertMany(
      [...requirements, 'TEST 900', 'TEST 901', 'TEST 902', 'TEST 903'].map((code) => ({
        code,
        name: code,
        creditHours: 4,
        lectureHours: 2,
        tutorialHours: 2,
        labHours: 0,
        type: requirements.includes(code) ? 'CORE' : 'ELECTIVE',
        faculty: 'MET',
        majors: ['CS'],
        recommendedSemester: 9,
        offeringSeasons: ['WINTER'],
        prerequisites: [],
      })),
    );
    const remainingCourse = courses[0];
    await models.CourseOffering.create({
      course: remainingCourse._id,
      term: term._id,
      instructors: ['Fixture instructor'],
      isPublished: true,
    });
    await models.CourseResult.insertMany(
      courses
        .filter((course) => course !== remainingCourse)
        .map((course) => ({
          student: advising._id,
          course: course._id,
          academicYear: '2025/2026',
          period: 'WINTER',
          grade: 'A',
          status: 'PASSED',
          creditHours: course.creditHours,
        })),
    );
    const draft = expectStatus(
      await request('/graduation-plans', advisor, 'POST', {
        student: String(advising._id),
        terms: [],
        items: [],
      }),
      201,
    );
    const path = '/graduation-plans/' + draft._id;
    const base = '/advisor-workload';
    const list = () => request(base + '/delegatable-cases', coordinator);
    const points = async (actor) =>
      expectStatus(await request(base, coordinator), 200).advisors.find(
        ({ _id }) => _id === String(actor._id),
      ).breakdown.GRADUATION_DRAFT.points;
    const consent = (version) =>
      request(path + '/coverage', advisor, 'POST', {
        recipientId: String(secondAdvisor._id),
        version,
      });
    assert.equal(
      expectStatus(await list(), 200).some((entry) => entry.kind === 'GRADUATION_DRAFT'),
      false,
    );
    expectStatus(await request(path, coordinator), 404);
    expectStatus(await request(path, secondAdvisor), 404);
    expectStatus(
      await request(path + '/coverage', other, 'POST', {
        recipientId: String(secondAdvisor._id),
        version: draft.version,
      }),
      404,
    );
    expectStatus(await consent(draft.version + 1), 409);
    const approve = async (version, existingConsent = false) => {
      if (!existingConsent) expectStatus(await consent(version), 200);
      const item = expectStatus(await list(), 200).find(
        (entry) => entry.kind === 'GRADUATION_DRAFT',
      );
      assert.ok(item);
      const plan = expectStatus(
        await request(base + '/direct-delegation-preview?caseId=' + item._id, coordinator),
        200,
      );
      const [proposal] = plan.recommendations;
      assert.deepEqual(
        proposal.eligibleRecipients.map(({ _id }) => _id),
        [String(secondAdvisor._id)],
      );
      assert.ok(!JSON.stringify(plan).includes(draft._id));
      assert.ok(!JSON.stringify(plan).includes(String(advising._id)));
      const executed = expectStatus(
        await request(base + '/optimization-preview/approve', coordinator, 'POST', {
          snapshotId: plan.snapshotId,
          directCaseId: item._id,
          caseIds: [item._id],
          idempotencyKey: randomUUID(),
          hours: 24,
          reason: 'Graduation planning coverage',
        }),
        200,
      );
      const [grant] = executed.delegations;
      assert.equal(grant.source, null);
      assert.equal(grant.student, null);
      return grant;
    };
    const initial = await approve(draft.version);
    expectStatus(await request(path, coordinator), 404);
    expectStatus(await request(path, other), 404);
    const edit = {
      terms: [String(term._id)],
      items: [{ course: String(remainingCourse._id), term: String(term._id) }],
      exitExamRequest: null,
      version: draft.version,
    };
    expectStatus(await request(path, other, 'PATCH', edit), 404);
    expectStatus(await request(path, secondAdvisor, 'DELETE', { version: draft.version }), 404);
    assert.equal(expectStatus(await request(path, secondAdvisor), 200).delegated, true);
    expectStatus(await request(path + '/delegated-options', secondAdvisor), 200);
    assert.equal(
      expectStatus(await request(base + '/me/delegations', secondAdvisor), 200)[0].source,
      draft._id,
    );
    assert.equal(await points(advisor), 0);
    assert.equal(await points(secondAdvisor), 6);
    expectStatus(
      await request(path, secondAdvisor, 'PATCH', { ...edit, version: draft.version + 1 }),
      409,
    );
    const saved = expectStatus(await request(path, secondAdvisor, 'PATCH', edit), 200);
    assert.equal(saved.advisor, String(advisor._id));
    assert.deepEqual(expectStatus(await request(path, secondAdvisor), 200).items, edit.items);
    await AdvisorCaseDelegation.updateOne(
      { _id: initial._id },
      { expiresAt: new Date(Date.now() - 1000) },
    );
    expectStatus(await request(path, secondAdvisor), 404);
    expectStatus(
      await request(path, secondAdvisor, 'PATCH', { ...edit, version: saved.version }),
      404,
    );
    assert.equal(await points(advisor), 6);
    const revoked = await approve(saved.version);
    expectStatus(await request(path + '/coverage', advisor, 'DELETE'), 200);
    expectStatus(
      await request(path + '/submit', secondAdvisor, 'POST', { version: saved.version }),
      404,
    );
    assert.equal((await AdvisorCaseDelegation.findById(revoked._id)).status, 'REVOKED');
    await AdvisorWorkforceConfiguration.create({
      _id: advisor._id,
      capacity: 5,
      updatedBy: coordinator._id,
      revision: 1,
    });
    const reliefApi = base + '/relief-requests';
    const relief = expectStatus(
      await request(reliefApi, coordinator, 'POST', {
        advisorId: String(advisor._id),
        requestedPoints: 1,
      }),
      201,
    );
    const grantPermission = expectStatus(
      await request(reliefApi + '/' + relief._id + '/respond', advisor, 'POST', {
        action: 'AUTHORIZE',
        drafts: [
          { draftId: draft._id, version: saved.version, recipientId: String(secondAdvisor._id) },
        ],
      }),
      200,
    );
    assert.equal(grantPermission.status, 'AUTHORIZED');
    const completed = await approve(saved.version, true);
    assert.equal(completed.reliefRequest, relief._id);
    const submitted = expectStatus(
      await request(path + '/submit', secondAdvisor, 'POST', { version: saved.version }),
      200,
    );
    assert.equal(submitted.status, 'SUBMITTED');
    assert.equal(submitted.advisor, String(advisor._id));
    expectStatus(await request(path, coordinator), 200);
    expectStatus(await request(path, secondAdvisor), 404);
    expectStatus(await request(path + '/delegated-options', secondAdvisor), 404);
    assert.equal(await points(secondAdvisor), 0);
    const history = await AdvisorCaseDelegation.findById(completed._id).lean();
    assert.equal(history.status, 'COMPLETED');
    const resolved = expectStatus(await request(reliefApi + '/' + relief._id, coordinator), 200);
    assert.equal(resolved.status, 'RESOLVED');
    assert.equal(resolved.history.at(-1).workloadPoints, 0);
    assert.ok(
      history.history.some(
        (event) =>
          event.outcome === 'SUBMIT_DRAFT:' + submitted.version &&
          String(event.actor) === String(secondAdvisor._id),
      ),
    );
    const editedHistory = await AdvisorCaseDelegation.findById(initial._id).lean();
    assert.ok(
      editedHistory.history.some(
        (event) =>
          event.outcome === 'EDIT_DRAFT:' + saved.version &&
          String(event.actor) === String(secondAdvisor._id),
      ),
    );
    assert.equal(
      String((await models.User.findById(advising._id)).studentProfile.assignedAdvisor),
      String(advisor._id),
    );
  },
);

test(
  'workload relief preserves private drafts and sends transactional notification and history events',
  databaseOptions,
  async (t) => {
    const { request, advisor, coordinator, secondAdvisor, advising, normal } =
      await startTestEnvironment(t);
    const { User } = models;
    const secondStudent = await User.create({
      fullName: 'Coverage Student',
      email: 'coverage.fixture@student.guc.edu.eg',
      role: 'STUDENT',
      passwordHash: 'unused-test-hash',
      studentProfile: {
        studentId: '65-7109',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 10,
        gpa: 2,
        assignedAdvisor: advisor._id,
      },
    });
    await AdvisorWorkforceConfiguration.create({
      _id: advisor._id,
      capacity: 2,
      updatedBy: coordinator._id,
      revision: 1,
    });
    const makeDraft = async (student) =>
      expectStatus(
        await request('/graduation-plans', advisor, 'POST', {
          student: String(student._id),
          terms: [],
          items: [],
        }),
        201,
      );
    const [first, second] = [await makeDraft(advising), await makeDraft(secondStudent)];
    const base = '/advisor-workload';
    const route = base + '/relief-requests';
    const summary = expectStatus(
      await request(base + '/relief-preview/' + advisor._id, coordinator),
      200,
    );
    assert.equal(summary.excess, 10);
    assert.equal(summary.permissionCount, 2);
    assert.equal(summary.plan.recommendations.length, 0);
    assert.ok(!JSON.stringify(summary).includes(first._id));
    const input = {
      advisorId: String(advisor._id),
      requestedPoints: 10,
      explanation: 'Help with end of term workload',
    };
    expectStatus(await request(route, normal, 'POST', input), 403);
    const opened = expectStatus(await request(route, coordinator, 'POST', input), 201);
    const path = route + '/' + opened._id;
    expectStatus(await request(route, coordinator, 'POST', input), 409);
    expectStatus(await request(path, secondAdvisor), 404);
    expectStatus(await request(path + '/respond', coordinator, 'POST', { action: 'DECLINE' }), 403);
    assert.ok(
      !JSON.stringify(expectStatus(await request(path, coordinator), 200)).includes(first._id),
    );
    const owned = expectStatus(await request(path, advisor), 200);
    assert.deepEqual(
      owned.draftOptions.map((option) => option._id).sort(),
      [first._id, second._id].sort(),
    );
    const choice = {
      draftId: first._id,
      recipientId: String(secondAdvisor._id),
      version: first.version,
    };
    expectStatus(
      await request(path + '/respond', advisor, 'POST', {
        action: 'AUTHORIZE',
        drafts: [{ ...choice, version: first.version + 1 }],
      }),
      409,
    );
    assert.equal(
      await NotificationDelivery.countDocuments({
        eventType: /^DELEGATOR_COVERAGE_/,
        channel: 'IN_APP',
      }),
      1,
    );
    const authorized = expectStatus(
      await request(path + '/respond', advisor, 'POST', { action: 'AUTHORIZE', drafts: [choice] }),
      200,
    );
    assert.equal(authorized.status, 'PARTIALLY_AUTHORIZED');
    const ready = expectStatus(await request(path, coordinator), 200).ready;
    assert.equal(ready.length, 1);
    const caseId = ready[0].caseId;
    const preview = expectStatus(
      await request(base + '/direct-delegation-preview?caseId=' + caseId, coordinator),
      200,
    );
    assert.equal(preview.recommendations[0].proposedAdvisor._id, String(secondAdvisor._id));
    const approval = {
      directCaseId: caseId,
      caseIds: [caseId],
      snapshotId: preview.snapshotId,
      hours: 72,
      reason: 'Temporary graduation coverage',
      idempotencyKey: randomUUID(),
    };
    const reply = expectStatus(
      await request(base + '/optimization-preview/approve', coordinator, 'POST', approval),
      200,
    );
    const [grant] = reply.delegations;
    assert.equal(grant.reliefRequest, opened._id);
    assert.equal(grant.source, null);
    assert.equal(grant.workloadImpact.points, 6);
    assert.equal(expectStatus(await request(path, coordinator), 200).status, 'DELEGATED');
    assert.equal(
      expectStatus(
        await request(base + '/optimization-preview/approve', coordinator, 'POST', approval),
        200,
      ).replayed,
      true,
    );
    const send = () => assert.fail('Delegator notices must remain in app');
    await drainNotificationDeliveries({ send });
    assert.equal(await Notification.countDocuments({ type: 'DELEGATOR_APPROVED' }), 3);
    assert.equal(
      await Notification.countDocuments({
        user: advisor._id,
        type: 'DELEGATOR_COVERAGE_AWAITING_PERMISSION',
        link: '/delegated-work?coverage=' + opened._id,
      }),
      1,
    );
    const reminder = new Date(Date.parse(grant.expiresAt) - 3_600_000);
    await scanDelegationLifecycle(reminder);
    await scanDelegationLifecycle(reminder);
    await drainNotificationDeliveries({ now: reminder, send });
    assert.equal(
      await Notification.countDocuments({ user: secondAdvisor._id, type: 'DELEGATOR_REMINDER' }),
      1,
    );
    await scanDelegationLifecycle(new Date(grant.expiresAt));
    await drainNotificationDeliveries({ send });
    assert.equal(await Notification.countDocuments({ type: 'DELEGATOR_EXPIRED' }), 3);
    assert.equal(expectStatus(await request(path, coordinator), 200).status, 'EXPIRED');
    const history = expectStatus(
      await request(base + '/delegation-history?kind=GRADUATION_DRAFT&status=EXPIRED', coordinator),
      200,
    );
    assert.equal(history[0]._id, grant._id);
    assert.equal(history[0].student, null);
    assert.equal(history[0].history.at(-1).outcome, 'RESPONSIBILITY_RETURNED');
    expectStatus(await request(base + '/delegation-history', normal), 403);
    const declined = expectStatus(await request(route, coordinator, 'POST', input), 201);
    assert.equal(
      expectStatus(
        await request(route + '/' + declined._id + '/respond', advisor, 'POST', {
          action: 'DECLINE',
        }),
        200,
      ).status,
      'DECLINED',
    );
    const cancelled = expectStatus(await request(route, coordinator, 'POST', input), 201);
    assert.equal(
      expectStatus(
        await request(route + '/' + cancelled._id + '/respond', coordinator, 'POST', {
          action: 'CANCEL',
        }),
        200,
      ).status,
      'CANCELLED',
    );
    const expiring = expectStatus(await request(route, coordinator, 'POST', input), 201);
    await WorkloadReliefRequest.updateOne(
      { _id: expiring._id },
      { expiresAt: new Date(Date.now() - 1000) },
    );
    await scanReliefRequests();
    assert.equal(
      expectStatus(await request(route + '/' + expiring._id, coordinator), 200).status,
      'EXPIRED',
    );
  },
);

test(
  'Coordinator reviews and delegates two existing authorizations through the relief workflow',
  databaseOptions,
  async (t) => {
    const { request, advisor, coordinator, secondAdvisor, advising } =
      await startTestEnvironment(t);
    const { User } = models;
    const recipient = await User.create({
      fullName: 'Third Coverage Advisor',
      email: 'third.coverage@guc.edu.eg',
      role: 'ADVISOR',
      passwordHash: 'unused-fixture-hash',
      advisorProfile: { isInAdvisingSystem: true },
    });
    const students = [advising];
    for (let index = 0; index < 4; index++) {
      students.push(
        await User.create({
          fullName: 'Coverage fixture ' + index,
          email: 'two-draft-' + index + '@student.guc.edu.eg',
          passwordHash: 'unused-fixture-hash',
          role: 'STUDENT',
          studentProfile: {
            studentId: '65-72' + (10 + index),
            studentType: 'ADVISING',
            major: 'CS',
            currentSemester: 10,
            gpa: 2,
            assignedAdvisor: advisor._id,
          },
        }),
      );
    }
    const drafts = [];
    for (const student of students) {
      drafts.push(
        expectStatus(
          await request('/graduation-plans', advisor, 'POST', {
            student: String(student._id),
            terms: [],
            items: [],
          }),
          201,
        ),
      );
    }
    const base = '/advisor-workload';
    const sourceLoad = async () =>
      expectStatus(await request(base, coordinator), 200).advisors.find(
        (row) => row._id === String(advisor._id),
      ).weightedWorkload;
    assert.equal(await sourceLoad(), 30);
    const opened = expectStatus(
      await request(base + '/relief-requests', coordinator, 'POST', {
        advisorId: String(advisor._id),
        requestedPoints: 10,
      }),
      201,
    );
    const path = base + '/relief-requests/' + opened._id;
    const { draftOptions, suggested, suggestedPoints } = expectStatus(
      await request(path, advisor),
      200,
    );
    assert.equal(suggested.length, 2);
    assert.equal(suggestedPoints, 12);
    assert.equal(expectStatus(await request(path, coordinator), 200).status, 'AWAITING_PERMISSION');
    assert.equal(await AdvisorCaseDelegation.countDocuments({ reliefRequest: opened._id }), 0);
    const receivers = [secondAdvisor, recipient];
    const selections = drafts.slice(0, 2).map((draft, index) => {
      const option = draftOptions.find((row) => row._id === draft._id);
      assert.ok(option?.recipients.some((row) => row._id === String(receivers[index]._id)));
      return {
        draftId: option._id,
        version: option.version,
        recipientId: String(receivers[index]._id),
      };
    });
    assert.equal(
      expectStatus(
        await request(path + '/respond', advisor, 'POST', {
          action: 'AUTHORIZE',
          drafts: selections,
        }),
        200,
      ).status,
      'AUTHORIZED',
    );
    const authorView = expectStatus(await request(path, advisor), 200);
    assert.equal(authorView.status, 'AUTHORIZED');
    assert.equal(authorView.ready, undefined);
    assert.equal(authorView.blocked, undefined);
    assert.equal(await sourceLoad(), 30);

    const configuration = base + '/configurations/' + secondAdvisor._id;
    expectStatus(
      await request(configuration, coordinator, 'PATCH', { revision: 0, capacity: 5 }),
      200,
    );
    const limited = expectStatus(await request(path, coordinator), 200);
    assert.equal(limited.ready.length, 1);
    assert.equal(limited.blocked.length, 1);
    assert.match(limited.blocked[0].reason, /5 points of capacity available.*needs 6/);
    expectStatus(
      await request(configuration, coordinator, 'PATCH', { revision: 1, capacity: 20 }),
      200,
    );

    const review = expectStatus(await request(path, coordinator), 200);
    assert.equal(review.ready.length, 2);
    assert.deepEqual(review.blocked, []);
    for (const selection of selections)
      assert.ok(!JSON.stringify(review).includes(selection.draftId));
    assert.equal(review.authorizedPoints, 12);
    assert.equal(review.executedPoints, 0);
    assert.equal(review.advisorSummary.workload, 30);
    assert.deepEqual(
      review.ready.map((row) => row.label),
      ['Graduation Draft 1', 'Graduation Draft 2'],
    );
    const approval = {
      reliefRequestId: opened._id,
      snapshotId: review.snapshotId,
      caseIds: review.ready.map((choice) => choice.caseId),
      hours: 24,
      reason: 'Temporary workload relief',
      idempotencyKey: randomUUID(),
    };
    expectStatus(
      await request(base + '/optimization-preview/approve', advisor, 'POST', approval),
      403,
    );
    expectStatus(
      await request(base + '/optimization-preview/approve', coordinator, 'POST', {
        ...approval,
        recipientOverrides: [
          {
            caseId: approval.caseIds[0],
            recipientId: String(recipient._id),
            reason: 'Not permitted',
          },
        ],
      }),
      400,
    );
    expectStatus(
      await request(base + '/optimization-preview/approve', coordinator, 'POST', {
        ...approval,
        caseIds: [approval.caseIds[0], 'e'.repeat(64)],
      }),
      409,
    );
    assert.equal(await AdvisorCaseDelegation.countDocuments({ reliefRequest: opened._id }), 0);
    assert.equal(await sourceLoad(), 30);
    const attempts = [approval, { ...approval, idempotencyKey: randomUUID() }];
    const results = await Promise.all(
      attempts.map((input) =>
        request(base + '/optimization-preview/approve', coordinator, 'POST', input),
      ),
    );
    assert.deepEqual(results.map((row) => row.status).sort(), [200, 409]);
    const index = results.findIndex((row) => row.status === 200);
    const approved = results[index].data;
    assert.equal(approved.delegations.length, 2);
    assert.equal(
      expectStatus(
        await request(base + '/optimization-preview/approve', coordinator, 'POST', attempts[index]),
        200,
      ).replayed,
      true,
    );
    for (const [position, receiver] of receivers.entries()) {
      const grant = approved.delegations.find((row) => row.recipient === String(receiver._id));
      assert.equal(grant.reliefRequest, opened._id);
      assert.equal(grant.source, null);
      const delegated = expectStatus(await request(base + '/me/delegations', receiver), 200);
      assert.equal(
        delegated.find((row) => row._id === grant._id)?.source,
        selections[position].draftId,
      );
      assert.equal(
        expectStatus(
          await request('/graduation-plans/' + selections[position].draftId, receiver),
          200,
        ).delegated,
        true,
      );
      expectStatus(
        await request('/graduation-plans/' + selections[position].draftId, coordinator),
        404,
      );
    }
    assert.equal(await sourceLoad(), 18);
    const after = expectStatus(await request(path, coordinator), 200);
    assert.equal(after.executedPoints, 12);
    assert.equal(after.grantMilestones.filter((event) => event.status === 'ACTIVE').length, 2);
    await drainNotificationDeliveries({
      send: () => assert.fail('Delegator notices must remain in app'),
    });
    assert.equal(
      await Notification.countDocuments({
        type: 'DELEGATOR_COVERAGE_AUTHORIZED',
        user: coordinator._id,
        link: '/advisor-workload?coverage=' + opened._id,
        message: /2 graduation drafts totaling 12 points/,
      }),
      1,
    );
    assert.equal(
      await Notification.countDocuments({
        type: 'DELEGATOR_APPROVED',
        title: 'Graduation plan delegated to you',
        user: { $in: receivers.map((row) => row._id) },
      }),
      2,
    );
    assert.equal(expectStatus(await request(path, coordinator), 200).status, 'DELEGATED');
  },
);

test(
  'request-scoped approval rolls back an over-capacity batch and can apply a valid subset',
  databaseOptions,
  async (t) => {
    const { request, advisor, coordinator, secondAdvisor, advising } =
      await startTestEnvironment(t);
    const other = await models.User.create({
      fullName: 'Second test student',
      email: 'subset@student.guc.edu.eg',
      role: 'STUDENT',
      passwordHash: 'unused-fixture-hash',
      studentProfile: {
        studentId: '65-8220',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 10,
        gpa: 2,
      },
    });
    const base = '/advisor-workload';
    const config = (user) => base + '/configurations/' + user._id;
    expectStatus(
      await request(config(advisor), coordinator, 'PATCH', { revision: 0, capacity: 2 }),
      200,
    );
    const drafts = [];
    for (const student of [advising, other]) {
      drafts.push(
        expectStatus(
          await request('/graduation-plans', advisor, 'POST', {
            student: String(student._id),
            terms: [],
            items: [],
          }),
          201,
        ),
      );
    }
    const row = expectStatus(
      await request(base + '/relief-requests', coordinator, 'POST', {
        advisorId: String(advisor._id),
        requestedPoints: 10,
      }),
      201,
    );
    const path = base + '/relief-requests/' + row._id;
    const options = expectStatus(await request(path, advisor), 200);
    assert.equal(options.suggested.length, 2);
    assert.equal(
      options.suggested.every((choice) => choice.recipientId === String(secondAdvisor._id)),
      true,
    );
    expectStatus(
      await request(path + '/respond', advisor, 'POST', {
        action: 'AUTHORIZE',
        drafts: drafts.map((draft) => ({
          draftId: draft._id,
          version: draft.version,
          recipientId: String(secondAdvisor._id),
        })),
      }),
      200,
    );
    const before = expectStatus(await request(path, coordinator), 200);
    expectStatus(
      await request(config(secondAdvisor), coordinator, 'PATCH', { revision: 0, capacity: 10 }),
      200,
    );
    const narrowed = expectStatus(await request(path, coordinator), 200);
    assert.equal(narrowed.ready.length, 2);
    const approve = (preview, caseIds) =>
      request(base + '/optimization-preview/approve', coordinator, 'POST', {
        reliefRequestId: row._id,
        snapshotId: preview.snapshotId,
        caseIds,
        hours: 24,
        reason: 'Temporary workload relief',
        idempotencyKey: randomUUID(),
      });
    const ids = narrowed.ready.map((choice) => choice.caseId);
    expectStatus(await approve(before, ids), 409);
    const blocked = await approve(narrowed, ids);
    assert.equal(blocked.status, 409);
    assert.match(blocked.message, /exceeds recipient capacity/);
    assert.equal(await AdvisorCaseDelegation.countDocuments({ reliefRequest: row._id }), 0);
    const unchanged = expectStatus(await request(path, coordinator), 200);
    assert.equal(unchanged.ready.length, 2);
    assert.equal(unchanged.executedPoints, 0);
    const first = expectStatus(await approve(unchanged, [ids[0]]), 200).delegations;
    assert.equal(first.length, 1);
    const partial = expectStatus(await request(path, coordinator), 200);
    assert.equal(partial.executedPoints, 6);
    assert.ok(partial.blocked.some((choice) => /capacity/.test(choice.reason)));
    expectStatus(
      await request(config(secondAdvisor), coordinator, 'PATCH', { revision: 1, capacity: 20 }),
      200,
    );
    const restored = expectStatus(await request(path, coordinator), 200);
    assert.deepEqual(
      restored.ready.map((choice) => choice.caseId),
      [ids[1]],
    );
    const savedConsent = await GraduationDelegationConsent.findById(drafts[1]._id).lean();
    await GraduationDelegationConsent.updateOne(
      { _id: savedConsent._id },
      { expiresAt: new Date(Date.now() - 1000) },
    );
    expectStatus(await approve(restored, [ids[1]]), 409);
    const expired = expectStatus(await request(path, coordinator), 200);
    assert.match(
      expired.blocked.find((item) => item.caseId === ids[1]).reason,
      /permission expired/i,
    );
    assert.equal(expired.executedPoints, 6);
    await GraduationDelegationConsent.updateOne(
      { _id: savedConsent._id },
      { expiresAt: savedConsent.expiresAt },
    );
    const reviewedAgain = expectStatus(await request(path, coordinator), 200);
    expectStatus(await approve(reviewedAgain, [ids[1]]), 200);
    assert.equal(expectStatus(await request(path, coordinator), 200).status, 'DELEGATED');
  },
);
