import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import mongoose from 'mongoose';

const uri = process.env.DELEGATOR_TEST_MONGO_URI;
const isolated = /^mongodb:\/\/127\.0\.0\.1:\d+\/\?replicaSet=[\w-]+$/.test(uri ?? '');

test(
  'schedule coverage transfers one workload case, edits versioned seats and closes on student review',
  {
    skip: !isolated && 'Use the disposable Delegator runner',
    timeout: 90000,
  },
  async (t) => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_URI: uri,
      JWT_SECRET: 'temporary-disposable-schedule-signing-key',
      SMTP_HOST: '',
      STRIPE_SECRET_KEY: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    });
    const { createApp } = await import('../app.js');
    const { signToken } = await import('../utils/token.js');
    const { createDelegatorScenario } = await import('./helpers/delegatorScenario.js');
    const { User } = await import('../models/User.js');
    const { AdvisorCaseDelegation } = await import('../models/AdvisorCaseDelegation.js');
    const { AdvisorWorkforceConfiguration } =
      await import('../models/AdvisorWorkforceConfiguration.js');
    const { Slot } = await import('../models/Slot.js');
    const { Course } = await import('../models/Course.js');
    const { schedulePreparationCaseId } = await import('../utils/schedulePreparationIdentity.js');
    const dbName = 'delegator_' + randomBytes(6).toString('hex');
    await mongoose.connect(uri, { dbName });
    const app = createApp().listen(0, '127.0.0.1');
    t.after(async () => {
      await new Promise((resolve) => app.close(resolve));
      assert.equal(mongoose.connection.name, dbName);
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await once(app, 'listening');
    await mongoose.connection.syncIndexes();
    const { source, coordinator, first, second, alternative, term } =
      await createDelegatorScenario();
    await Course.updateOne({ _id: alternative.course }, { $set: { offeringSeasons: ['WINTER'] } });
    await AdvisorWorkforceConfiguration.updateOne({ _id: first._id }, { $set: { capacity: 12 } });
    const student = await User.create({
      fullName: 'Preparation Student',
      email: 'prep.student@student.guc.edu.eg',
      role: 'STUDENT',
      isActive: true,
      passwordHash: 'disposable-not-used',
      studentProfile: {
        studentId: '58-9890',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 3,
        workflowStatus: 'NOT_STARTED',
        assignedAdvisor: source._id,
      },
    });
    const base = 'http://127.0.0.1:' + app.address().port + '/api';
    async function call(path, actor, method = 'GET', body, expected = 200) {
      const response = await fetch(base + path, {
        method,
        headers: {
          Authorization: 'Bearer ' + signToken(actor),
          'Content-Type': 'application/json',
        },
        body: body && JSON.stringify(body),
      });
      const data = response.status === 204 ? {} : await response.json();
      assert.equal(response.status, expected, method + ' ' + path + ': ' + data.message);
      return data.data;
    }
    const root = '/advisor-workload';
    const caseId = schedulePreparationCaseId(student._id, term._id);
    const preview = await call(root + '/direct-delegation-preview?caseId=' + caseId, coordinator);
    assert.equal(preview.recommendations[0].kind, 'SCHEDULE_PREPARATION');
    const opened = await call(
      root + '/relief-requests',
      coordinator,
      'POST',
      {
        advisorId: String(source._id),
        category: 'SCHEDULE_PREPARATION',
        requestedPoints: 3,
      },
      201,
    );
    const relief = root + '/relief-requests/' + opened._id;
    const review = await call(relief, coordinator);
    assert.equal(review.status, 'AWAITING_COORDINATOR');
    assert.equal(review.ready[0].caseId, caseId);
    const approved = await call(root + '/optimization-preview/approve', coordinator, 'POST', {
      reliefRequestId: opened._id,
      caseIds: [caseId],
      snapshotId: review.snapshotId,
      hours: 4,
      reason: 'Disposable schedule coverage',
      idempotencyKey: randomUUID(),
    });
    const [grant] = approved.delegations;
    assert.equal(grant.workloadImpact.points, 3);
    const scoped = root + '/schedule-coverage/' + grant._id;
    await call(scoped, second, 'GET', undefined, 404);
    await call(scoped + '/access', first, 'GET', undefined, 204);
    await call(scoped + '/access', second, 'GET', undefined, 404);
    const fullOptions = await call(scoped + '/options', first);
    const editorOptions = await call(scoped + '/options?view=editor', first);
    assert.ok(fullOptions.slots.length > 0);
    assert.deepEqual(editorOptions, { ...fullOptions, slots: [] });
    await call(scoped + '/process', first, 'POST', { version: 1 }, 404);
    await call(scoped + '/' + student._id, first, 'GET', undefined, 404);
    await call('/advising-schedules/' + student._id, source, 'POST', {}, 409);
    const eligible = await call(scoped + '/eligible-courses', first);
    assert.ok(eligible.eligible.some((course) => course._id === String(alternative.course)));
    await call(scoped + '/eligible-courses', second, 'GET', undefined, 404);
    await call(scoped + '/survivability', second, 'GET', undefined, 404);
    const created = await call(scoped, first, 'POST', {}, 201);
    assert.equal(created.schedule.version, 1);
    const scorePreview = await call(scoped + '/survivability?add=' + alternative.course, first);
    assert.equal(scorePreview.version, created.schedule.version);
    assert.equal(scorePreview.counts.courses, 0);
    assert.deepEqual(
      scorePreview.whatIf.map(({ course }) => course),
      [String(alternative.course)],
    );
    await call(scoped + '/ready', first, 'POST', { version: 1 }, 409);
    await call(
      scoped,
      first,
      'PUT',
      { version: 1, slotIds: [], bachelorProject: { season: 'WINTER' } },
      403,
    );
    const draft = await call(scoped, first, 'PUT', {
      version: 1,
      slotIds: [String(alternative._id)],
    });
    assert.equal(draft.schedule.version, 2);
    const savedScore = await call(scoped + '/survivability', first);
    assert.equal(savedScore.version, draft.schedule.version);
    assert.equal(savedScore.counts.courses, 1);
    assert.equal((await Slot.findById(alternative._id)).assignedCount, 1);
    await call(scoped, first, 'PUT', { version: 1, slotIds: [] }, 409);
    const after = await call(root, coordinator);
    assert.equal(
      after.advisors.find((row) => row._id === String(first._id)).breakdown.SCHEDULE_PREPARATION
        .points,
      3,
    );
    const secondStudent = await User.create({
      fullName: 'Second Preparation Student',
      email: 'second.prep@student.guc.edu.eg',
      role: 'STUDENT',
      isActive: true,
      passwordHash: 'disposable-not-used',
      studentProfile: {
        studentId: '58-9891',
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 3,
        workflowStatus: 'NOT_STARTED',
        assignedAdvisor: source._id,
      },
    });
    const originalDraft = await call(
      '/advising-schedules/' + secondStudent._id,
      source,
      'POST',
      {},
      201,
    );
    const more = { action: 'REQUEST_ADDITIONAL', requestedPoints: 3 };
    await call(relief + '/respond', source, 'POST', more);
    await call(relief + '/respond', source, 'POST', more, 409);
    const additional = await call(relief, coordinator);
    assert.equal(additional.additionalRequestedPoints, 3);
    assert.equal(
      additional.ready[0].caseId,
      schedulePreparationCaseId(secondStudent._id, term._id),
    );
    const secondApproval = await call(root + '/optimization-preview/approve', coordinator, 'POST', {
      reliefRequestId: opened._id,
      caseIds: [additional.ready[0].caseId],
      snapshotId: additional.snapshotId,
      hours: 4,
      reason: 'Additional schedule coverage',
      idempotencyKey: randomUUID(),
    });
    const [secondGrant] = secondApproval.delegations;
    const secondScope = root + '/schedule-coverage/' + secondGrant._id;
    const existing = await call(secondScope, first);
    assert.equal(existing.schedule._id, originalDraft.schedule._id);
    const courseId = String(alternative.course);
    const courses = secondScope + '/courses';
    const slotPath = courses + '/' + courseId + '/slots';
    const added = await call(
      courses,
      first,
      'POST',
      { courseId, version: existing.schedule.version },
      201,
    );
    const options = await call(slotPath, first);
    assert.ok(options);
    const placed = await call(slotPath + '/LECTURE', first, 'PUT', {
      slotId: String(alternative._id),
      version: added.schedule.version,
    });
    const removed = await call(
      slotPath + '/LECTURE?version=' + placed.schedule.version,
      first,
      'DELETE',
    );
    const removedCourse = await call(
      courses + '/' + courseId + '?version=' + removed.schedule.version,
      first,
      'DELETE',
    );
    await call(secondScope, first, 'POST', {}, 409);
    await call(root + '/configurations/' + source._id, coordinator, 'PATCH', {
      revision: 1,
      capacity: 4,
    });
    await call(scoped + '/ready', first, 'POST', { version: 2 });
    assert.equal((await AdvisorCaseDelegation.findById(grant._id)).status, 'COMPLETED');
    await call(scoped, first, 'GET', undefined, 404);
    await call(scoped + '/access', first, 'GET', undefined, 404);
    await call(scoped + '/survivability', first, 'GET', undefined, 404);
    const persisted = await User.findById(student._id);
    assert.equal(String(persisted.studentProfile.assignedAdvisor), String(source._id));
    assert.equal(persisted.studentProfile.workflowStatus, 'READY_FOR_STUDENT_REVIEW');
    const finalDraft = await call(secondScope, first, 'PUT', {
      version: removedCourse.schedule.version,
      slotIds: [String(alternative._id)],
    });
    await call(secondScope + '/ready', first, 'POST', { version: finalDraft.schedule.version });
    const resolved = await call(relief, coordinator);
    assert.equal(resolved.status, 'RESOLVED');
    assert.equal(resolved.completedPoints, 6);
    assert.equal(resolved.executedPoints, 6);

    // Exercise the same schedule volume and capacities as the large live cases.
    await User.create(
      [
        [source, 43],
        [second, 9],
      ].flatMap(([advisor, count], group) =>
        Array.from({ length: count }, (_, i) => ({
          fullName: 'Volume Student ' + group + ' ' + i,
          email: 'volume.' + group + '.' + i + '@student.guc.edu.eg',
          role: 'STUDENT',
          isActive: true,
          passwordHash: 'disposable-not-used',
          studentProfile: {
            studentId: '59-' + (8000 + group * 100 + i),
            studentType: 'ADVISING',
            major: 'CS',
            currentSemester: 3,
            workflowStatus: 'NOT_STARTED',
            assignedAdvisor: advisor._id,
          },
        })),
      ),
    );
    await AdvisorWorkforceConfiguration.updateOne({ _id: source._id }, { $set: { capacity: 40 } });
    await AdvisorWorkforceConfiguration.updateOne({ _id: second._id }, { $set: { capacity: 20 } });
    const volume = await call(root, coordinator);
    assert.equal(
      volume.advisors.find((row) => row._id === String(source._id)).breakdown.SCHEDULE_PREPARATION
        .points,
      129,
    );
    assert.equal(
      volume.advisors.find((row) => row._id === String(second._id)).breakdown.SCHEDULE_PREPARATION
        .points,
      27,
    );
    const plan = await call(root + '/optimization-preview', coordinator);
    const preparations = plan.recommendations.filter((row) => row.kind === 'SCHEDULE_PREPARATION');
    assert.ok(preparations.length > 0);
    assert.ok(preparations.every((row) => row.points === 3));
    assert.equal(
      plan.advisorChanges.reduce((total, row) => total + row.before - row.after, 0),
      0,
    );

    const lifecycle = await call(root + '/optimization-preview/approve', coordinator, 'POST', {
      caseIds: preparations.slice(0, 2).map((entry) => entry.caseId),
      snapshotId: plan.snapshotId,
      hours: 4,
      reason: 'Test schedule coverage lifecycle',
      idempotencyKey: randomUUID(),
    });
    const revoked = await AdvisorCaseDelegation.findById(lifecycle.delegations[0]._id);
    const expiring = await AdvisorCaseDelegation.findById(lifecycle.delegations[1]._id);
    const receiving = await User.findById(revoked.recipient);
    const revokeScope = root + '/schedule-coverage/' + revoked._id;
    const saved = await call(revokeScope, receiving, 'POST', {}, 201);
    await call(root + '/delegations/' + revoked._id + '/revoke', coordinator, 'POST', {
      reason: 'Coverage returned to the original advisor',
    });
    await call(revokeScope + '/access', receiving, 'GET', undefined, 404);
    await call(
      revokeScope,
      receiving,
      'PUT',
      {
        version: saved.schedule.version,
        slotIds: [String(alternative._id)],
      },
      404,
    );
    const original = await User.findById(revoked.originalAdvisor);
    const returned = await call('/advising-schedules/' + revoked.student, original);
    assert.equal(returned.schedule._id, saved.schedule._id);
    assert.equal(returned.schedule.version, saved.schedule.version);
    assert.deepEqual(returned.schedule.items, saved.schedule.items);
    const { scanDelegationLifecycle } =
      await import('../services/advisorDelegationLifecycle.service.js');
    await AdvisorCaseDelegation.updateOne(
      { _id: expiring._id },
      { $set: { expiresAt: new Date(Date.now() - 1_000) } },
    );
    const expiredRecipient = await User.findById(expiring.recipient);
    await call(
      root + '/schedule-coverage/' + expiring._id,
      expiredRecipient,
      'GET',
      undefined,
      404,
    );
    await call(root + '/schedule-coverage/' + expiring._id, expiredRecipient, 'POST', {}, 404);
    await scanDelegationLifecycle();
    assert.equal((await AdvisorCaseDelegation.findById(expiring._id)).status, 'EXPIRED');
    const restored = await call(root, coordinator);
    assert.equal(
      restored.advisors.find((row) => row._id === String(source._id)).breakdown.SCHEDULE_PREPARATION
        .points,
      129,
    );
    assert.equal(
      restored.advisors.find((row) => row._id === String(second._id)).breakdown.SCHEDULE_PREPARATION
        .points,
      27,
    );
  },
);
