import { AdvisorAllocationFence } from '../models/AdvisorAllocationFence.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
// REQ-61 retakes in advising drafts (Lena's cases from main, run against the current service).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Payment } from '../models/Payment.js';
import { DeferredCharge } from '../models/DeferredCharge.js';

// REQ-91: these pre-payment fixtures have no activated payments; never query MongoDB.
test.beforeEach((t) => {
  for (const Model of [Payment, DeferredCharge])
    t.mock.method(Model, 'find', () => {
      const query = { select: () => query, session: () => query, lean: async () => [] };
      return query;
    });
});
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseResult } from '../models/CourseResult.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { Course } from '../models/Course.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { COURSES } from '../seed/data/courses.js';
import { planWinterOfferings } from '../seed/data/offerings.js';
import { advisingScheduleBody } from '../validators/advisingSchedule.validators.js';
import {
  getAdvisingScheduleOptions,
  saveAdvisingSchedule,
  validateBachelorCompanions,
} from './advisingSchedule.service.js';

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
  // Group 1's lecture (the planner gives every group its own) plus one tutorial's classes
  .filter((s) => (s.type === 'LECTURE' ? s.groupNumber === 1 : s.groupNumber === 3))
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
    (g) =>
      g.major === match.major && (match.semester === undefined || g.semester === match.semester),
  );

function setup(
  t,
  {
    history = [
      {
        student: 'reem',
        status: 'UNATTENDED',
        course,
        academicYear: '2024/2025',
        period: 'WINTER',
      },
      { student: 'reem', status: 'FAILED', course, academicYear: '2025/2026', period: 'SPRING' },
    ],
    available = [offering],
    selected = slots,
    passed = ['CSEN 102', 'CSEN 202'],
    draftItems = [],
  } = {},
) {
  t.mock.method(AdvisorAllocationFence, 'updateOne', async () => ({}));
  t.mock.method(AdvisorCaseDelegation, 'exists', () => query(null));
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
  t.mock.method(MandatoryRemovalRequest, 'find', () => query([]));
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
        ? selected.filter(
            (s) => filter.offering.$in.includes(s.offering._id) && s.term === filter.term,
          )
        : selected.filter((s) => filter._id.$in.includes(s._id) && s.term === filter.term),
    ),
  );
  t.mock.method(Slot, 'findOneAndUpdate', async () => ({}));
  // REQ-62/74: saving continues the open draft created beforehand
  const draft = {
    _id: 'schedule',
    source: 'ADVISING',
    version: 1,
    items: draftItems,
    processedAt: null,
  };
  t.mock.method(StudentSchedule, 'findOne', () => query(draft));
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
    {
      history: [
        {
          student: 'other',
          status: 'UNATTENDED',
          course,
          academicYear: '2024/2025',
          period: 'WINTER',
        },
      ],
    },
  ],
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

// A semester course that is not mandatory for Reem, with the same groups as CSEN 301
const otherCourse = { ...course, _id: 'other-course', code: 'OTHER', prerequisites: [] };
const otherOffering = {
  ...offering,
  _id: 'other-offering',
  course: otherCourse._id,
  eligibleGroups: [{ major: 'CS', semester: 5 }],
};
const otherSlots = slots.map((s) => ({
  ...s,
  _id: `other-${s._id}`,
  course: otherCourse,
  offering: otherOffering,
}));

test('REQ-63 other courses wait until the offered mandatory courses are selected', async (t) => {
  setup(t, { selected: otherSlots, available: [offering, otherOffering] });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [otherSlots[0]._id], version: 1 }),
    (error) =>
      error.status === 409 &&
      error.message ===
        'Select the mandatory courses first (CSEN 301). Other courses can be added after them',
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});

test('REQ-63 a ticked mandatory course is kept before its groups are picked', async (t) => {
  setup(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [],
    courseIds: [course._id],
    version: 1,
  });
  assert.deepEqual(result.schedule.items, [{ course: course._id, slots: [] }]);
  // it already uses its credit hours
  assert.equal(result.totalCreditHours, course.creditHours);
});

test('REQ-63 once the mandatory courses are in, other courses can be added', async (t) => {
  setup(t, { selected: [...slots, ...otherSlots], available: [offering, otherOffering] });
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [otherSlots[0]._id],
    courseIds: [course._id],
    version: 1,
  });
  assert.deepEqual(
    result.schedule.items.map((item) => [item.course, item.slots.length]),
    [
      [otherCourse._id, 1],
      [course._id, 0],
    ],
  );
  assert.equal(result.totalCreditHours, course.creditHours + otherCourse.creditHours);
});

test('REQ-63 only real mandatory courses can be added without their groups', async (t) => {
  setup(t, { available: [offering, otherOffering] });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, {
      slotIds: [],
      courseIds: [course._id, otherCourse._id],
      version: 1,
    }),
    (error) => error.status === 409 && /Only failed or unattended courses/.test(error.message),
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});

