import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createOfferingSchema,
  listOfferingsQuery,
  updateOfferingSchema,
  updateSlotSchema,
} from './courseOffering.validators.js';

const id = '000000000000000000000001';
const meeting = { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'C7.301' };
const slot = { type: 'LECTURE', groupNumber: 1, capacity: 30, meetings: [meeting] };

// { "slots.0.capacity": "The capacity cannot be negative", … }
const errorsOf = (schema, input) =>
  Object.fromEntries(
    schema.safeParse(input).error.issues.map((issue) => [issue.path.join('.'), issue.message]),
  );

test('an empty create form asks to select a course and a term', () => {
  assert.deepEqual(errorsOf(createOfferingSchema, { course: '', term: '' }), {
    course: 'Select a course',
    term: 'Select a term',
  });
  assert.deepEqual(errorsOf(createOfferingSchema, {}), {
    course: 'Select a course',
    term: 'Select a term',
  });
});

test('slot, meeting and eligible group errors use the form field paths and plain words', () => {
  const errors = errorsOf(createOfferingSchema, {
    course: id,
    term: id,
    eligibleGroups: [{ major: 'CS', semester: 5 }, { major: '', semester: null }],
    slots: [
      { ...slot, meetings: [{ ...meeting, endTime: '08:00' }] },
      { ...slot, groupNumber: 0, capacity: -5 },
      { ...slot, meetings: [] },
    ],
  });
  assert.deepEqual(errors, {
    'eligibleGroups.1.major': 'Select a major',
    'eligibleGroups.1.semester': 'Select a semester',
    'slots.0.meetings.0.endTime': 'End time must be later than start time',
    'slots.1.groupNumber': 'The group number must be 1 or more',
    'slots.1.capacity': 'The capacity cannot be negative',
    'slots.2.meetings': 'A slot needs at least one meeting',
  });
});

test('valid offerings and partial updates still pass', () => {
  assert.equal(
    createOfferingSchema.safeParse({
      course: id,
      term: id,
      eligibleGroups: [{ major: 'DMET', semester: 7 }],
      slots: [slot],
    }).success,
    true,
  );
  assert.deepEqual(updateOfferingSchema.parse({ isPublished: true }), { isPublished: true });
  assert.equal(updateOfferingSchema.safeParse({}).success, false);
  assert.deepEqual(errorsOf(updateSlotSchema, { meetings: [] }), {
    meetings: 'A slot needs at least one meeting',
  });
  assert.deepEqual(errorsOf(updateSlotSchema, { capacity: 'x' }), {
    capacity: 'Enter the capacity as a number',
  });
});

test('REQ-25 two meetings of one group may not overlap', () => {
  const result = updateSlotSchema.safeParse({
    meetings: [
      { day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H1' },
      { day: 'SAT', startTime: '09:00', endTime: '10:30', room: 'H2' },
    ],
  });
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues[0].path, ['meetings', 1, 'startTime']);
  const apart = updateSlotSchema.safeParse({
    meetings: [
      { day: 'SAT', startTime: '08:15', endTime: '09:45' },
      { day: 'SUN', startTime: '08:15', endTime: '09:45' },
    ],
  });
  assert.equal(apart.success, true);
});

test('REQ-23 list query: blank filters mean no filter; repeated or malformed values are rejected', () => {
  assert.equal(listOfferingsQuery.safeParse({ term: '', search: '', page: '1' }).success, true);
  assert.equal(listOfferingsQuery.safeParse({ sort: ['a', 'b'] }).success, false);
  assert.equal(listOfferingsQuery.safeParse({ term: 'not-an-id' }).success, false);
});
