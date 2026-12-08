import assert from 'node:assert/strict';
import test from 'node:test';
import { EnrollmentDemand } from '../models/EnrollmentDemand.js';
import { Slot } from '../models/Slot.js';
import { captureEnrollmentDemand } from './enrollmentDemand.service.js';

test('capture writes a unique observation only with no held seat or free alternative', async (t) => {
  let stillFull = true;
  let hasHeld = true;
  let hasFree = false;
  t.mock.method(Slot, 'exists', async (filter) =>
    filter._id === 'attempted' ? stillFull : filter._id ? hasHeld : hasFree,
  );
  const write = t.mock.method(EnrollmentDemand, 'updateOne', async () => {});
  const context = {
    slots: [{ _id: 'attempted', offering: { _id: 'offering' }, type: 'TUTORIAL' }],
    heldSlotIds: new Set(['slot']),
    student: 'student',
    term: 'term',
    source: 'ADVISING',
    version: 4,
  };
  await captureEnrollmentDemand(context);
  assert.equal(write.mock.callCount(), 0);
  hasHeld = false;
  hasFree = true;
  await captureEnrollmentDemand(context);
  assert.equal(write.mock.callCount(), 0);
  hasFree = false;
  await captureEnrollmentDemand(context);
  stillFull = false;
  await captureEnrollmentDemand(context);
  assert.equal(write.mock.callCount(), 1);
  const [filter, update, options] = write.mock.calls[0].arguments;
  assert.deepEqual(
    [filter.term, filter.offering, filter.component, filter.student],
    ['term', 'offering', 'TUTORIAL', 'student'],
  );
  assert.equal(options.upsert, true);
  assert.equal(update.$set.scheduleVersion, 4);
  assert.ok(
    EnrollmentDemand.schema
      .indexes()
      .some(
        ([fields, config]) =>
          config.unique && Object.keys(fields).join(',') === 'term,offering,component,student',
      ),
  );
});
