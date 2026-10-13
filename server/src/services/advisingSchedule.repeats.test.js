// REQ-61 retakes in advising drafts (Lena's cases from main, run against the current service).
import assert from 'node:assert/strict';
import test from 'node:test';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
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
const viewer = { role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } };
const student = {
  _id: 'reem',
  studentProfile: {
    major: 'CS',
    currentSemester: 5,
    academicStanding: 'GOOD_STANDING',
    workflowStatus: 'NOT_STARTED',
  },
};
const course = { ...COURSES.find((c) => c.code === 'CSEN 301'), _id: 'repeat' };
const planned = planWinterOfferings().offerings.find((o) => o.courseCode === course.code);
const offering = {
  ...planned,
  _id: 'offering',
  course: course._id,
  term: term._id,
  isPublished: true,
  eligibleGroups: [{ major: 'CS', semester: 3 }],
};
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

// A mongoose-like query: chainable, awaitable; `populated` is returned once .populate() ran
function query(raw, populated = raw) {
  let didPopulate = false;
  const chain = {
    populate() {
      didPopulate = true;
      return chain;
    },
    select: () => chain,
    lean: () => chain,
    sort: () => chain,
    session: () => chain,
    then: (resolve, reject) => Promise.resolve(didPopulate ? populated : raw).then(resolve, reject),
  };
  return chain;
}

const groupMatches = (offeringDoc, match) =>
  offeringDoc.eligibleGroups.some(
    (g) => g.major === match.major && (match.semester === undefined || g.semester === match.semester),
  );

function setup(
  t,
  {
    history = [
      { student: 'reem', status: 'UNATTENDED', course, academicYear: '2024/2025', period: 'WINTER' },
      { student: 'reem', status: 'FAILED', course, academicYear: '2025/2026', period: 'SPRING' },
    ],
    available = [offering],
    selected = slots,
    passed = ['CSEN 102', 'CSEN 202'],
  } = {},
) {
  t.mock.method(User, 'findOne', () => query(student));
  t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(AcademicTerm, 'findOne', () => query(term));
  t.mock.method(CourseResult, 'find', (filter) => {
    if (filter.status === 'PASSED') return query(passed.map((code) => ({ course: { code } })));
    const mine = history.filter((r) => r.student === filter.student);
    // unpopulated reads get the course id, populated reads the course document
    return query(
      mine.map((r) => ({ ...r, course: r.course._id })),
      mine,
    );
  });
  t.mock.method(CourseOffering, 'find', (filter) =>
    query(
      available.filter(
        (o) =>
          o.term === filter.term &&
          o.isPublished === filter.isPublished &&
          (filter.course ? filter.course.$in.map(String).includes(String(o.course)) : true) &&
          (!filter.$or ||
            filter.$or.some(
              (branch) =>
                (!branch.course || branch.course.$in.map(String).includes(String(o.course))) &&
                (!branch.eligibleGroups || groupMatches(o, branch.eligibleGroups.$elemMatch)),
            )),
      ),
    ),
  );
  t.mock.method(Slot, 'find', (filter) =>
    query(
      filter.offering
        ? selected.filter((s) => filter.offering.$in.includes(s.offering._id) && s.term === filter.term)
        : selected.filter((s) => filter._id.$in.includes(s._id) && s.term === filter.term),
    ),
  );
  t.mock.method(Slot, 'findOneAndUpdate', async () => ({}));
  // REQ-62/74: saving continues the open draft created beforehand
  const draft = { _id: 'schedule', source: 'ADVISING', version: 1, items: [], processedAt: null };
  t.mock.method(StudentSchedule, 'findOne', async () => draft);
  t.mock.method(StudentSchedule.db, 'transaction', async (callback) => callback({}));
  t.mock.method(StudentSchedule, 'findOneAndUpdate', async (_filter, update) => ({
    ...draft,
    ...update.$set,
    version: draft.version + 1,
  }));
  t.mock.method(SchedulingPreference, 'findOne', () => query(null));
}

