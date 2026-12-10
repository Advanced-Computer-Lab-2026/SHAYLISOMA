import { AdvisorAllocationFence } from '../models/AdvisorAllocationFence.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
// REQ-62 (and later Person 7 draft requirements): building an advising student's draft schedule.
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
import { AcademicTerm } from '../models/AcademicTerm.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import {
  createAdvisingDraft,
  creditHourSummary,
  getAdvisingSchedule,
} from './advisingSchedule.service.js';

const advisor = { _id: 'a1', role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } };
const later = new Date(Date.now() + 86_400_000);
const term = { _id: 't1', season: 'WINTER', academicYear: '2026/2027', advisingDeadline: later };

// query chains: every method returns the chain, awaiting it (or .lean()) resolves `value`
const chain = (value) => {
  const query = {
    session: () => query,
    select: () => query,
    populate: () => query,
    sort: () => query,
    lean: async () => value,
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return query;
};

function setup(t, { student = {}, existing = false, termOverrides = {} } = {}) {
  const profile = { major: 'CS', currentSemester: 5, workflowStatus: 'NOT_STARTED' };
  const doc = {
    _id: 's1',
    isActive: true,
    ...student,
    studentProfile: { ...profile, ...student.studentProfile },
  };
  t.mock.method(AdvisorAllocationFence, 'updateOne', async () => ({}));
  t.mock.method(AdvisorCaseDelegation, 'exists', () => chain(null));
  t.mock.method(AdvisorAllocationFence.db, 'transaction', async (work) => work({}));
  t.mock.method(User, 'findOne', () => chain(doc));
  const statusUpdate = t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(AcademicTerm, 'findOne', () => chain({ ...term, ...termOverrides }));
  const create = t.mock.method(StudentSchedule, 'create', async ([input]) => ({
    _id: 'draft',
    ...input,
  }));
  t.mock.method(StudentSchedule, 'findOne', () =>
    chain(
      existing
        ? { _id: 'old' }
        : create.mock.callCount()
          ? { _id: 'draft', source: 'ADVISING', items: [], version: 1 }
          : null,
    ),
  );
  t.mock.method(SchedulingPreference, 'findOne', () => chain(null));
  return { create, statusUpdate };
}

test('REQ-62 creates an empty open advising draft and moves Not Started to Draft', async (t) => {
  const { create, statusUpdate } = setup(t);

  const result = await createAdvisingDraft('s1', advisor);

  assert.equal(create.mock.callCount(), 1);
  const [[input]] = create.mock.calls[0].arguments;
  assert.equal(input.source, 'ADVISING');
  assert.deepEqual(input.items, []);
  assert.equal(input.processedAt, null);
  // the workflow service is the writer: only a Not Started student becomes Draft
  const [filter, update] = statusUpdate.mock.calls[0].arguments;
  assert.equal(filter['studentProfile.workflowStatus'], 'NOT_STARTED');
  assert.equal(update.$set['studentProfile.workflowStatus'], 'DRAFT');
  // REQ-62: the page gets the new draft and the (optional, here absent) preferences back
  assert.equal(result.schedule.version, 1);
  assert.equal(result.preference, null);
});

for (const [name, options, message] of [
  ['the student already has a schedule', { existing: true }, /already has a schedule/],
  ['the student is deactivated', { student: { isActive: false } }, /Activate this student/],
  [
    'the advising deadline has passed',
    { termOverrides: { advisingDeadline: new Date(Date.now() - 86_400_000) } },
    /deadline has passed/,
  ],
  [
    'the schedule is already with the student',
    { student: { studentProfile: { workflowStatus: 'READY_FOR_STUDENT_REVIEW' } } },
    /with the student/,
  ],
]) {
  test(`REQ-62 refuses a draft when ${name}`, async (t) => {
    const { create, statusUpdate } = setup(t, options);
    await assert.rejects(createAdvisingDraft('s1', advisor), (error) => {
      assert.equal(error.status, 409);
      assert.match(error.message, message);
      return true;
    });
    assert.equal(create.mock.callCount(), 0);
    assert.equal(statusUpdate.mock.callCount(), 0);
  });
}

test('REQ-62 only Advisors and Coordinators can create a draft', async (t) => {
  const { create } = setup(t);
  for (const role of ['STUDENT', 'ADMIN'])
    await assert.rejects(createAdvisingDraft('s1', { role }), { status: 403 });
  assert.equal(create.mock.callCount(), 0);
});

test('REQ-62 a simultaneous second create is a clear conflict, not a server error', async (t) => {
  setup(t);
  t.mock.method(StudentSchedule, 'create', async () => {
    throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 });
  });
  await assert.rejects(createAdvisingDraft('s1', advisor), (error) => {
    assert.equal(error.status, 409);
    assert.match(error.message, /just created/);
    return true;
  });
});

const withProfile = (studentProfile) => ({ studentProfile });
const hours = (...values) => values.map((creditHours) => ({ creditHours }));

test('REQ-73 selected, allowed, extra and remaining credit hours', () => {
  assert.deepEqual(
    creditHourSummary(
      withProfile({ currentSemester: 5, academicStanding: 'GOOD_STANDING' }),
      hours(6, 4, 2),
    ),
    { selected: 12, allowed: 30, extra: 0, remaining: 18, isOnProbation: false },
  );
  // active extra hours raise the limit; going over shows as a negative remainder
  assert.deepEqual(
    creditHourSummary(
      withProfile({ currentSemester: 3, academicStanding: 'GOOD_STANDING' }),
      hours(30, 6),
      3,
    ),
    { selected: 36, allowed: 34, extra: 3, remaining: 1, isOnProbation: false },
  );
  assert.equal(
    creditHourSummary(
      withProfile({ currentSemester: 3, academicStanding: 'GOOD_STANDING' }),
      hours(36),
    ).remaining,
    -2,
  );
});

test('REQ-59/73 probation is 25% fewer hours, rounded up', () => {
  const probation = (currentSemester) =>
    creditHourSummary(withProfile({ currentSemester, academicStanding: 'PROBATION' }), []).allowed;
  assert.deepEqual([3, 5, 7, 8, 10].map(probation), [26, 23, 21, 18, 18]);
});

test('REQ-73 there is no allowance (or remainder) before semester 3', () => {
  const summary = creditHourSummary(
    withProfile({ currentSemester: 2, academicStanding: 'GOOD_STANDING' }),
    hours(4),
  );
  assert.equal(summary.allowed, null);
  assert.equal(summary.remaining, null);
  assert.equal(summary.selected, 4);
});

test('REQ-73 the saved draft returns its credit hours, mandatory courses without groups included', async (t) => {
  setup(t);
  t.mock.method(StudentSchedule, 'findOne', () =>
    chain({
      _id: 'draft',
      source: 'ADVISING',
      version: 3,
      items: [
        { course: { _id: 'c1', creditHours: 6 }, slots: ['l1'] },
        // REQ-63: ticked, no group picked yet
        { course: { _id: 'c2', creditHours: 2 }, slots: [] },
      ],
    }),
  );
  const data = await getAdvisingSchedule('s1', advisor);
  assert.deepEqual(data.creditHours, {
    selected: 8,
    allowed: 30,
    extra: 0,
    remaining: 22,
    isOnProbation: false,
  });
});
