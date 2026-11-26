import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { drainNotificationDeliveries } from '../services/notificationDelivery.service.js';

test(
  'REQ-117/120 real swap and finance actions deliver only to the intended inboxes',
  databaseOptions,
  async (t) => {
    const e = await startTestEnvironment(t);
    const {
      request,
      term,
      normal,
      secondNormal,
      advising,
      advisor,
      secondAdvisor,
      coordinator,
      templates,
      course,
    } = e;
    const { AcademicTerm, User, Payment, WalletTransaction } = models;
    await AcademicTerm.updateOne(
      { _id: term._id },
      { swapDeadline: new Date(Date.now() + 86400000) },
    );

    async function post(path, actor, body, status = 200) {
      return expectStatus(await request(path, actor, 'POST', body), status);
    }
    async function notes(actor, type) {
      const inbox = await request('/notifications', actor);
      assert.equal(inbox.status, 200);
      return inbox.data.filter((item) => item.type === type);
    }
    async function one(actor, type, link) {
      const [item, ...others] = await notes(actor, type);
      assert.equal(others.length, 0);
      assert.ok(item, type);
      assert.equal(item.isRead, false);
      assert.equal(item.link, link);
    }

    expectStatus(await e.assign(), 200);
    expectStatus(await e.assign(secondNormal, templates[1]), 200);
    const swap = await post('/swaps', normal, { desiredGroupIds: [templates[1]._id] }, 201);
    await drainNotificationDeliveries();
    await one(normal, 'SWAP_OPENED', '/swaps');
    assert.deepEqual(await notes(secondNormal, 'SWAP_OPENED'), []);
    const completion = '/swaps/' + swap._id + '/complete';
    const outcomes = await Promise.all([
      request(completion, secondNormal, 'POST', {}),
      request(completion, secondNormal, 'POST', {}),
    ]);
    assert.deepEqual(outcomes.map((result) => result.status).sort(), [200, 409]);
    await drainNotificationDeliveries();
    for (const student of [normal, secondNormal]) await one(student, 'SWAP_COMPLETED', '/swaps');
    assert.deepEqual(await notes(advising, 'SWAP_COMPLETED'), []);

    await e.createAdvisingSchedule();
    await User.updateOne(
      { _id: advising._id },
      {
        'studentProfile.assignedAdvisor': advisor._id,
        'studentProfile.workflowStatus': 'READY_TO_PROCESS',
      },
    );
    const schedule = await e.storedSchedule(advising);
    const paid = await ExtraHoursRequest.create({
      student: advising._id,
      advisor: advisor._id,
      term: term._id,
      schedule: schedule._id,
      scheduleVersion: schedule.version,
      isGraduatingWithinOneYear: false,
      decision: 'APPROVED',
      settlementStatus: 'PAID',
      settlementOption: 'PAY_NOW',
      requestedHours: 1,
      totalCost: 800,
      eligibility: {
        standardAllowance: 34,
        scheduledHours: 12,
        proposedHours: 13,
        maximumTotalHours: 34,
        isOnProbation: false,
        hasBachelorProject: false,
        checkedAt: new Date(),
      },
      courses: [
        {
          course: course._id,
          code: course.code,
          name: course.name,
          creditHours: 6,
          requestedHours: 1,
          isRepeated: false,
          pricePerHour: 800,
          subtotal: 800,
        },
      ],
    });
    const charge = await Payment.create({
      student: advising._id,
      request: paid._id,
      term: term._id,
      schedule: schedule._id,
      scheduleVersion: schedule.version,
      originalWorkflow: 'DRAFT',
      amount: 800,
      method: 'WALLET',
      reference: 'test-reversal',
      returnUrl: 'http://localhost/',
      status: 'PAID',
      inFlight: false,
      activatedAt: new Date(),
    });

    const submission = '/extra-hours-requests/' + paid._id + '/request-reversal';
    const financialRoute = '/extra-hours-financial-records/payments/' + charge._id;
    const reason = { reason: 'Student cancelled eligible course addition' };
    await post(submission, secondAdvisor, reason, 404);
    const first = await post(submission, advisor, reason, 201);
    const queue = expectStatus(
      await request('/extra-hours-financial-records/pending-reversals', coordinator),
      200,
    );
    assert.equal(queue[0].reversalRequest._id, first._id);
    const options = expectStatus(
      await request('/extra-hours-requests/reversal-options', advisor),
      200,
    );
    assert.equal(options[0].reversalRequest._id, first._id);
    const unrelated = expectStatus(
      await request('/extra-hours-requests/reversal-options', secondAdvisor),
      200,
    );
    assert.deepEqual(unrelated, []);
    const history = expectStatus(await request('/extra-hours-history/' + paid._id, advising), 200);
    assert.equal(history.reversalRequest, undefined);

    await post(submission, advisor, reason, 409);
    assert.equal(await WalletTransaction.countDocuments({ relatedId: charge._id }), 0);
    await drainNotificationDeliveries();
    await one(coordinator, 'FINANCIAL_REVERSAL_SUBMITTED', financialRoute);
    assert.deepEqual(await notes(e.admin, 'FINANCIAL_REVERSAL_SUBMITTED'), []);
    const details = expectStatus(await request(financialRoute, coordinator), 200);
    assert.equal(details.reversalRequest.status, 'PENDING');
    await post(financialRoute + '/decline-reversal', coordinator, {
      ...reason,
      reversalRequestId: first._id,
    });
    await post(
      financialRoute + '/reverse',
      coordinator,
      { ...reason, reversalRequestId: first._id },
      409,
    );
    const second = await post(submission, advisor, reason, 201);
    await post(
      financialRoute + '/decline-reversal',
      coordinator,
      { ...reason, reversalRequestId: first._id },
      409,
    );
    await post(financialRoute + '/reverse', coordinator, {
      ...reason,
      reversalRequestId: second._id,
    });
    await post(financialRoute + '/reverse', coordinator, reason, 409);
    await drainNotificationDeliveries();
    assert.equal(
      await WalletTransaction.countDocuments({ relatedId: charge._id, type: 'CREDIT' }),
      1,
    );
    await one(advising, 'REFUND_COMPLETED', '/wallet');
    assert.deepEqual(await notes(normal, 'REFUND_COMPLETED'), []);
    assert.equal(
      expectStatus(await request(financialRoute, coordinator), 200).reversalRequest.status,
      'COMPLETED',
    );
  },
);