test('REQ-61 options include mandatory repeat despite semester mismatch', async (t) => {
  setup(t);
  const result = await getAdvisingScheduleOptions('reem', viewer);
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
  [
    "another student's history",
    { history: [{ student: 'other', status: 'UNATTENDED', course, academicYear: '2024/2025', period: 'WINTER' }] },
  ],
  ['wrong major', { available: [{ ...offering, eligibleGroups: [{ major: 'DMET', semester: 3 }] }] }],
  ['unpublished', { available: [{ ...offering, isPublished: false }] }],
  ['wrong term', { available: [{ ...offering, term: 'old-term' }] }],
]) {
  test(`REQ-61 options exclude ${name}`, async (t) => {
    setup(t, overrides);
    assert.deepEqual((await getAdvisingScheduleOptions('reem', viewer)).slots, []);
  });
}

test('REQ-61 save accepts a complete CSEN 301 repeat with prerequisites and capacity', async (t) => {
  setup(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: slots.map((s) => s._id),
    version: 1,
  });
  assert.equal(result.totalCreditHours, course.creditHours);
  assert.equal(result.schedule.items.length, 1);
  assert.equal(result.schedule.items[0].course, course._id);
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 1);
});

test('REQ-74 save keeps a draft that does not include mandatory CSEN 301 yet', async (t) => {
  const otherCourse = { ...course, _id: 'other-course', code: 'OTHER', prerequisites: [] };
  const otherOffering = {
    ...offering,
    _id: 'other-offering',
    course: otherCourse._id,
    eligibleGroups: [{ major: 'CS', semester: 5 }],
  };
  const selected = slots.map((s) => ({ ...s, course: otherCourse, offering: otherOffering }));
  setup(t, { selected, available: [offering, otherOffering] });
  // missing mandatory courses are a validation issue for review (REQ-79/80), not a save blocker
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: selected.map((s) => s._id),
    version: 1,
  });
  assert.equal(result.schedule.items[0].course, otherCourse._id);
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 1);
});

test('REQ-74 save keeps an unfinished course with only some of its groups', async (t) => {
  setup(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [slots[0]._id],
    version: 1,
  });
  assert.deepEqual(result.schedule.items[0].slots, [slots[0]._id]);
});

test('REQ-74 save keeps an empty draft', async (t) => {
  setup(t);
  const result = await saveAdvisingSchedule('reem', viewer, { slotIds: [], version: 1 });
  assert.deepEqual(result.schedule.items, []);
  assert.equal(result.totalCreditHours, 0);
});

test('REQ-62/74 save needs a draft created first', async (t) => {
  setup(t);
  t.mock.method(StudentSchedule, 'findOne', async () => null);
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [], version: 1 }),
    (error) => error.status === 409 && /Create the draft schedule first/.test(error.message),
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});

test('REQ-74 save refuses an outdated version so one editor cannot overwrite another', async (t) => {
  setup(t);
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [], version: 7 }),
    (error) => error.status === 409 && /updated by someone else/.test(error.message),
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});

for (const [name, overrides, message] of [
  ['missing prerequisites', { passed: [] }, /requires prerequisite CSEN 102/],
  ['full capacity', { selected: slots.map((s) => ({ ...s, assignedCount: s.capacity })) }, /is full/],
  [
    'credit limit',
    { selected: slots.map((s) => ({ ...s, course: { ...course, creditHours: 31 } })) },
    /exceeding the allowed 30/,
  ],
  [
    'two groups of the same component',
    { selected: [...slots, { ...slots[1], _id: 'second-tutorial', groupNumber: 4 }] },
    /Choose one tutorial group/,
  ],
]) {
  test(`REQ-61 save still rejects ${name}`, async (t) => {
    setup(t, overrides);
    await assert.rejects(
      saveAdvisingSchedule('reem', viewer, {
        slotIds: (overrides.selected ?? slots).map((s) => s._id),
        version: 1,
      }),
      (error) => error.status === 409 && message.test(error.message),
    );
    assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
  });
}

test('REQ-61 client cannot inject mandatory exception IDs into the strict PUT body', () => {
  assert.equal(
    advisingScheduleBody.safeParse({ slotIds: [], mandatoryCourseIds: ['repeat'] }).success,
    false,
  );
});

test('REQ-61 save derives retake eligibility from history even if a caller supplies IDs', async (t) => {
  setup(t, { history: [] });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, {
      slotIds: slots.map((s) => s._id),
      mandatoryCourseIds: [course._id],
      version: 1,
    }),
    (error) => error.status === 409 && /not offered/.test(error.message),
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});
