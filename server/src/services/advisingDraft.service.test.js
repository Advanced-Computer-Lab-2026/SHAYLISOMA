// REQ-62 (and later Person 7 draft requirements): building an advising student's draft schedule.
import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { createAdvisingDraft } from './advisingSchedule.service.js';

const advisor = { _id: 'a1', role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } };
const later = new Date(Date.now() + 86_400_000);
const term = { _id: 't1', season: 'WINTER', academicYear: '2026/2027', advisingDeadline: later };

// query chains: every method returns the chain, awaiting it (or .lean()) resolves `value`
const chain = (value) => {
  const query = {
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
  t.mock.method(User, 'findOne', () => chain(doc));
  const statusUpdate = t.mock.method(User, 'updateOne', async () => ({}));
  t.mock.method(AcademicTerm, 'findOne', () => chain({ ...term, ...termOverrides }));
  t.mock.method(StudentSchedule, 'exists', async () => (existing ? { _id: 'old' } : null));
  const create = t.mock.method(StudentSchedule, 'create', async (input) => ({
    _id: 'draft',
    ...input,
  }));
  t.mock.method(StudentSchedule, 'findOne', () =>
    chain(
      create.mock.callCount() ? { _id: 'draft', source: 'ADVISING', items: [], version: 1 } : null,
    ),
  );
  t.mock.method(SchedulingPreference, 'findOne', () => chain(null));
  return { create, statusUpdate };
}

test('REQ-62 creates an empty open advising draft and moves Not Started to Draft', async (t) => {
  const { create, statusUpdate } = setup(t);

  const result = await createAdvisingDraft('s1', advisor);

  assert.equal(create.mock.callCount(), 1);
  const [input] = create.mock.calls[0].arguments;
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
