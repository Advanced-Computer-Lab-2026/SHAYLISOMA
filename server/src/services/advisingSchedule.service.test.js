import assert from 'node:assert/strict';
import test from 'node:test';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { editLock, getAdvisingScheduleOptions } from './advisingSchedule.service.js';

const advisor = { _id: 'a1', role: 'ADVISOR', advisorProfile: { isInAdvisingSystem: true } };
const student = {
  _id: 's1',
  studentProfile: { major: 'DMET', currentSemester: 7, studentType: 'ADVISING' },
};
const failed = { _id: 'c1', code: 'CSEN 601', name: 'Architecture', creditHours: 6 };
const unattended = { _id: 'c2', code: 'DMET 501', name: 'Media Basics', creditHours: 4 };
const passedLater = { _id: 'c3', code: 'MATH 401', name: 'Math', creditHours: 4 };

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

test('REQ-58/61 the draft options list the mandatory-course candidates and if they are offered', async (t) => {
  t.mock.method(User, 'findOne', () => chain(student));
  t.mock.method(AcademicTerm, 'findOne', () => chain({ _id: 't1', season: 'WINTER' }));
  t.mock.method(CourseResult, 'find', () =>
    chain([
      { course: failed, status: 'FAILED', academicYear: '2024/2025', period: 'WINTER', grade: 'F' },
      { course: unattended, status: 'UNATTENDED', academicYear: '2025/2026', period: 'SPRING' },
      { course: passedLater, status: 'FAILED', academicYear: '2023/2024', period: 'WINTER' },
      { course: passedLater, status: 'PASSED', academicYear: '2024/2025', period: 'SPRING' },
    ]),
  );
  t.mock.method(MandatoryRemovalRequest, 'find', () => chain([]));
  const offeringFind = t.mock.method(CourseOffering, 'find', () => chain([{ _id: 'o1' }]));
  t.mock.method(Slot, 'find', () =>
    chain([{ _id: 'sl1', course: failed, type: 'LECTURE', groupNumber: 1, capacity: 5 }]),
  );

  const result = await getAdvisingScheduleOptions('s1', advisor);

  // retakes are offered from any semester, but only within the student's major
  assert.deepEqual(offeringFind.mock.calls[0].arguments[0].$or[1], {
    course: { $in: ['c1', 'c2'] },
    eligibleGroups: { $elemMatch: { major: 'DMET' } },
  });
  assert.deepEqual(
    result.mandatoryCourses.map((entry) => [entry.course.code, entry.status, entry.offered]),
    [
      ['CSEN 601', 'FAILED', true],
      ['DMET 501', 'UNATTENDED', false],
    ],
  );
  assert.equal(result.slots.length, 1);
});

test('REQ-69 approved exceptions are omitted from draft mandatory options', async (t) => {
  t.mock.method(User, 'findOne', () => chain(student));
  t.mock.method(AcademicTerm, 'findOne', () => chain({ _id: 't1', season: 'WINTER' }));
  t.mock.method(CourseResult, 'find', () =>
    chain([{ course: failed, status: 'FAILED', academicYear: '2024/2025', period: 'WINTER' }]),
  );
  t.mock.method(MandatoryRemovalRequest, 'find', () => ({
    select: () => ({ lean: async () => [{ course: failed._id }] }),
  }));
  t.mock.method(CourseOffering, 'find', () => chain([]));
  t.mock.method(Slot, 'find', () => chain([]));

  const result = await getAdvisingScheduleOptions('s1', advisor);
  assert.deepEqual(result.mandatoryCourses, []);
});

test('REQ-58 only Advisors and Coordinators can load the draft options', async () => {
  await assert.rejects(getAdvisingScheduleOptions('s1', { role: 'STUDENT' }), { status: 403 });
});

test('REQ-6/16/58 a draft is editable only before review, before the deadline and unprocessed', () => {
  const later = { advisingDeadline: new Date(Date.now() + 86400000) };
  const past = { advisingDeadline: new Date(Date.now() - 86400000) };
  const withStatus = (workflowStatus) => ({ studentProfile: { workflowStatus } });
  for (const status of ['NOT_STARTED', 'DRAFT', 'REOPENED', 'CHANGE_REQUEST_PENDING'])
    assert.equal(editLock(withStatus(status), later, null), null);
  assert.match(editLock(withStatus('READY_FOR_STUDENT_REVIEW'), later, null), /with the student/);
  assert.match(editLock(withStatus('PENDING_APPROVAL'), later, null), /coordinator approval/);
  assert.match(editLock(withStatus('DRAFT'), past, null), /deadline has passed/);
  assert.match(editLock(withStatus('DRAFT'), later, { processedAt: new Date() }), /processed/);
});
