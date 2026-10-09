import assert from 'node:assert/strict';
import test from 'node:test';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { COURSES } from '../seed/data/courses.js';
import { planWinterOfferings } from '../seed/data/offerings.js';
import { advisingScheduleBody } from '../validators/advisingSchedule.validators.js';
import { getAdvisingScheduleOptions, saveAdvisingSchedule } from './advisingSchedule.service.js';

const term = { _id: 'term' };
const viewer = { role: 'ADVISOR' };
const student = {
  _id: 'reem',
  studentProfile: { major: 'CS', currentSemester: 5, academicStanding: 'GOOD_STANDING' },
};
const course = { ...COURSES.find((c) => c.code === 'CSEN 301'), _id: 'repeat' };
const planned = planWinterOfferings().offerings.find((o) => o.courseCode === course.code);
const offering = { ...planned, _id: 'offering', course: course._id, term: term._id };
const slots = planned.slots
  .filter((s) => s.type === 'LECTURE' || s.groupNumber === 3)
  .map((s, i) => ({
    ...s,
    _id: `slot-${i}`,
    term: term._id,
    offering,
    course,
    assignedCount: 0,
  }));

function query(value) {
  const result = Promise.resolve(value);
  for (const method of ['select', 'populate', 'lean', 'sort']) result[method] = () => result;
  return result;
}

function setup(
  t,
  {
    history = [
      { student: 'reem', status: 'UNATTENDED', course },
      { student: 'reem', status: 'FAILED', course },
    ],
    available = [offering],
    selected = slots,
    passed = ['CSEN 102', 'CSEN 202'],
  } = {},
) {
  t.mock.method(User, 'findOne', () => query(student));
  t.mock.method(AcademicTerm, 'findOne', () => query(term));
  t.mock.method(CourseResult, 'find', (filter) => {
    if (filter.status === 'PASSED') return query(passed.map((code) => ({ course: { code } })));
    return query(
      history.filter((r) => r.student === filter.student && filter.status.$in.includes(r.status)),
    );
  });
  t.mock.method(Course, 'findById', () => query(course));
  t.mock.method(CourseOffering, 'find', (filter) =>
    query(
      available.filter(
        (o) =>
          o.term === filter.term &&
          o.isPublished === filter.isPublished &&
          filter.$or.some(
            (branch) =>
              (!branch.course || branch.course.$in.includes(o.course)) &&
              o.eligibleGroups.some(
                (g) =>
                  g.major === branch.eligibleGroups.$elemMatch.major &&
                  (branch.eligibleGroups.$elemMatch.semester === undefined ||
                    g.semester === branch.eligibleGroups.$elemMatch.semester),
              ),
          ),
      ),
    ),
  );
  t.mock.method(Slot, 'find', (filter) =>
    query(
      filter.offering
        ? selected.filter(
            (s) => filter.offering.$in.includes(s.offering._id) && s.term === filter.term,
          )
        : selected.filter((s) => filter._id.$in.includes(s._id) && s.term === filter.term),
    ),
  );
  t.mock.method(StudentSchedule, 'findOne', async () => null);
  t.mock.method(StudentSchedule, 'create', async (input) => ({ _id: 'schedule', ...input }));
  t.mock.method(SchedulingPreference, 'findOne', () => query(null));
}

test('REQ-61 options include mandatory repeat despite semester mismatch', async (t) => {
  setup(t);
  const result = await getAdvisingScheduleOptions('reem', viewer);
  assert.equal(result.slots.length, 3);
  assert.deepEqual(
    result.slots.map((s) => [s.type, s.groupNumber]),
    [
      ['LECTURE', 1],
      ['TUTORIAL', 3],
      ['LAB', 3],
    ],
  );
});

for (const [name, overrides] of [
  ['nonmandatory repeat', { history: [] }],
  ["another student's history", { history: [{ student: 'other', status: 'UNATTENDED', course }] }],
  [
    'wrong major',
    { available: [{ ...offering, eligibleGroups: [{ major: 'DMET', semester: 3 }] }] },
  ],
  ['unpublished', { available: [{ ...offering, isPublished: false }] }],
  ['wrong term', { available: [{ ...offering, term: 'old-term' }] }],
]) {
  test(`REQ-61 options exclude ${name}`, async (t) => {
    setup(t, overrides);
    assert.deepEqual((await getAdvisingScheduleOptions('reem', viewer)).slots, []);
  });
}

test('REQ-61 save accepts complete seeded CSEN 301 repeat with prerequisites and capacity', async (t) => {
  setup(t);
  const result = await saveAdvisingSchedule('reem', viewer, { slotIds: slots.map((s) => s._id) });
  assert.equal(result.totalCreditHours, 6);
  assert.equal(result.schedule.items.length, 1);
  assert.equal(result.schedule.items[0].course, course._id);
  assert.equal(StudentSchedule.create.mock.callCount(), 1);
});

test('REQ-61 save rejects otherwise-valid selection omitting mandatory CSEN 301', async (t) => {
  const otherCourse = { ...course, _id: 'other-course', code: 'OTHER', prerequisites: [] };
  const otherOffering = {
    ...offering,
    course: otherCourse._id,
    eligibleGroups: [{ major: 'CS', semester: 5 }],
  };
  const selected = slots.map((s) => ({ ...s, course: otherCourse, offering: otherOffering }));
  setup(t, { selected });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: selected.map((s) => s._id) }),
    (error) =>
      error.status === 409 &&
      error.message === 'CSEN 301 must be included in the advising schedule',
  );
  assert.equal(StudentSchedule.create.mock.callCount(), 0);
});

for (const [name, overrides, message] of [
  ['missing prerequisites', { passed: [] }, /requires prerequisite CSEN 102/],
  [
    'full capacity',
    { selected: slots.map((s) => ({ ...s, assignedCount: s.capacity })) },
    /is full/,
  ],
  [
    'credit limit',
    { selected: slots.map((s) => ({ ...s, course: { ...course, creditHours: 31 } })) },
    /exceeding the allowed 30/,
  ],
  ['incomplete components', { selected: slots.slice(0, 1) }, /tutorial meetings/],
]) {
  test(`REQ-61 save still rejects ${name}`, async (t) => {
    setup(t, overrides);
    await assert.rejects(
      saveAdvisingSchedule('reem', viewer, {
        slotIds: (overrides.selected ?? slots).map((s) => s._id),
      }),
      (error) => error.status === 409 && message.test(error.message),
    );
    assert.equal(StudentSchedule.create.mock.callCount(), 0);
  });
}

test('REQ-61 client cannot inject mandatory exception IDs into the strict PUT body', () => {
  assert.equal(
    advisingScheduleBody.safeParse({ slotIds: [], mandatoryCourseIds: ['repeat'] }).success,
    false,
  );
});

test('REQ-61 save derives exception IDs from history even if a caller supplies IDs', async (t) => {
  setup(t, { history: [] });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, {
      slotIds: slots.map((s) => s._id),
      mandatoryCourseIds: [course._id],
    }),
    (error) => error.status === 409 && /not offered/.test(error.message),
  );
  assert.equal(StudentSchedule.create.mock.callCount(), 0);
});
