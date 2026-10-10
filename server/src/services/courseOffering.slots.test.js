// REQ-25 adding slots while editing an offering (Lena's cases from main).
import assert from 'node:assert/strict';
import test from 'node:test';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { updateOffering, updateSlot } from './courseOffering.service.js';
import { updateOfferingSchema } from '../validators/courseOffering.validators.js';

const id = '000000000000000000000001';
const slotId = '000000000000000000000002';
const offering = { _id: id, course: id, term: id };
const newSlot = (type = 'LECTURE') => ({
  type,
  groupNumber: 2,
  capacity: 30,
  meetings: [{ day: 'MON', startTime: '08:15', endTime: '09:45', room: 'Test room' }],
});

// A mongoose query stand-in: chainable .populate()/.session(), awaitable
const query = (result) => {
  const q = {
    populate: () => q,
    session: () => q,
    select: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

function setup(t) {
  const session = {};
  let committed = false;
  t.mock.method(CourseOffering.db, 'transaction', async (callback) => {
    const result = await callback(session);
    committed = true;
    return result;
  });
  t.mock.method(CourseOffering, 'findById', () => ({ session: async () => offering }));
  const update = t.mock.method(CourseOffering, 'findOneAndUpdate', async (_, change, options) => {
    assert.equal(options.session, session);
    assert.equal('slots' in change.$set, false);
    return offering;
  });
  const conflict = t.mock.method(Slot, 'findOne', () => query(null));
  const exists = t.mock.method(Slot, 'exists', () => ({ session: async () => ({ _id: slotId }) }));
  const create = t.mock.method(Slot, 'create', async (documents, options) => {
    assert.equal(options.session, session);
    return documents;
  });
  return { update, conflict, exists, create, committed: () => committed };
}

for (const type of ['LECTURE', 'TUTORIAL', 'LAB']) {
  test(`REQ-25 creates a new ${type} in the offering transaction`, async (t) => {
    const { create, committed } = setup(t);
    const slot = newSlot(type);
    assert.equal(await updateOffering(id, { instructors: ['Professor'], slots: [slot] }), offering);
    assert.deepEqual(create.mock.calls[0].arguments[0], [
      {
        ...slot,
        ...{
          offering: id,
          course: id,
          term: id,
        },
      },
    ]);
    assert.equal(committed(), true);
  });
}

test('REQ-25 preserves existing slot IDs without duplicating or changing reservations', async (t) => {
  const { create, exists } = setup(t);
  const input = updateOfferingSchema.parse({
    slots: [{ ...newSlot(), _id: slotId, assignedCount: 7 }],
  });
  assert.equal(input.slots[0]._id, slotId);
  assert.equal('assignedCount' in input.slots[0], false);
  await updateOffering(id, input);
  assert.equal(create.mock.callCount(), 0);
  assert.deepEqual(exists.mock.calls[0].arguments[0], { _id: slotId, offering: id });
});

test('REQ-25 rejects foreign persisted IDs rather than silently skipping additions', async (t) => {
  const { exists, create, committed } = setup(t);
  exists.mock.mockImplementation(() => ({ session: async () => null }));
  await assert.rejects(updateOffering(id, { slots: [{ ...newSlot(), _id: slotId }] }), {
    status: 404,
  });
  assert.equal(create.mock.callCount(), 0);
  assert.equal(committed(), false);
});

test('REQ-25 rejects conflicting rooms and does not commit offering changes', async (t) => {
  const { conflict, create, committed } = setup(t);
  conflict.mock.mockImplementation(() =>
    query({
      _id: slotId,
      type: 'LECTURE',
      groupNumber: 1,
      course: { code: 'CSEN 301' },
      meetings: newSlot().meetings,
    }),
  );
  await assert.rejects(updateOffering(id, { slots: [newSlot()] }), { status: 409 });
  assert.equal(create.mock.callCount(), 0);
  assert.equal(committed(), false);
});

test('REQ-25 slot creation failures propagate and duplicate groups return 409', async (t) => {
  const { create, committed } = setup(t);
  const failure = new Error('Write failed');
  create.mock.mockImplementation(async () => {
    throw failure;
  });
  await assert.rejects(updateOffering(id, { slots: [newSlot()] }), (error) => error === failure);
  assert.equal(committed(), false);
  create.mock.mockImplementation(async () => {
    throw Object.assign(new Error('Duplicate'), { code: 11000 });
  });
  await assert.rejects(updateOffering(id, { slots: [newSlot()] }), { status: 409 });
  assert.equal(committed(), false);
});

test('REQ-25 validates new slot values and meeting intervals', () => {
  for (const change of [
    { type: 'OTHER' },
    { groupNumber: 0 },
    { capacity: -1 },
    { meetings: [] },
    { meetings: [{ day: 'FRI', startTime: '08:15', endTime: '09:45' }] },
    { meetings: [{ day: 'MON', startTime: '09:45', endTime: '08:15' }] },
  ]) {
    assert.equal(
      updateOfferingSchema.safeParse({ slots: [{ ...newSlot(), ...change }] }).success,
      false,
    );
  }
});

test('REQ-25 dedicated slot updates preserve capacity guards and assigned counts', async (t) => {
  t.mock.method(Slot, 'findById', async () => ({ _id: slotId, term: id, assignedCount: 5 }));
  // the slot is in no schedule group and no student schedule
  t.mock.method(ScheduleTemplate, 'find', () => query([]));
  t.mock.method(StudentSchedule, 'find', () => query([]));
  const update = t.mock.method(Slot, 'findOneAndUpdate', async (filter, change) => {
    assert.deepEqual(filter, { _id: slotId, assignedCount: { $lte: 10 } });
    assert.deepEqual(change, { $set: { capacity: 10 } });
    return { _id: slotId, capacity: 10, assignedCount: 5 };
  });
  await assert.rejects(updateSlot(slotId, { capacity: 4 }), { status: 409 });
  assert.equal(update.mock.callCount(), 0);
  assert.equal((await updateSlot(slotId, { capacity: 10 })).assignedCount, 5);
});
