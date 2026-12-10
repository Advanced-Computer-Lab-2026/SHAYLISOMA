import assert from 'node:assert/strict';
import test from 'node:test';
import { doubleSwitchFixture } from './helpers/doubleSwitchFixture.js';
import { databaseOptions, expectStatus, models } from './helpers/test-environment.js';

test(
  'REQ-35/36/38 swap reads identify each tutorial by template across multiple destinations',
  databaseOptions,
  async (t) => {
    const { request, students, templates, open } = await doubleSwitchFixture(t);
    const [owner, taker] = students;
    // These three tutorials share a group. Their numbers deliberately differ from their slot groups.
    for (const [i, template] of templates.entries()) {
      await models.ScheduleTemplate.updateOne(
        { _id: template._id },
        { groupNumber: 1, tutorialNumber: i + 7 },
      );
    }
    const swap = await open(owner, [1, 2]);
    const mine = async () => expectStatus(await request('/swaps/mine', owner), 200);
    const eligible = async () => expectStatus(await request('/swaps/eligible', taker), 200);
    const labels = (row) =>
      [row.requesterSchedule, ...row.desiredGroups].map(({ groupNumber, tutorialNumber }) => [
        groupNumber,
        tutorialNumber,
      ]);

    const history = await mine();
    assert.equal(history.currentSchedule.tutorialNumber, 7);
    assert.deepEqual(labels(history.requests[0]), [
      [1, 7],
      [1, 8],
      [1, 9],
    ]);
    assert.deepEqual(labels((await eligible()).requests[0]), [
      [1, 7],
      [1, 8],
      [1, 9],
    ]);
    assert.deepEqual(
      history.requests[0].desiredGroups.map(({ template }) => template),
      templates.slice(1).map(({ _id }) => String(_id)),
    );

    // Older templates without a tutorial number use the original first tutorial. A deleted
    // template leaves its timetable intact, with no reliable tutorial number in the snapshot.
    await models.ScheduleTemplate.updateOne(
      { _id: templates[0]._id },
      { $unset: { tutorialNumber: '' } },
    );
    await models.ScheduleTemplate.deleteOne({ _id: templates[2]._id });
    const fallback = [
      [1, 1],
      [1, 8],
      [1, null],
    ];
    assert.deepEqual(labels((await mine()).requests[0]), fallback);
    assert.deepEqual(labels((await eligible()).requests[0]), fallback);
    expectStatus(await request(`/swaps/${swap._id}/complete`, taker, 'POST', {}), 200);
  },
);
