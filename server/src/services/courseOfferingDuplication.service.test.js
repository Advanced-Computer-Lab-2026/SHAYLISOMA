import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import {
  duplicateCourseOfferings,
  previewCourseOfferingDuplication,
} from './courseOfferingDuplication.service.js';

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
    eligibleGroups:
      index === 0
        ? [
            { major: 'CS', semester: 1 },
            { major: 'DMET', semester: 2 },
          ]
        : [{ major: 'CS', semester: index + 1 }],
    isPublished: index !== 0,
    assessments:
      index === 0
        ? [
            {
              _id: 'assessment-1',
              type: 'MIDTERM',
              title: 'Midterm',
              date: '2026-02-01',
              startTime: '09:00',
              endTime: '11:00',
              weight: 25,
              isTentative: false,
            },
          ]
        : [],
  }));
  const targetOffering = {
    _id: targetOfferingId,
    course: courses[2],
    term: targetTermId,
    instructors: ['Dr Other'],
    eligibleGroups: [{ major: 'CS', semester: 1 }],
    isPublished: true,
  };
  const sourceSlots = [
    {
      _id: 'source-slot-lecture',
      offering: sourceOfferingIds[0],
      course: courses[0],
      term: sourceTermId,
      type: 'LECTURE',
      groupNumber: 1,
      meetings: [{ day: 'MON', startTime: '09:00', endTime: '10:00', room: 'R1' }],
      capacity: 25,
      assignedCount: 18,
    },
    {
      _id: 'source-slot-tutorial',
      offering: sourceOfferingIds[0],
      course: courses[0],
      term: sourceTermId,
      type: 'TUTORIAL',
      groupNumber: 2,
      meetings: [{ day: 'WED', startTime: '11:00', endTime: '12:30', room: 'R2' }],
      capacity: 20,
      assignedCount: 7,
    },
    {
      _id: 'source-slot-lab',
      offering: sourceOfferingIds[0],
      course: courses[0],
      term: sourceTermId,
      type: 'LAB',
      groupNumber: 3,
      meetings: [{ day: 'THU', startTime: '13:00', endTime: '14:30', room: 'R3' }],
      capacity: 15,
      assignedCount: 2,
    },
    {
      _id: 'source-slot-shared-instructor',
      offering: sourceOfferingIds[1],
      course: courses[1],
      term: sourceTermId,
      type: 'LECTURE',
      groupNumber: 1,
      meetings: [{ day: 'MON', startTime: '09:00', endTime: '10:00', room: 'R4' }],
      capacity: 25,
      assignedCount: 9,
    },
    {
      _id: 'source-slot-existing-offering',
      offering: sourceOfferingIds[2],
      course: courses[2],
      term: sourceTermId,
      type: 'LECTURE',
      groupNumber: 1,
      meetings: [{ day: 'FRI', startTime: '10:00', endTime: '11:30', room: 'R5' }],
      capacity: 30,
      assignedCount: 12,
    },
  ];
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

  return { createdOfferings, createdSlots, targetOffering };
}

