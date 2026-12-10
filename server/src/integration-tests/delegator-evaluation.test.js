import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import mongoose from 'mongoose';

const uri = process.env.DELEGATOR_TEST_MONGO_URI;
const isLocal = /^mongodb:\/\/127\.0\.0\.1:\d+\/\?replicaSet=delegator$/.test(uri ?? '');

test(
  'repeatable evaluation installer and scoped academic workflows over HTTP',
  {
    skip: !isLocal && 'Run the disposable Delegator runner',
    timeout: 120_000,
  },
  async (t) => {
    const dbName = 'delegator_fixture_' + randomBytes(6).toString('hex');
    const password = randomUUID();
    const jwtSecret = randomUUID() + randomUUID();
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_URI: uri,
      JWT_SECRET: jwtSecret,
      SMTP_HOST: '',
      STRIPE_SECRET_KEY: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    });
    const { createApp } = await import('../app.js');
    const { signToken } = await import('../utils/token.js');
    const { User, AcademicTerm, Course, CourseOffering } = await import('../models/index.js');
    const { GraduationPlan } = await import('../models/GraduationPlan.js');
    const { WorkloadReliefRequest } = await import('../models/WorkloadReliefRequest.js');
    const { AdvisorCaseDelegation } = await import('../models/AdvisorCaseDelegation.js');
    const { SlotChangeRequest } = await import('../models/SlotChangeRequest.js');
    const { Slot } = await import('../models/Slot.js');
    const { sendEmail } = await import('../utils/email.js');
    const { scanDelegationLifecycle } =
      await import('../services/advisorDelegationLifecycle.service.js');
    const { drainNotificationDeliveries } =
      await import('../services/notificationDelivery.service.js');
    const { Notification } = await import('../models/Notification.js');
    const { curriculumCodes } = await import('../services/graduationAcademic.service.js');
    const { isDelegatorEvaluationEmail, canReceiveEvaluationCase, evaluationScope } =
      await import('../utils/delegatorEvaluationIdentity.js');
    const run01 = evaluationScope('delegator.eval.r01.grad@guc.edu.eg');
    const run02 = evaluationScope('delegator.eval.r02.student07@student.guc.edu.eg');
    assert.equal(canReceiveEvaluationCase(run01, run02, 'GRADUATION_DRAFT'), true);
    assert.equal(canReceiveEvaluationCase(run01, 'legacy', 'SLOT_CHANGE'), false);
    assert.equal(canReceiveEvaluationCase('legacy', run02, 'SLOT_CHANGE'), true);
    assert.equal(canReceiveEvaluationCase('legacy', run02, 'GRADUATION_DRAFT'), false);
    assert.equal(canReceiveEvaluationCase(null, run02, 'GRADUATION_DRAFT'), true);
    await mongoose.connect(uri, { dbName });
    const server = createApp().listen(0, '127.0.0.1');
    t.after(async () => {
      await new Promise((resolve) => server.close(resolve));
      assert.equal(mongoose.connection.name, dbName);
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await once(server, 'listening');
    await mongoose.connection.syncIndexes();

    const coordinator = await User.create({
      role: 'COORDINATOR',
      fullName: 'Evaluation Coordinator',
      isActive: true,
      email: 'coordinator.demo@guc.edu.eg',
      passwordHash: 'unused',
    });
    const day = 86_400_000;
    const now = Date.now();
    const [winter] = await AcademicTerm.insertMany(
      ['WINTER', 'SPRING', 'SUMMER'].map((season, index) => ({
        season,
        academicYear: '2026/2027',
        isCurrent: index === 0,
        startDate: new Date(now + (100 * index - 20) * day),
        teachingStartDate: new Date(now + (100 * index - 10) * day),
        endDate: new Date(now + (100 * index + 70) * day),
        teachingEndDate: new Date(now + (100 * index + 60) * day),
        advisingDeadline: new Date(now + (100 * index + 4) * day),
        swapDeadline: new Date(now + (100 * index + 4) * day),
      })),
    );
    const codes = curriculumCodes('CS');
    const [remaining] = await Course.insertMany(
      [
        ...codes.map((code) => ({ code, type: 'CORE', recommendedSemester: 10 })),
        ...Array.from({ length: 4 }, (_, index) => ({ code: 'TEST 90' + index, type: 'ELECTIVE' })),
      ].map((course) => ({
        ...course,
        name: course.code,
        majors: ['CS'],
        creditHours: 4,
        offeringSeasons: ['WINTER'],
      })),
    );
    await CourseOffering.create({ course: remaining._id, term: winter._id, isPublished: true });

    function cli(...args) {
      const result = spawnSync(
        process.execPath,
        ['server/src/scripts/installDelegatorEvaluation.js', ...args],
        {
          encoding: 'utf8',
          env: {
            ...process.env,
            SEED_PASSWORD: password,
            DELEGATOR_FIXTURE_TEST_URI: uri.replace('/?', '/' + dbName + '?'),
          },
        },
      );
      return { code: result.status, output: result.stdout, error: result.stderr };
    }
    function dryRun(run) {
      const result = cli('--dry-run', '--run', run);
      assert.equal(result.code, 0, result.error);
      return JSON.parse(result.output);
    }
    const apply = (run, token) => cli('--apply', '--run', run, token);
    const initial = dryRun('01');
    assert.equal(initial.status, 'READY');
    assert.equal(initial.existingRecordsToModify, 0);
    const collision = await User.create({
      role: 'ADVISOR',
      fullName: 'Reserved Address Collision',
      email: initial.accounts[0].email,
      passwordHash: 'unused',
    });
    assert.match(cli('--dry-run', '--run', '01').error, /collides/);
    await collision.deleteOne();

    await mongoose.connection.db.command({
      collMod: GraduationPlan.collection.name,
      validator: { version: { $gt: 99 } },
    });
    const failed = apply('01', initial.confirmation);
    assert.equal(failed.code, 1);
    assert.match(failed.error, /MongoBulkWriteError/);
    assert.equal(await User.countDocuments(), 1);
    assert.equal(await SlotChangeRequest.countDocuments(), 0);
    assert.equal(await GraduationPlan.countDocuments(), 0);
    await mongoose.connection.db.command({
      collMod: GraduationPlan.collection.name,
      validator: {},
    });

    const installed = apply('01', initial.confirmation);
    assert.equal(installed.code, 0, installed.error);
    const rerun = apply('01', initial.confirmation);
    assert.equal(rerun.code, 0, rerun.error);
    assert.match(rerun.output, /ALREADY_INSTALLED/);
    assert.equal(await SlotChangeRequest.countDocuments(), 6);
    assert.equal(await GraduationPlan.countDocuments(), 5);
    assert.equal(await Notification.countDocuments(), 0);

    const base = '/advisor-workload';
    const url = 'http://127.0.0.1:' + server.address().port + '/api';
    async function call(path, actor, method = 'GET', body, expected = 200) {
      const response = await fetch(url + path, {
        method,
        headers: {
          ...(actor && {
            Authorization: 'Bearer ' + (typeof actor === 'string' ? actor : signToken(actor)),
          }),
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const result = await response.json();
      assert.equal(response.status, expected, path + ' ' + result.message);
      return result.data;
    }
    const [source, , , specialist, limited] = initial.accounts;
    async function login(account) {
      assert.ok(isDelegatorEvaluationEmail(account.email));
      const response = await fetch(url + '/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: account.email, password }),
      });
      assert.equal(response.status, 200);
      return (await response.json()).data.tabToken;
    }
    const author = await login(source);
    const receiver = await login(specialist);
    assert.ok(author && receiver);
    assert.equal(
      (
        await sendEmail({
          to: specialist.email,
          subject: 'Synthetic email must be suppressed',
        })
      ).delivered,
      false,
    );
    const load = async () =>
      (await call(base, coordinator)).advisors.find((row) => row._id === source._id)
        .weightedWorkload;
    assert.equal(await load(), 45);
    await call(base + '/configurations/' + source._id, coordinator, 'PATCH', {
      revision: 1,
      capacity: 35,
    });
    const opened = await call(
      base + '/relief-requests',
      coordinator,
      'POST',
      {
        advisorId: source._id,
        requestedPoints: 10,
      },
      201,
    );
    const path = base + '/relief-requests/' + opened._id;
    const options = await call(path, author);
    assert.equal(options.suggestedPoints, 12);
    const drafts = options.draftOptions.slice(0, 2).map((draft, index) => {
      const target = index ? limited : specialist;
      assert.ok(draft.recipients.some((row) => row._id === target._id));
      return { draftId: draft._id, version: draft.version, recipientId: target._id };
    });
    await call('/graduation-plans/' + drafts[0].draftId, receiver, 'GET', undefined, 404);
    await call(path + '/respond', author, 'POST', { action: 'AUTHORIZE', drafts });
    const authorDraft = await call('/graduation-plans/' + drafts[0].draftId, author);
    await call(
      '/graduation-plans/' + drafts[0].draftId,
      author,
      'PATCH',
      {
        version: authorDraft.version,
        terms: authorDraft.terms,
        items: authorDraft.items,
        preserveCoverageConsent: true,
      },
      409,
    );
    const review = await call(path, coordinator);
    assert.equal(review.ready.length, 2);
    assert.equal(await load(), 45);
    await call(base + '/optimization-preview/approve', coordinator, 'POST', {
      reliefRequestId: opened._id,
      snapshotId: review.snapshotId,
      caseIds: review.ready.map((row) => row.caseId),
      hours: 24,
      reason: 'Evaluation graduation coverage',
      idempotencyKey: randomUUID(),
    });
    assert.equal(await load(), 33);
    const impact = (
      await call(base + '/analytics?kind=GRADUATION_DRAFT', coordinator)
    ).coverage.find((row) => row.requestId === opened._id).impact;
    assert.equal(impact.before, 45);
    assert.equal(impact.after, 33);
    assert.equal(impact.overloadReduction, 10);
    assert.equal(impact.remaining, 0);
    assert.equal(impact.utilizationBefore.toFixed(1), '128.6');
    assert.equal(impact.utilizationAfter.toFixed(1), '94.3');
    assert.equal(impact.percent.toFixed(1), '26.7');
    for (const { draftId } of drafts) {
      const draft = await GraduationPlan.findById(draftId).lean();
      const student = await User.findById(draft.student).lean();
      assert.equal(String(student.studentProfile.assignedAdvisor), source._id);
    }
    const draftPath = '/graduation-plans/' + drafts[0].draftId;
    const plan = await call(draftPath, receiver);
    assert.equal(plan.delegated, true);
    const { terms } = await call(draftPath + '/delegated-options', receiver);
    assert.equal(terms.length, 3);
    const saved = await call(draftPath, receiver, 'PATCH', {
      version: plan.version,
      terms: plan.terms,
      items: [{ course: String(remaining._id), term: String(winter._id) }],
    });
    await call(
      draftPath,
      receiver,
      'PATCH',
      {
        version: plan.version,
        terms: plan.terms,
        items: plan.items,
        preserveCoverageConsent: true,
      },
      409,
    );
    await call(draftPath + '/submit', receiver, 'POST', { version: saved.version });
    const completed = await GraduationPlan.findById(drafts[0].draftId).lean();
    assert.equal(String(completed.advisor), source._id);
    assert.equal(completed.status, 'SUBMITTED');
    assert.equal(
      await AdvisorCaseDelegation.countDocuments({ source: completed._id, status: 'COMPLETED' }),
      1,
    );
    const analytics = await call(base + '/analytics?kind=GRADUATION_DRAFT', coordinator);
    assert.equal(analytics.activity.completed, 1);
    assert.equal((await call(path, coordinator)).status, 'DELEGATED');
    // Removing the overload does not finish a draft whose grant is revoked.
    await call(base + '/configurations/' + source._id, coordinator, 'PATCH', {
      revision: 2,
      capacity: 50,
    });
    const unfinished = await AdvisorCaseDelegation.findOne({
      reliefRequest: opened._id,
      status: 'ACTIVE',
    }).lean();
    await call(base + '/delegations/' + unfinished._id + '/revoke', coordinator, 'POST', {
      reason: 'Academic work remains with the author',
    });
    assert.equal(await load(), 39);
    assert.equal((await call(path, coordinator)).status, 'EXPIRED');
    assert.equal((await GraduationPlan.findById(unfinished.source)).status, 'DRAFT');

    // Additional rounds stay on one request, even when its earlier grant finishes first.
    await call(base + '/configurations/' + source._id, coordinator, 'PATCH', {
      revision: 3,
      capacity: 24,
    });
    const newCoverage = await call(
      base + '/relief-requests',
      coordinator,
      'POST',
      {
        advisorId: source._id,
        requestedPoints: 6,
      },
      201,
    );
    const newPath = base + '/relief-requests/' + newCoverage._id;
    const choose = (options, count) =>
      options.draftOptions.slice(0, count).map((draft) => ({
        draftId: draft._id,
        version: draft.version,
        recipientId: specialist._id,
      }));
    const [firstRound] = choose(await call(newPath, author), 1);
    await call(newPath + '/respond', author, 'POST', { action: 'AUTHORIZE', drafts: [firstRound] });
    const approveRound = async () => {
      const review = await call(newPath, coordinator);
      return {
        reliefRequestId: newCoverage._id,
        snapshotId: review.snapshotId,
        caseIds: review.ready.map((row) => row.caseId),
        hours: 24,
        reason: 'Additional evaluation graduation coverage',
        idempotencyKey: randomUUID(),
      };
    };
    await call(base + '/optimization-preview/approve', coordinator, 'POST', await approveRound());
    const delegatedFirst = await call(newPath, author);
    assert.equal(delegatedFirst.status, 'DELEGATED');
    assert.equal(delegatedFirst.additionalReliefLimit, 9);
    await call(
      newPath + '/respond',
      author,
      'POST',
      {
        action: 'REQUEST_ADDITIONAL',
        requestedPoints: delegatedFirst.additionalReliefLimit + 1,
      },
      409,
    );
    await call(
      newPath + '/respond',
      coordinator,
      'POST',
      {
        action: 'REQUEST_ADDITIONAL',
        requestedPoints: 9,
      },
      403,
    );
    const additional = {
      action: 'REQUEST_ADDITIONAL',
      requestedPoints: 9,
      explanation: 'Remaining overload',
    };
    const race = (endpoint, actor, body) =>
      fetch(url + endpoint, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + (typeof actor === 'string' ? actor : signToken(actor)),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }).then((response) => response.status);
    const extensions = await Promise.all([
      race(newPath + '/respond', author, additional),
      race(newPath + '/respond', author, additional),
    ]);
    assert.deepEqual(extensions.sort(), [200, 409]);
    const pendingRound = await call(newPath, author);
    assert.equal(pendingRound.requestedPoints, 6);
    assert.equal(pendingRound.additionalRequestedPoints, 9);
    assert.equal(pendingRound.executedPoints, 6);
    assert.ok(pendingRound.history.every((event) => !('previousAuthorizations' in event)));
    const persisted = await WorkloadReliefRequest.findById(newCoverage._id).lean();
    assert.equal(
      persisted.history.find((event) => event.outcome === 'ADDITIONAL_RELIEF_REQUESTED')
        .previousAuthorizations.length,
      1,
    );
    async function completeDraft({ draftId }) {
      const endpoint = '/graduation-plans/' + draftId;
      const draft = await call(endpoint, receiver);
      const updated = await call(endpoint, receiver, 'PATCH', {
        version: draft.version,
        terms: draft.terms,
        items: [{ course: String(remaining._id), term: String(winter._id) }],
        preserveCoverageConsent: true,
      });
      await call(endpoint + '/submit', receiver, 'POST', { version: updated.version });
    }
    await completeDraft(firstRound);
    assert.equal((await call(newPath, author)).status, 'AWAITING_PERMISSION');
    const secondRound = choose(await call(newPath, author), 2);
    assert.ok(secondRound.every((draft) => draft.draftId !== firstRound.draftId));
    await call(newPath + '/respond', author, 'POST', { action: 'AUTHORIZE', drafts: secondRound });
    const nextApproval = await approveRound();
    for (const caseId of nextApproval.caseIds) {
      const targeted = await call(
        base + '/direct-delegation-preview?caseId=' + caseId,
        coordinator,
      );
      assert.equal(targeted.recommendations[0]?.proposedAdvisor._id, specialist._id);
    }
    assert.equal(nextApproval.caseIds.length, 2);
    const approvals = await Promise.all([
      race(base + '/optimization-preview/approve', coordinator, nextApproval),
      race(base + '/optimization-preview/approve', coordinator, {
        ...nextApproval,
        idempotencyKey: randomUUID(),
      }),
    ]);
    assert.deepEqual(approvals.sort(), [200, 409]);
    assert.equal(await AdvisorCaseDelegation.countDocuments({ reliefRequest: newCoverage._id }), 3);
    assert.equal(await load(), 21);
    for (const draft of secondRound) await completeDraft(draft);
    const resolved = await call(newPath, author);
    assert.equal(resolved.status, 'RESOLVED');
    assert.equal(resolved.approvedPoints, 18);
    assert.equal(resolved.completedPoints, 18);
    const coverageAnalytics = (
      await call(base + '/analytics?kind=GRADUATION_DRAFT', coordinator)
    ).coverage.filter((row) => row.requestId === newCoverage._id);
    assert.equal(coverageAnalytics.length, 1);
    assert.equal(coverageAnalytics[0].requested, 15);
    assert.equal(coverageAnalytics[0].authorized, 18);
    assert.equal(coverageAnalytics[0].impact.reduction, 18);

    const slotSource = initial.accounts[1];
    async function delegateSlot(hours) {
      const { plan: preview } = await call(base + '/relief-preview/' + slotSource._id, coordinator);
      const selected = preview.recommendations.find((row) =>
        [specialist._id, limited._id].includes(row.proposedAdvisor._id),
      );
      assert.ok(selected);
      const result = await call(base + '/optimization-preview/approve', coordinator, 'POST', {
        snapshotId: preview.snapshotId,
        sourceAdvisorId: preview.sourceAdvisorId,
        caseIds: [selected.caseId],
        hours,
        reason: 'Synthetic slot coverage',
        idempotencyKey: randomUUID(),
      });
      return result.delegations[0];
    }
    const grant = await delegateSlot(72);
    const expiresAt = new Date(grant.expiresAt);
    const reminderAt = new Date(+expiresAt - 12 * 3_600_000);
    await scanDelegationLifecycle(reminderAt);
    await scanDelegationLifecycle(reminderAt);
    const noEmail = async () => assert.fail('Evaluation workflow triggered email');
    await drainNotificationDeliveries({ now: reminderAt, send: noEmail });
    assert.equal(
      await Notification.countDocuments({
        user: grant.recipient,
        type: 'DELEGATOR_REMINDER',
      }),
      1,
    );
    const afterExpiry = new Date(+expiresAt + 1000);
    await scanDelegationLifecycle(afterExpiry);
    await drainNotificationDeliveries({ now: afterExpiry, send: noEmail });
    assert.equal(
      await Notification.countDocuments({
        user: grant.recipient,
        type: 'DELEGATOR_EXPIRED',
      }),
      1,
    );
    assert.equal((await AdvisorCaseDelegation.findById(grant._id)).status, 'EXPIRED');

    const slotUri = '/slot-change-requests/staff/';
    const accountById = (id) => initial.accounts.find((account) => account._id === id);
    const eachSlot = [
      ['approve', 'APPROVED'],
      ['reject', 'REJECTED'],
    ];
    const replacement = await Slot.findOne({ groupNumber: 2 });
    for (const [decision, expected] of eachSlot) {
      const delegated = await delegateSlot(24);
      const target = await login(accountById(delegated.recipient));
      const route = slotUri + delegated.source;
      await call(route + '/comparison', target);
      await call(
        route + '/' + decision,
        target,
        'POST',
        decision === 'approve' ? { replacementSlot: String(replacement._id) } : {},
      );
      assert.equal((await SlotChangeRequest.findById(delegated.source)).status, expected);
      assert.equal((await AdvisorCaseDelegation.findById(delegated._id)).status, 'COMPLETED');
    }

    // Change only disposable fixtures to exercise a real-student case at the HTTP boundary.
    const existingSlot = await SlotChangeRequest.findOne({ status: 'PENDING' }).lean();
    const caseStudent = await User.findById(existingSlot.student).lean();
    const regularAdvisor = await User.create({
      fullName: 'Regular Receiving Advisor',
      email: 'regular.receiver@guc.edu.eg',
      role: 'ADVISOR',
      isActive: true,
      passwordHash: 'unused',
      advisorProfile: { isInAdvisingSystem: true },
    });
    const normalStudent = {
      email: 'regular.case@student.guc.edu.eg',
      'studentProfile.assignedAdvisor': initial.accounts[2]._id,
    };
    await User.updateOne({ _id: caseStudent._id }, { $set: normalStudent });
    const { loadAdvisorWorkload } = await import('../services/advisorWorkload.service.js');
    const workload = await loadAdvisorWorkload();
    const entry = workload.cases.find(
      (row) => row.expected?.requestId === String(existingSlot._id),
    );
    assert.ok(entry);
    const caseId = entry._id;
    const ranked = await call(base + '/allocation-preview?caseId=' + caseId, coordinator);
    assert.equal(ranked.advisors.find((row) => row._id === specialist._id).eligible, false);
    assert.equal(ranked.recommendedAdvisorId, String(regularAdvisor._id));
    const direct = await call(base + '/direct-delegation-preview?caseId=' + caseId, coordinator);
    const bulk = await call(base + '/optimization-preview', coordinator);
    assert.equal(direct.recommendations[0].proposedAdvisor._id, String(regularAdvisor._id));
    const proposal = bulk.recommendations.find((row) => row.caseId === caseId);
    assert.ok(proposal);
    assert.equal(proposal.proposedAdvisor._id, String(regularAdvisor._id));
    assert.ok(!proposal.eligibleRecipients.some((row) => row._id === specialist._id));
    const before = await AdvisorCaseDelegation.countDocuments();
    for (const [plan, scope] of [
      [direct, { directCaseId: caseId }],
      [bulk, {}],
    ]) {
      await call(
        base + '/optimization-preview/approve',
        coordinator,
        'POST',
        {
          ...scope,
          snapshotId: plan.snapshotId,
          caseIds: [caseId],
          hours: 24,
          reason: 'Isolation regression',
          idempotencyKey: randomUUID(),
          recipientOverrides: [{ caseId, recipientId: specialist._id, reason: 'Isolation test' }],
        },
        409,
      );
    }
    assert.equal(await AdvisorCaseDelegation.countDocuments(), before);
    const approvedRegular = await call(
      base + '/optimization-preview/approve',
      coordinator,
      'POST',
      {
        directCaseId: caseId,
        snapshotId: direct.snapshotId,
        caseIds: [caseId],
        hours: 24,
        reason: 'Regular recipient',
        idempotencyKey: randomUUID(),
      },
    );
    assert.equal(approvedRegular.delegations[0].recipient, String(regularAdvisor._id));

    // A conflicting historical grant cannot expose a regular student through an existing fixture token.
    const priorGrant = approvedRegular.delegations[0]._id;
    await AdvisorCaseDelegation.updateOne(
      { _id: priorGrant },
      { $set: { recipient: specialist._id } },
    );
    await call(slotUri + existingSlot._id, receiver, 'GET', undefined, 403);
    const activeList = await call(base + '/me/delegations', receiver);
    assert.ok(!activeList.some((row) => row._id === priorGrant));
    await AdvisorCaseDelegation.deleteOne({ _id: priorGrant });
    await User.updateOne(
      { _id: caseStudent._id },
      {
        $set: {
          email: caseStudent.email,
          'studentProfile.assignedAdvisor': caseStudent.studentProfile.assignedAdvisor,
        },
      },
    );

    const synthetic = await User.findById(specialist._id).select('+passwordHash');
    await User.updateOne(
      { _id: regularAdvisor._id },
      { $set: { passwordHash: synthetic.passwordHash } },
    );
    const production = spawnSync(process.execPath, ['--input-type=module', '-'], {
      input: [
        "import assert from 'node:assert/strict';",
        "import mongoose from 'mongoose';",
        "import { login } from './server/src/services/auth.service.js';",
        'await mongoose.connect(process.env.MONGO_URI, { autoIndex: false, autoCreate: false });',
        'try {',
        '  await assert.rejects(login({ email: process.env.EVAL_ADDRESS, password: process.env.SEED_PASSWORD }), { status: 401 });',
        "  assert.ok(await login({ email: 'regular.receiver@guc.edu.eg', password: process.env.SEED_PASSWORD }));",
        '} finally { await mongoose.disconnect(); }',
      ].join('\n'),
      env: {
        ...process.env,
        NODE_ENV: 'production',
        MONGO_URI: uri.replace('/?', '/' + dbName + '?'),
        EVAL_ADDRESS: specialist.email,
        SEED_PASSWORD: password,
      },
      encoding: 'utf8',
    });
    assert.equal(production.status, 0);
    process.env.NODE_ENV = 'production';
    try {
      await call('/auth/me', receiver, 'GET', undefined, 401);
    } finally {
      process.env.NODE_ENV = 'test';
    }

    // Closed intake must not fabricate requests, including on a later rerun.
    await AcademicTerm.updateOne(
      { _id: winter._id },
      { $set: { advisingDeadline: new Date(now - day) } },
    );
    const second = dryRun('02');
    assert.match(second.scenarios.slotChanges, /intake is closed/);
    assert.equal(second.recordsToInsert.slotchangerequests, 0);
    const fresh = apply('02', second.confirmation);
    assert.equal(fresh.code, 0, fresh.error);
    assert.equal(await GraduationPlan.countDocuments(), 10);
    assert.equal(await SlotChangeRequest.countDocuments(), 6);
    assert.equal((await GraduationPlan.findById(completed._id)).status, 'SUBMITTED');
    await AcademicTerm.updateOne(
      { _id: winter._id },
      { $set: { advisingDeadline: new Date(now + day) } },
    );
    assert.equal(apply('02', second.confirmation).code, 0);
    assert.equal(await SlotChangeRequest.countDocuments(), 6);
    assert.equal((await User.findById(coordinator._id)).email, coordinator.email);
  },
);
