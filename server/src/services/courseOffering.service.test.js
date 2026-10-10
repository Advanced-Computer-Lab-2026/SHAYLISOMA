import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { createOffering, getOffering, updateSlot } from './courseOffering.service.js';

const courseId = '000000000000000000000001';
const termId = '000000000000000000000002';
const meeting = { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'C7.301' };
const slot = (groupNumber, room = 'C7.301') => ({
  type: 'LECTURE',
  groupNumber,
  capacity: 30,
  meetings: [{ ...meeting, room }],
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
  t.mock.method(CourseOffering.db, 'transaction', async (callback) => callback(session));
  t.mock.method(Course, 'exists', () => query({ _id: courseId }));
  t.mock.method(AcademicTerm, 'exists', () => query({ _id: termId }));
  t.mock.method(Course, 'findById', () => query({ code: 'CSEN 501' }));
  t.mock.method(AcademicTerm, 'findById', () =>
    query(new AcademicTerm({ season: 'WINTER', academicYear: '2026/2027' })),
  );
  const offering = { _id: '000000000000000000000003', course: courseId, term: termId };
  const create = t.mock.method(CourseOffering, 'create', async () => [offering]);
  const findSlot = t.mock.method(Slot, 'findOne', () => query(null));
  const createSlot = t.mock.method(Slot, 'create', async () => []);
  return { create, findSlot, createSlot };
}

const duplicateKey = () => Object.assign(new Error('E11000'), { code: 11000 });

test('a duplicate offering names the course and the term', async (t) => {
  const { create } = setup(t);
  create.mock.mockImplementation(async () => {
    throw duplicateKey();
  });
  await assert.rejects(createOffering({ course: courseId, term: termId }), (error) => {
    assert.equal(error.status, 409);
    assert.equal(error.message, 'CSEN 501 already has an offering in Winter 2026/2027');
    assert.equal(error.errors[0].field, 'term');
    return true;
  });
});

test('a room clash names the slot at fault and points at its room input', async (t) => {
  const { findSlot } = setup(t);
  findSlot.mock.mockImplementation((filter) =>
    query(
      filter.meetings.$elemMatch.room === 'C7.301'
        ? {
            type: 'TUTORIAL',
            groupNumber: 4,
            course: { code: 'CSEN 401' },
            meetings: [{ day: 'MON', startTime: '08:00', endTime: '09:00', room: 'C7.301' }],
          }
        : null,
    ),
  );
  await assert.rejects(
    createOffering({ course: courseId, term: termId, slots: [slot(1, 'B1'), slot(2)] }),
    (error) => {
      assert.equal(error.status, 409);
      assert.equal(
        error.message,
        'Lecture group 2: Room C7.301 is already used by CSEN 401 tutorial group 4 on MON 08:00–09:00',
      );
      assert.equal(error.errors[0].field, 'slots.1.meetings.0.room');
      return true;
    },
  );
});

test('a duplicate group points at the group number of the slot at fault', async (t) => {
  const { createSlot } = setup(t);
  createSlot.mock.mockImplementation(async ([s]) => {
    if (s.groupNumber === 1 && createSlot.mock.callCount() > 0) throw duplicateKey();
    return [s];
  });
  await assert.rejects(
    createOffering({ course: courseId, term: termId, slots: [slot(1, 'A1'), slot(1, 'A2')] }),
    (error) => {
      assert.equal(error.message, 'Lecture group 1 already exists in this offering');
      assert.deepEqual(error.errors, [
        { field: 'slots.1.groupNumber', message: 'Lecture group 1 already exists' },
      ]);
      return true;
    },
  );
});

test('editing one slot into a taken room highlights that meeting', async (t) => {
  t.mock.method(Slot, 'findById', async () => ({ _id: 'slot', term: termId, assignedCount: 0 }));
  t.mock.method(Slot, 'findOne', (filter) =>
    query(
      filter.meetings.$elemMatch.room === meeting.room
        ? { type: 'LAB', groupNumber: 2, course: null, meetings: [meeting] }
        : null,
    ),
  );
  await assert.rejects(
    updateSlot('slot', { meetings: [{ ...meeting, room: 'B1' }, meeting] }),
    (error) => error.errors[0].field === 'meetings.1.room' && /another course lab group 2/.test(error.message),
  );
});

test('a malformed offering id is "not found", not a server error', async (t) => {
  const find = t.mock.method(CourseOffering, 'findById', async () => null);
  await assert.rejects(getOffering('not-an-id'), { status: 404 });
  assert.equal(find.mock.callCount(), 0);
  await assert.rejects(getOffering(courseId), { status: 404 });
});