test('REQ-63 a mandatory course without a published offering cannot be included', async (t) => {
  setup(t, { available: [{ ...offering, isPublished: false }] });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [], courseIds: [course._id], version: 1 }),
    (error) => error.status === 409 && /CSEN 301 has no published offering/.test(error.message),
  );
});

test('REQ-63 mandatory courses using the whole allowance leave no room for others', async (t) => {
  // Reem (semester 5, good standing) is allowed 30 hours; the mandatory course takes all 30
  const fullCourse = { ...course, creditHours: 30 };
  setup(t, {
    history: [
      {
        student: 'reem',
        status: 'FAILED',
        course: fullCourse,
        academicYear: '2025/2026',
        period: 'SPRING',
      },
    ],
    selected: otherSlots,
    available: [offering, otherOffering],
  });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, {
      slotIds: [otherSlots[0]._id],
      courseIds: [course._id],
      version: 1,
    }),
    (error) =>
      error.status === 409 &&
      error.message ===
        'Mandatory courses use all 30 allowed credit hours. Other courses need approved extra hours',
  );
});

test('REQ-63 mandatory courses alone over the allowance are refused with what to do', async (t) => {
  const heavyCourse = { ...course, creditHours: 31 };
  setup(t, {
    history: [
      {
        student: 'reem',
        status: 'FAILED',
        course: heavyCourse,
        academicYear: '2025/2026',
        period: 'SPRING',
      },
    ],
  });
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [], courseIds: [course._id], version: 1 }),
    (error) =>
      error.status === 409 &&
      /total 31 credit hours, more than the allowed 30\. Request a mandatory-course removal or approved extra hours/.test(
        error.message,
      ),
  );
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
  t.mock.method(StudentSchedule, 'findOne', () => query(null));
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
  [
    'full capacity',
    { selected: slots.map((s) => ({ ...s, assignedCount: s.capacity })) },
    /is full/,
  ],
  [
    'credit limit',
    { selected: slots.map((s) => ({ ...s, course: { ...course, creditHours: 31 } })) },
    /more than the allowed 30/,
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

// --- REQ-60: the bachelor project in the draft ---
const english = ['SM 101', 'AS 102', 'CPS 402', 'RPW 401'].map((code) => ({
  _id: `en-${code}`,
  code,
  name: code,
  type: 'CORE',
  recommendedSemester: 1,
}));
const passedEnglish = english.map((c) => ({
  student: 'reem',
  status: 'PASSED',
  course: c,
  academicYear: '2023/2024',
  period: 'WINTER',
}));
const failedOnce = (c) => ({
  student: 'reem',
  status: 'FAILED',
  course: c,
  academicYear: '2025/2026',
  period: 'SPRING',
});
// Eligible: the English courses are complete and the only semester 1–6 course is the failed CSEN 301
function eligibleSetup(t, overrides = {}) {
  setup(t, { history: [...passedEnglish, failedOnce(course)], ...overrides });
  t.mock.method(Course, 'find', () => query([...english, course]));
}

test('REQ-60 adds the bachelor project for an eligible student with the chosen season', async (t) => {
  eligibleSetup(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [],
    courseIds: [course._id],
    bachelorProject: { season: 'SPRING' },
    version: 1,
  });
  assert.equal(result.schedule.bachelorProject.season, 'SPRING');
  assert.ok(result.schedule.bachelorProject.addedAt instanceof Date);
});

test('REQ-60 refuses the bachelor project for a student who is not eligible', async (t) => {
  // RPW 401 was never passed: English must be complete
  setup(t, { history: [...passedEnglish.slice(0, 3), failedOnce(course)] });
  t.mock.method(Course, 'find', () => query([...english, course]));
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, {
      slotIds: [],
      courseIds: [course._id],
      bachelorProject: { season: 'WINTER' },
      version: 1,
    }),
    (error) =>
      error.status === 409 &&
      /not eligible for the bachelor project\. English courses not complete: RPW 401/.test(
        error.message,
      ),
  );
  assert.equal(StudentSchedule.findOneAndUpdate.mock.callCount(), 0);
});

// Three failed courses of one type, all offered: ticking them all goes past a limit
function threeOf(type) {
  const courses = [1, 2, 3].map((n) => ({
    ...course,
    _id: `${type}-${n}`,
    code: `${type === 'HUMA' ? 'DE' : 'CSEN'} ${300 + n}`,
    type,
    prerequisites: [],
  }));
  return {
    courses,
    history: [...passedEnglish, ...courses.map(failedOnce)],
    available: courses.map((c) => ({ ...offering, _id: `offering-${c._id}`, course: c._id })),
  };
}

for (const [type, message] of [
  [
    'CORE',
    /at most 2 core or elective courses combined are allowed \(CSEN 301, CSEN 302, CSEN 303\)/,
  ],
  ['HUMA', /at most 2 humanities courses are allowed \(DE 301, DE 302, DE 303\)/],
]) {
  test(`REQ-60 with the project, a third ${type === 'HUMA' ? 'humanities' : 'core'} course is refused`, async (t) => {
    const { courses, history, available } = threeOf(type);
    // eligible only through English here; the three failed courses are not in the curriculum
    setup(t, { history, available });
    t.mock.method(Course, 'find', () => query(english));
    await assert.rejects(
      saveAdvisingSchedule('reem', viewer, {
        slotIds: [],
        courseIds: courses.map((c) => c._id),
        bachelorProject: { season: 'WINTER' },
        version: 1,
      }),
      (error) => error.status === 409 && message.test(error.message),
    );
  });
}

