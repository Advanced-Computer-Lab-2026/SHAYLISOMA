import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { duplicateCourseOfferings } from './courseOfferingDuplication.service.js';

const sourceTermId = '000000000000000000000001';
const targetTermId = '000000000000000000000002';
const sourceOfferingIds = [
  '000000000000000000000011',
  '000000000000000000000012',
  '000000000000000000000013',
];
const targetOfferingId = '000000000000000000000021';

const query = (result) => {
  const q = {
    populate: () => q,
    session: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

function fixtures(t) {
  const sourceTerm = {
    _id: sourceTermId,
    season: 'WINTER',
    academicYear: '2025/2026',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-04-01'),
  };
  const targetTerm = {
    _id: targetTermId,
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: new Date('2026-09-01'),
    endDate: new Date('2027-01-01'),
  };
  const courses = [
    { _id: 'course-1', code: 'CSEN 101', name: 'Course One' },
    { _id: 'course-2', code: 'CSEN 102', name: 'Course Two' },
    { _id: 'course-3', code: 'CSEN 103', name: 'Course Three' },
  ];
  const sourceOfferings = courses.map((course, index) => ({
    _id: sourceOfferingIds[index],
    course,
    term: sourceTermId,
    instructors: index < 2 ? ['Dr Shared'] : ['Dr Other'],
    eligibleGroups: [{ major: 'CS', semester: 1 }],
    isPublished: index !== 0,
  }));
  const targetOffering = {
    _id: targetOfferingId,
    course: courses[2],
    term: targetTermId,
    instructors: ['Dr Other'],
    eligibleGroups: [{ major: 'CS', semester: 1 }],
    isPublished: true,
  };
  const sourceSlots = sourceOfferings.map((offering, index) => ({
    _id: `source-slot-${index}`,
    offering: offering._id,
    course: offering.course,
    term: sourceTermId,
    type: 'LECTURE',
    groupNumber: 1,
    meetings: [{ day: 'MON', startTime: '09:00', endTime: '10:00', room: index ? 'R2' : 'R1' }],
    capacity: 25,
    assignedCount: 18,
  }));
  const existingTargetSlot = {
    _id: 'target-slot',
    offering: targetOfferingId,
    course: courses[2],
    term: targetTermId,
    type: 'TUTORIAL',
    groupNumber: 2,
    meetings: [{ day: 'MON', startTime: '09:30', endTime: '10:30', room: 'R1' }],
    capacity: 20,
    assignedCount: 7,
  };

  t.mock.method(CourseOffering.db, 'transaction', async (callback) => callback({}));
  t.mock.method(AcademicTerm, 'findById', (id) =>
    query(String(id) === sourceTermId ? sourceTerm : targetTerm),
  );
  t.mock.method(CourseOffering, 'find', (filter) =>
    query(String(filter.term) === sourceTermId ? sourceOfferings : [targetOffering]),
  );
  const createdOfferings = [];
  t.mock.method(CourseOffering, 'create', async ([input]) => {
    const created = { ...input, _id: `new-offering-${createdOfferings.length}` };
    createdOfferings.push(created);
    return [created];
  });
  t.mock.method(Slot, 'find', (filter) =>
    query(filter.offering.$in[0] === sourceOfferingIds[0] ? sourceSlots : [existingTargetSlot]),
  );
  const createdSlots = [];
  t.mock.method(Slot, 'create', async (inputs) => {
    const result = inputs.map((input, index) => ({
      ...input,
      _id: `new-slot-${createdSlots.length + index}`,
    }));
    createdSlots.push(...result);
    return result;
  });

  return { createdOfferings, createdSlots };
}

test('REQ-24 copies drafts, skips existing courses, resets seats and reports conflicts', async (t) => {
  const { createdOfferings, createdSlots } = fixtures(t);
  const result = await duplicateCourseOfferings({ sourceTermId, targetTermId });

  assert.deepEqual(result.summary, { copied: 2, skipped: 1, conflicts: 2 });
  assert.equal(result.copied.length, 2);
  assert.equal(result.skipped[0].course, 'CSEN 103');
  assert.deepEqual(
    result.conflicts.map((conflict) => conflict.type).sort(),
    ['INSTRUCTOR', 'ROOM'],
  );
  assert.match(
    result.conflicts.find((conflict) => conflict.type === 'ROOM').clashesWith.course,
    /CSEN 103/,
  );
  assert.match(
    result.conflicts.find((conflict) => conflict.type === 'INSTRUCTOR').instructor,
    /Dr Shared/,
  );
  assert.equal(createdOfferings.every((offering) => offering.isPublished === false), true);
  assert.equal(createdSlots.every((slot) => slot.assignedCount === 0), true);
  assert.equal(createdSlots.every((slot) => slot.capacity === 25), true);
  assert.equal(createdSlots[0].meetings[0].room, 'R1');
});

test('REQ-24 rejects copying a term into itself', async (t) => {
  fixtures(t);
  await assert.rejects(
    duplicateCourseOfferings({ sourceTermId, targetTermId: sourceTermId }),
    { status: 400, message: 'Source and target terms must be different' },
  );
});

test('REQ-24 rejects a source term that is not earlier than the target', async (t) => {
  fixtures(t);
  await assert.rejects(
    duplicateCourseOfferings({ sourceTermId: targetTermId, targetTermId: sourceTermId }),
    { status: 400, message: 'The source term must be earlier than the target term' },
  );
});
