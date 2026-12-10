import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import mongoose from 'mongoose';

const uri = process.env.DELEGATOR_TEST_MONGO_URI;
const isLocal = /^mongodb:\/\/127\.0\.0\.1:\d+\/\?replicaSet=[\w-]+$/.test(uri ?? '');

test(
  'approves a real atomic batch and both advisors complete the original academic workflow',
  {
    skip: !isLocal && 'Run the disposable Delegator runner',
    timeout: 120_000,
  },
  async (t) => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      MONGO_URI: uri,
      JWT_SECRET: 'temporary-delegator-test-signing-key-only',
      SMTP_HOST: '',
      STRIPE_SECRET_KEY: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    });
    const { NotificationDelivery } = await import('../models/NotificationDelivery.js');
    const { Notification } = await import('../models/Notification.js');
    const { drainNotificationDeliveries } =
      await import('../services/notificationDelivery.service.js');
    const { createApp } = await import('../app.js');
    const { signToken } = await import('../utils/token.js');
    const { createDelegatorScenario } = await import('./helpers/delegatorScenario.js');
    const { User } = await import('../models/User.js');
    const { Slot } = await import('../models/Slot.js');
    const { StudentSchedule } = await import('../models/StudentSchedule.js');
    const { AcademicTerm } = await import('../models/AcademicTerm.js');
    const { AdvisorCaseDelegation: Grants } = await import('../models/AdvisorCaseDelegation.js');
    const name = 'delegator_' + randomBytes(6).toString('hex');
    await mongoose.connect(uri, { dbName: name });
    const server = createApp().listen(0, '127.0.0.1');
    t.after(async () => {
      await new Promise((resolve) => server.close(resolve));
      assert.equal(mongoose.connection.name, name);
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await once(server, 'listening');
    await mongoose.connection.syncIndexes();
    const fixture = await createDelegatorScenario();
    const { coordinator, source, first, second, students, alternative, original, term } = fixture;

    async function call(path, actor, body) {
      const reply = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
        method: body ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + signToken(actor),
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: reply.status, ...(await reply.json()) };
    }
    const base = '/advisor-workload';
    const preview = async () => {
      const reply = await call(base + '/optimization-preview', coordinator);
      assert.equal(reply.status, 200, reply.message);
      return reply.data;
    };
    const approve = (plan) => ({
      snapshotId: plan.snapshotId,
      caseIds: plan.recommendations.map((item) => item.caseId),
      idempotencyKey: randomUUID(),
      hours: 24,
      reason: 'Temporary teaching coverage',
    });
    const reliefPreview = await call(base + '/relief-preview/' + source._id, coordinator);
    assert.equal(reliefPreview.status, 200);
    assert.equal(reliefPreview.data.excess, 3);
    assert.equal(reliefPreview.data.transferablePoints, 4);
    assert.equal(reliefPreview.data.plan.sourceAdvisorId, String(source._id));
    assert.ok(
      reliefPreview.data.plan.recommendations.every(
        (row) => row.currentAdvisor._id === String(source._id),
      ),
    );
    const before = await preview();
    assert.equal(before.recommendations.length, 2);
    assert.equal(new Set(before.recommendations.map((row) => row.proposedAdvisor._id)).size, 2);
    assert.equal(await Grants.countDocuments(), 0);
    assert.equal(
      (await call(base + '/optimization-preview/approve', first, approve(before))).status,
      403,
    );

    for (const indexName of ['source_1', 'caseId_1']) {
      await Grants.collection.dropIndex(indexName);
      try {
        const blocked = await call(
          base + '/optimization-preview/approve',
          coordinator,
          approve(before),
        );
        assert.equal(blocked.status, 503);
        assert.match(blocked.message, /active grant indexes/);
        assert.equal(await Grants.countDocuments(), 0);
      } finally {
        await Grants.createIndexes();
      }
    }

    await StudentSchedule.updateOne({ student: students[0]._id }, { $inc: { version: 1 } });
    assert.equal(
      (await call(base + '/optimization-preview/approve', coordinator, approve(before))).status,
      409,
    );
    assert.equal(await Grants.countDocuments(), 0);

    const queue = await call(base + '/delegatable-cases', coordinator);
    assert.equal(queue.status, 200);
    assert.equal((await call(base + '/delegatable-cases', first)).status, 403);
    const untouchedPlan = await preview();
    const targets = untouchedPlan.recommendations;
    const crowded = approve(untouchedPlan);
    crowded.recipientOverrides = [
      {
        caseId: targets[0].caseId,
        recipientId: targets[1].proposedAdvisor._id,
        reason: 'Same coverage advisor',
      },
    ];
    assert.equal(
      (await call(base + '/optimization-preview/approve', coordinator, crowded)).status,
      409,
    );
    assert.equal(await Grants.countDocuments(), 0);
    const caseId = targets[0].caseId;
    const directReply = await call(
      base + '/direct-delegation-preview?caseId=' + caseId,
      coordinator,
    );
    assert.equal(directReply.status, 200);
    const direct = directReply.data;
    assert.equal(direct.recommendations.length, 1);
    const proposal = direct.recommendations[0];
    const candidate = proposal.eligibleRecipients.find(
      (row) => row._id !== proposal.proposedAdvisor._id,
    );
    assert.ok(candidate);
    const input = {
      ...approve(direct),
      directCaseId: caseId,
      recipientOverrides: [{ caseId, recipientId: candidate._id, reason: '' }],
    };
    assert.equal(
      (await call(base + '/optimization-preview/approve', coordinator, input)).status,
      400,
    );
    input.recipientOverrides[0].reason = 'Continuous coverage';
    const approved = await call(base + '/optimization-preview/approve', coordinator, input);
    assert.equal(approved.status, 200, approved.message);
    const [manual] = approved.data.delegations;
    assert.equal(manual.recipient, candidate._id);
    assert.equal(manual.approvedBy, String(coordinator._id));
    assert.match(manual.reason, /Continuous coverage/);
    assert.equal(manual.overrideReason, 'Continuous coverage');
    assert.equal(manual.recommendedAdvisor, proposal.proposedAdvisor._id);
    assert.equal(manual.workloadImpact.points, 2);
    assert.equal(
      (
        await call(base + '/delegations/' + manual._id + '/revoke', coordinator, {
          reason: 'Return to source',
        })
      ).status,
      200,
    );

    const manualHistory = await call(
      base +
        '/delegation-history?overridden=true&status=REVOKED&search=' +
        encodeURIComponent(source.fullName),
      coordinator,
    );
    assert.equal(manualHistory.status, 200);
    assert.equal(manualHistory.data[0].revocationReason, 'Return to source');
    assert.equal(manualHistory.data[0].history.at(-1).actor._id, String(coordinator._id));
    const scoped = await call(base + '/relief-preview/' + source._id, coordinator);
    const current = scoped.data.plan;
    const attempts = [approve(current), approve(current)].map((input) => ({
      ...input,
      sourceAdvisorId: current.sourceAdvisorId,
    }));
    const responses = await Promise.all(
      attempts.map((body) => call(base + '/optimization-preview/approve', coordinator, body)),
    );
    assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409]);
    const index = responses.findIndex(({ status }) => status === 200);
    const applied = responses[index].data.delegations;
    assert.equal(applied.length, 2);
    assert.equal(await Grants.countDocuments({ status: 'ACTIVE' }), 2);
    assert.equal(
      (await call(base + '/optimization-preview/approve', coordinator, attempts[index])).data
        .replayed,
      true,
    );

    const overview = (await call(base, coordinator)).data;
    assert.equal(overview.department.weightedWorkload, 4);
    const originalAdvisor = overview.advisors.find((row) => row._id === String(source._id));
    assert.equal(originalAdvisor.weightedWorkload, 0);
    assert.equal(originalAdvisor.assignedStudentCount, 2);
    const grants = (await call(base + '/me/delegations', first)).data;
    let [myGrant] = grants;
    assert.equal(grants.length, 1);
    const foreign = applied.find((grant) => String(grant.recipient) === String(second._id));
    const route = '/slot-change-requests/staff/';
    assert.equal((await call(route + foreign.source, first)).status, 404);
    assert.equal((await call(route + foreign.source + '/reject', first, {})).status, 404);
    assert.equal((await call(route + myGrant.source, first)).status, 200);
    await Grants.updateOne(
      { _id: myGrant._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } },
    );
    assert.equal((await call(base + '/me/delegations', first)).data[0].status, 'EXPIRED');
    assert.equal((await call(route + myGrant.source + '/reject', first, {})).status, 404);
    const restored = (await call(base, coordinator)).data;
    assert.equal(
      restored.advisors.find((row) => row._id === String(source._id)).weightedWorkload,
      2,
    );
    const expiryReplan = await preview();
    const expiryApproval = await call(
      base + '/optimization-preview/approve',
      coordinator,
      approve(expiryReplan),
    );
    assert.equal(expiryApproval.status, 200, expiryApproval.message);
    assert.equal(await Grants.countDocuments({ status: 'EXPIRED' }), 1);
    myGrant = expiryApproval.data.delegations[0];
    const comparison = await call(route + myGrant.source + '/comparison', first);
    assert.ok(comparison.data.canApprove);
    await AcademicTerm.updateOne(
      { _id: term._id },
      { $set: { advisingDeadline: new Date(Date.now() - 60_000) } },
    );
    const decision = await call(route + myGrant.source + '/approve', first, {
      replacementSlot: String(alternative._id),
    });
    assert.equal(decision.status, 200, decision.message);
    assert.equal((await Slot.findById(original._id)).assignedCount, 1);
    assert.equal((await Slot.findById(alternative._id)).assignedCount, 1);
    assert.equal((await call(route + myGrant.source + '/reject', first, {})).status, 404);
    const revoked = await call(base + '/delegations/' + foreign._id + '/revoke', coordinator, {});
    assert.equal(revoked.status, 200);
    assert.equal(revoked.data.status, 'REVOKED');
    assert.equal((await call(route + foreign.source + '/reject', second, {})).status, 404);
    const replacement = await call(
      base + '/optimization-preview/approve',
      coordinator,
      approve(await preview()),
    );
    assert.equal(replacement.status, 200, replacement.message);
    const recipient = [first, second].find(
      (advisor) => String(advisor._id) === replacement.data.delegations[0].recipient,
    );
    assert.ok(recipient);
    assert.equal((await call(route + foreign.source + '/reject', recipient, {})).status, 200);
    assert.equal(await Grants.countDocuments({ status: 'COMPLETED' }), 2);
    assert.equal(
      await NotificationDelivery.countDocuments({ eventType: /^DELEGATOR_/, channel: 'EMAIL' }),
      0,
    );
    const send = async () => assert.fail('No real email during Delegator tests');
    await drainNotificationDeliveries({ send });
    await drainNotificationDeliveries({ send });
    assert.equal(
      await Notification.countDocuments({ type: 'DELEGATOR_COMPLETED', user: coordinator._id }),
      2,
    );
    assert.equal(
      await Notification.countDocuments({ type: 'DELEGATOR_REVOKED', user: source._id }),
      2,
    );
    assert.equal(
      await Notification.countDocuments({ type: 'DELEGATOR_OVERRIDDEN', user: candidate._id }),
      1,
    );
    assert.equal((await call(base, coordinator)).data.department.weightedWorkload, 0);
    const analytics = await call(base + '/analytics?kind=SLOT_CHANGE', coordinator);
    assert.equal(analytics.status, 200);
    assert.equal(analytics.data.activity.completed, 2);
    assert.equal(analytics.data.activity.uniqueCases, 2);
    assert.ok(analytics.data.activity.approved > analytics.data.activity.uniqueCases);
    assert.equal(analytics.data.activity.completedWork.points, 4);
    assert.equal(analytics.data.workforce.workload, 0);
    assert.equal((await call(base + '/analytics', first)).status, 403);
    assert.equal((await call(base + '/analytics', students[0])).status, 403);
    assert.equal(JSON.stringify(analytics.data).includes(String(students[0]._id)), false);
    assert.equal((await call(base + '/analytics?from=2026-02-30', coordinator)).status, 400);
    for (const student of students) {
      const stored = await User.findById(student._id);
      assert.equal(String(stored.studentProfile.assignedAdvisor), String(source._id));
      assert.equal(stored.studentProfile.advisorHistory.length, 1);
      assert.equal(String(stored.studentProfile.advisorHistory[0].advisor), String(source._id));
    }
  },
);