test('REQ-60 core courses and electives share two spots', () => {
  const core = { code: 'CSEN 301', type: 'CORE' };
  const elective = { code: 'CSEN 901', type: 'ELECTIVE' };
  const otherCore = { code: 'CSEN 302', type: 'CORE' };
  const humanities = [{ type: 'HUMA' }, { type: 'HUMA' }];

  assert.doesNotThrow(() => validateBachelorCompanions([core, elective, ...humanities]));
  for (const courses of [
    [core, otherCore, elective],
    [core, elective, otherCore],
  ]) {
    assert.throws(() => validateBachelorCompanions(courses), {
      status: 409,
      message: /at most 2 core or elective courses combined/,
    });
  }
});

test('REQ-60 two core and two humanities courses fit with the project', async (t) => {
  const core = threeOf('CORE');
  const humanities = threeOf('HUMA');
  setup(t, {
    history: [
      ...passedEnglish,
      ...core.courses.slice(0, 2).map(failedOnce),
      ...humanities.courses.slice(0, 2).map(failedOnce),
    ],
    available: [...core.available, ...humanities.available],
  });
  t.mock.method(Course, 'find', () => query(english));
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [],
    courseIds: [...core.courses.slice(0, 2), ...humanities.courses.slice(0, 2)].map((c) => c._id),
    bachelorProject: { season: 'WINTER' },
    version: 1,
  });
  assert.equal(result.schedule.items.length, 4);
  assert.equal(result.schedule.bachelorProject.season, 'WINTER');
});

const savedProject = { season: 'WINTER', addedBy: 'mona', addedAt: new Date('2026-10-10') };
const withSavedProject = (t) =>
  t.mock.method(StudentSchedule, 'findOne', () =>
    query({
      _id: 'schedule',
      source: 'ADVISING',
      version: 1,
      items: [],
      processedAt: null,
      bachelorProject: savedProject,
    }),
  );

test('REQ-60 a saved project is kept when the save does not mention it, without re-checking', async (t) => {
  setup(t); // Reem is not eligible here, but the saved choice is only re-checked when changed
  withSavedProject(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [],
    courseIds: [course._id],
    version: 1,
  });
  assert.deepEqual(result.schedule.bachelorProject, savedProject);
});

test('REQ-60 null removes the project', async (t) => {
  setup(t);
  withSavedProject(t);
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: [],
    courseIds: [course._id],
    bachelorProject: null,
    version: 1,
  });
  assert.equal(result.schedule.bachelorProject, null);
});

test('REQ-60 the project is taken in Winter or Spring only', () => {
  const parse = (bachelorProject) =>
    advisingScheduleBody.safeParse({ slotIds: [], version: 1, bachelorProject }).success;
  assert.equal(parse({ season: 'WINTER' }), true);
  assert.equal(parse({ season: 'SPRING' }), true);
  assert.equal(parse(null), true);
  assert.equal(parse({ season: 'SUMMER' }), false);
  assert.equal(parse({ season: 'WINTER', addedBy: 'someone' }), false);
});

// --- REQ-63 / REQ-74: a draft save never silently drops a course already in the draft ---

test('REQ-63 a save cannot drop a mandatory course already in the draft', async (t) => {
  // CSEN 301 was failed, so it's mandatory, and the draft already holds it
  setup(t, { draftItems: [{ course: course._id, slots: [] }] });
  t.mock.method(Course, 'findById', () => query({ code: course.code }));
  await assert.rejects(
    saveAdvisingSchedule('reem', viewer, { slotIds: [], courseIds: [], version: 1 }),
    (error) =>
      error.status === 409 &&
      /CSEN 301 is a mandatory course\. It can only be removed through an approved/.test(
        error.message,
      ),
  );
});

test('REQ-74 Save draft keeps an other course that has no group yet', async (t) => {
  const elective = {
    _id: 'elective',
    code: 'CSEN 909',
    name: 'Elective',
    type: 'ELECTIVE',
    creditHours: 3,
    prerequisites: [],
  };
  setup(t, {
    draftItems: [
      { course: course._id, slots: [] },
      { course: elective._id, slots: [] },
    ],
  });
  t.mock.method(Course, 'find', () => query([elective]));
  const result = await saveAdvisingSchedule('reem', viewer, {
    slotIds: slots.map((s) => s._id),
    courseIds: [course._id],
    version: 1,
  });
  const savedCourses = result.schedule.items.map((item) => String(item.course?._id ?? item.course));
  assert.ok(savedCourses.includes('elective'), 'the elective must still be in the draft');
  assert.ok(savedCourses.includes(String(course._id)));
});
