import assert from 'node:assert/strict';
import test from 'node:test';
import { validateScheduleSlots, scheduleItems } from './scheduleValidation.js';
import {
  createTemplateSchema,
  updateTemplateSchema,
} from '../validators/scheduleTemplate.validators.js';

const term = '000000000000000000000001';
const course = {
  _id: '000000000000000000000002',
  code: 'CSEN 301',
  lectureHours: 4,
  tutorialHours: 2,
  labHours: 0,
};
const offering = {
  _id: '000000000000000000000003',
  course: course._id,
  term,
  isPublished: true,
  eligibleGroups: [{ major: 'CS', semester: 3 }],
};
const lecture = {
  _id: '000000000000000000000004',
  course,
  offering,
  term,
  type: 'LECTURE',
  meetings: [
    { day: 'SAT', startTime: '08:15', endTime: '09:45' },
    { day: 'MON', startTime: '08:15', endTime: '09:45' },
  ],
};
const tutorial = {
  ...lecture,
  _id: '000000000000000000000005',
  type: 'TUTORIAL',
  meetings: [{ day: 'SAT', startTime: '10:00', endTime: '11:30' }],
};
const target = { term, major: 'CS', semester: 3, complete: true };

test('REQ-61 repeat exception bypasses only semester eligibility', () => {
  const repeatTarget = { ...target, semester: 5, mandatoryCourseIds: new Set([course._id]) };
  assert.doesNotThrow(() => validateScheduleSlots([lecture, tutorial], repeatTarget));
  for (const mandatoryCourseIds of [undefined, new Set(['another-course'])]) {
    assert.throws(() => validateScheduleSlots([lecture, tutorial], { ...repeatTarget, mandatoryCourseIds }), /not offered/);
  }
  for (const change of [
    { major: 'DMET' },
    { term: 'another-term' },
  ]) {
    assert.throws(() => validateScheduleSlots([lecture, tutorial], { ...repeatTarget, ...change }));
  }
  assert.throws(() => validateScheduleSlots([
    { ...lecture, offering: { ...offering, isPublished: false } }, tutorial,
  ], repeatTarget), /published/);
  assert.throws(() => validateScheduleSlots([lecture], repeatTarget), /tutorial meetings/);
  assert.throws(() => validateScheduleSlots([
    lecture, { ...tutorial, meetings: lecture.meetings },
  ], repeatTarget), /clash/);
});

test('REQ-28/29 strict input rejects duplicate IDs, injected publication and invalid cohorts', () => {
  const input = { term, major: 'CS', semester: 3, groupNumber: 1, slots: [lecture._id] };
  assert.equal(createTemplateSchema.safeParse(input).success, true);
  for (const change of [
    { slots: [lecture._id, lecture._id] },
    { isPublished: true },
    { semester: 11 },
    { groupNumber: 0 },
  ]) {
    assert.equal(createTemplateSchema.safeParse({ ...input, ...change }).success, false);
  }
  assert.equal(updateTemplateSchema.safeParse({}).success, false);
});
test('REQ-28–31 completeness includes every meeting; no lab is required for zero lab hours', () => {
  assert.doesNotThrow(() => validateScheduleSlots([lecture, tutorial], target));
  assert.throws(() => validateScheduleSlots([lecture], target), /tutorial meetings/);
  assert.throws(
    () =>
      validateScheduleSlots(
        [{ ...lecture, meetings: lecture.meetings.slice(0, 1) }, tutorial],
        target,
      ),
    /lecture meetings/,
  );
  assert.doesNotThrow(() => validateScheduleSlots([lecture], { ...target, complete: false }));
  assert.throws(() => validateScheduleSlots([], target), /Select courses/);
  assert.deepEqual(scheduleItems([lecture, tutorial]), [
    { course: course._id, slots: [lecture._id, tutorial._id] },
  ]);
});
test('REQ-28–31 rejects unpublished/wrong-term/wrong-cohort slots, duplicate components and overlaps', () => {
  for (const changed of [
    { ...lecture, offering: { ...offering, isPublished: false } },
    { ...lecture, term: 'other' },
    { ...lecture, offering: { ...offering, eligibleGroups: [] } },
  ])
    assert.throws(() => validateScheduleSlots([changed, tutorial], target));
  assert.throws(() => validateScheduleSlots([lecture, lecture, tutorial], target), /Choose one/);
  assert.throws(
    () =>
      validateScheduleSlots(
        [
          lecture,
          { ...tutorial, meetings: [{ day: 'SAT', startTime: '09:00', endTime: '10:30' }] },
        ],
        target,
      ),
    /clash/,
  );
  assert.throws(
    () =>
      validateScheduleSlots(
        [
          { ...lecture, groupNumber: 1 },
          {
            ...tutorial,
            groupNumber: 3,
            meetings: [{ day: 'SAT', startTime: '09:00', endTime: '10:30' }],
          },
        ],
        target,
      ),
    { message: 'CSEN 301 tutorial 3 clashes with CSEN 301 lecture 1 on Saturday at 09:00' },
  );
  assert.throws(
    () =>
      validateScheduleSlots(
        [
          {
            ...lecture,
            groupNumber: 2,
            meetings: [
              { day: 'MON', startTime: '10:00', endTime: '11:30' },
              { day: 'MON', startTime: '11:00', endTime: '12:30' },
            ],
          },
        ],
        { ...target, complete: false },
      ),
    { message: 'CSEN 301 lecture 2 has two meetings that overlap on Monday at 11:00' },
  );
  assert.doesNotThrow(() =>
    validateScheduleSlots(
      [lecture, { ...tutorial, meetings: [{ day: 'SAT', startTime: '09:45', endTime: '11:15' }] }],
      target,
    ),
  );
});