test('REQ-24 copies complete unpublished drafts, skips existing courses and reports conflicts', async (t) => {
  const { createdOfferings, createdSlots, targetOffering } = fixtures(t);
  const result = await duplicateCourseOfferings({ sourceTermId, targetTermId });

  assert.deepEqual(result.summary, { copied: 2, skipped: 1, conflicts: 2 });
  assert.equal(result.copied.length, 2);
  assert.equal(result.copiedWithConflicts, 2);
  assert.deepEqual(createdOfferings[0].assessments, [
    {
      type: 'MIDTERM',
      title: 'Midterm',
      date: '2026-10-02',
      startTime: '09:00',
      endTime: '11:00',
      weight: 25,
      isTentative: true,
    },
  ]);
  assert.equal(result.skipped[0].course, 'CSEN 103');
  assert.deepEqual(result.conflicts.map((conflict) => conflict.type).sort(), [
    'INSTRUCTOR',
    'ROOM',
  ]);
  assert.match(
    result.conflicts.find((conflict) => conflict.type === 'ROOM').clashesWith.course,
    /CSEN 103/,
  );
  assert.match(
    result.conflicts.find((conflict) => conflict.type === 'INSTRUCTOR').instructor,
    /Dr Shared/,
  );
  assert.deepEqual(
    createdOfferings.map(({ course, term, instructors, eligibleGroups, isPublished }) => ({
      course,
      term,
      instructors,
      eligibleGroups,
      isPublished,
    })),
    [
      {
        course: 'course-1',
        term: targetTermId,
        instructors: ['Dr Shared'],
        eligibleGroups: [
          { major: 'CS', semester: 1 },
          { major: 'DMET', semester: 2 },
        ],
        isPublished: false,
      },
      {
        course: 'course-2',
        term: targetTermId,
        instructors: ['Dr Shared'],
        eligibleGroups: [{ major: 'CS', semester: 2 }],
        isPublished: false,
      },
    ],
  );
  assert.deepEqual(
    createdSlots.map(({ type, groupNumber, meetings, capacity, assignedCount }) => ({
      type,
      groupNumber,
      meetings,
      capacity,
      assignedCount,
    })),
    [
      {
        type: 'LECTURE',
        groupNumber: 1,
        meetings: [{ day: 'MON', startTime: '09:00', endTime: '10:00', room: 'R1' }],
        capacity: 25,
        assignedCount: 0,
      },
      {
        type: 'TUTORIAL',
        groupNumber: 2,
        meetings: [{ day: 'WED', startTime: '11:00', endTime: '12:30', room: 'R2' }],
        capacity: 20,
        assignedCount: 0,
      },
      {
        type: 'LAB',
        groupNumber: 3,
        meetings: [{ day: 'THU', startTime: '13:00', endTime: '14:30', room: 'R3' }],
        capacity: 15,
        assignedCount: 0,
      },
      {
        type: 'LECTURE',
        groupNumber: 1,
        meetings: [{ day: 'MON', startTime: '09:00', endTime: '10:00', room: 'R4' }],
        capacity: 25,
        assignedCount: 0,
      },
    ],
  );
  assert.equal(
    createdSlots.every((slot) => !Object.hasOwn(slot, 'remainingCapacity')),
    true,
  );
  assert.equal(targetOffering.isPublished, true);
  assert.deepEqual(targetOffering.instructors, ['Dr Other']);
});

test('REQ-24 preview shows copy and conflict outcomes without creating records', async (t) => {
  const { createdOfferings, createdSlots } = fixtures(t);
  const preview = await previewCourseOfferingDuplication({ sourceTermId, targetTermId });

  assert.equal(preview.rows.length, 3);
  assert.equal(preview.rows[0].skipped, false);
  assert.deepEqual(preview.rows[0].groups, ['LECTURE', 'TUTORIAL', 'LAB']);
  assert.deepEqual(preview.rows[0].instructors, ['Dr Shared']);
  assert.deepEqual(preview.rows[0].eligibleGroups, [
    { major: 'CS', semester: 1 },
    { major: 'DMET', semester: 2 },
  ]);
  assert.equal(preview.rows[0].conflicts.length, 2);
  assert.equal(preview.rows[1].conflicts.length, 1);
  assert.equal(preview.rows[2].skipped, true);
  assert.equal(createdOfferings.length, 0);
  assert.equal(createdSlots.length, 0);
});

test('REQ-24 rejects copying a term into itself', async (t) => {
  fixtures(t);
  await assert.rejects(duplicateCourseOfferings({ sourceTermId, targetTermId: sourceTermId }), {
    status: 400,
    message: 'Source and target terms must be different',
  });
});

test('REQ-24 rejects a source term that is not earlier than the target', async (t) => {
  fixtures(t);
  await assert.rejects(
    duplicateCourseOfferings({ sourceTermId: targetTermId, targetTermId: sourceTermId }),
    { status: 400, message: 'The source term must be earlier than the target term' },
  );
});
