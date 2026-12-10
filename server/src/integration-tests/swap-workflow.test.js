import assert from 'node:assert/strict';
import test from 'node:test';
import { doubleSwitchFixture } from './helpers/doubleSwitchFixture.js';
import { databaseOptions, expectStatus, models } from './helpers/test-environment.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { recomputeWorkflowStatus } from '../services/workflow.service.js';

test(
  'REQ-6/35–39/122 reconcile swap records with the current assignment',
  databaseOptions,
  async (t) => {
    const fixture = await doubleSwitchFixture(t);
    const [owner, taker] = fixture.students;
    const { request, term, templates, coordinator } = fixture;
    const profileStatus = async () =>
      (await models.User.findById(taker._id)).studentProfile.workflowStatus;

    await t.test(
      'the first coordinator visit expires open requests before filtering and counting',
      async () => {
        const first = await fixture.open(owner, [1]);
        const second = await fixture.open(taker, [0]);
        // Simulate a request closed by an older release while its workflow still says open.
        await models.SwapRequest.updateOne({ _id: first._id }, { status: 'EXPIRED' });
        await models.AcademicTerm.updateOne(
          { _id: term._id },
          { swapDeadline: new Date(Date.now() - 1) },
        );
        const response = await request(
          '/workflow-dashboard?requestType=EXPIRED_GROUP_SWAP&limit=1',
          coordinator,
        );
        const rows = expectStatus(response, 200);
        assert.equal(response.meta.total, 2);
        assert.equal(rows.length, 1);
        assert.equal(rows[0].workflowStatus, 'SWAP_EXPIRED');
        assert.equal((await models.SwapRequest.findById(second._id)).status, 'EXPIRED');
        assert.equal(await profileStatus(), 'SWAP_EXPIRED');
        assert.deepEqual(
          expectStatus(
            await request('/workflow-dashboard?requestType=OPEN_GROUP_SWAP', coordinator),
            200,
          ),
          [],
        );
      },
    );

    await t.test(
      'a legacy direct completion belongs to this assignment until it is replaced',
      async () => {
        await fixture.reset();
        const swap = await fixture.open(owner, [1]);
        expectStatus(await request(`/swaps/${swap._id}/complete`, taker, 'POST', {}), 200);
        const receipt = { recipient: taker._id, eventType: 'SWAP_COMPLETED' };
        assert.equal(
          (
            await NotificationDelivery.updateOne(receipt, {
              eventKey: `SWAP_COMPLETED:${swap._id}:completed`,
            })
          ).matchedCount,
          1,
        );
        await recomputeWorkflowStatus(taker._id);
        assert.equal(await profileStatus(), 'SWAP_COMPLETED');
        expectStatus(await fixture.assign(taker, templates[0]), 200);
        assert.equal(await profileStatus(), 'SCHEDULE_ASSIGNED');
      },
    );

    await t.test(
      'a legacy open request from a prior revision can be replaced only once',
      async () => {
        await fixture.reset();
        const own = await fixture.open(taker, [2]);
        const incoming = await fixture.open(owner, [1]);
        expectStatus(await request(`/swaps/${incoming._id}/complete`, taker, 'POST', {}), 200);
        assert.equal((await models.SwapRequest.findById(own._id)).status, 'WITHDRAWN');
        // Restore the inconsistent state left by pre-fix direct swaps.
        await models.SwapRequest.updateOne({ _id: own._id }, { status: 'OPEN' });
        const desired = { desiredGroupIds: [templates[2]._id] };
        const submissions = await Promise.all([
          request('/swaps', taker, 'POST', desired),
          request('/swaps', taker, 'POST', desired),
        ]);
        assert.deepEqual(submissions.map(({ status }) => status).sort(), [201, 409]);
        assert.equal((await models.SwapRequest.findById(own._id)).status, 'WITHDRAWN');
        assert.equal(
          await models.SwapRequest.countDocuments({ requester: taker._id, status: 'OPEN' }),
          1,
        );
        assert.equal(await profileStatus(), 'SWAP_REQUEST_OPEN');
      },
    );
  },
);
