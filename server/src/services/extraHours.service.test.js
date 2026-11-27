import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateExtraHours } from './extraHours.service.js';
import { createExtraHoursBody, extraHoursListQuery } from '../validators/extraHours.validators.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';

const id = (n) => n.toString(16).padStart(24, '0');
const fresh = { _id: id(1), code: 'CSEN 901', name: 'New course', creditHours: 3, type: 'CORE' };
const repeated = {
  _id: id(2),
  code: 'HUMA 901',
  name: 'Repeated course',
  creditHours: 2,
  type: 'HUMA',
};
function context(semester = 8, base = 22) {
  return {
    student: {
      studentProfile: { currentSemester: semester, academicStanding: 'GOOD_STANDING', gpa: 2 },
    },
    schedule: {
      items: [{ course: { _id: id(3), code: 'CSEN 801', creditHours: base, type: 'CORE' } }],
    },
    courses: [fresh, repeated],
    results: [{ course: id(2), status: 'FAILED' }],
  };
}
const input = (graduating = false, hours = [1, 2]) => ({
  studentId: '64-12345',
  isGraduatingWithinOneYear: graduating,
  courses: [fresh, repeated].map((course, i) => ({ course: course._id, requestedHours: hours[i] })),
});

test('REQ-83 itemizes repeated/new rates from history and does not mutate the saved draft', () => {
  const data = context();
  const before = structuredClone(data);
  const result = calculateExtraHours(data, input());
  assert.equal(result.requestedHours, 3);
  assert.equal(result.totalCost, 2800);
  assert.deepEqual(
    result.courses.map((line) => [line.isRepeated, line.pricePerHour, line.subtotal]),
    [
      [false, 800, 800],
      [true, 1000, 2000],
    ],
  );
  assert.equal(result.eligibility.standardAllowance, 24);
  assert.equal(result.eligibility.proposedHours, 27);
  assert.equal(result.eligibility.maximumTotalHours, 27);
  assert.deepEqual(data, before);
});

test('REQ-83 declaration selects the three-hour restriction; graduating students can exceed it', () => {
  assert.throws(() => calculateExtraHours(context(), input(false, [3, 2])), /at most 3 extra/);
  const result = calculateExtraHours(context(), input(true, [3, 2]));
  assert.equal(result.requestedHours, 5);
  assert.equal(result.eligibility.maximumTotalHours, 34);
});

test('REQ-83 34-hour ceiling is enforced for both declarations and every allowance band', () => {
  for (const graduating of [true, false]) {
    assert.throws(() => calculateExtraHours(context(3), input(graduating)), /at most 0 extra/);
    assert.throws(
      () => calculateExtraHours(context(5), input(graduating, [3, 2])),
      /at most (3|4) extra/,
    );
    assert.throws(
      () => calculateExtraHours(context(8, 30), input(graduating)),
      /proposed courses exceed/,
    );
  }
  assert.equal(calculateExtraHours(context(7), input()).eligibility.standardAllowance, 28);
});

test('REQ-83 probation cannot be bypassed through declaration or inconsistent stored standing', () => {
  for (const graduating of [true, false]) {
    for (const profile of [
      { academicStanding: 'PROBATION', gpa: 2 },
      { academicStanding: 'GOOD_STANDING', gpa: 3.7 },
    ]) {
      const data = context();
      Object.assign(data.student.studentProfile, profile);
      assert.throws(
        () => calculateExtraHours(data, input(graduating)),
        /Probation students cannot/,
      );
    }
  }
});

test('REQ-83 rejects absent allowance, unavailable courses, passed/current courses and excess per-course hours', () => {
  assert.throws(
    () => calculateExtraHours(context(2), input()),
    /no advising credit-hour allowance/,
  );
  const data = context();
  data.courses = [];
  assert.throws(() => calculateExtraHours(data, input()), /eligible, published course/);
  for (const status of ['PASSED', 'IN_PROGRESS']) {
    const data = context();
    data.results.push({ course: id(1), status });
    assert.throws(() => calculateExtraHours(data, input()), /already passed or in progress/);
  }
  assert.throws(() => calculateExtraHours(context(), input(true, [4, 1])), /exceed CSEN 901/);
});

test('REQ-83 UNATTENDED is repeated; an already selected course is counted once', () => {
  const data = context();
  data.results[0].status = 'UNATTENDED';
  data.schedule.items.push({ course: fresh });
  const result = calculateExtraHours(data, input());
  assert.equal(result.eligibility.proposedHours, 27);
  assert.equal(result.courses[1].pricePerHour, 1000);
});

test('REQ-83 preserves the existing bachelor companion restrictions', () => {
  const data = context();
  data.schedule.bachelorProject = { season: 'WINTER' };
  data.schedule.items.push({
    course: { _id: id(4), code: 'CSEN 802', creditHours: 0, type: 'CORE' },
  });
  assert.throws(() => calculateExtraHours(data, input()), /two|2/);
});

test('REQ-83 validates body strictly and rejects forged prices, roles, eligibility and future actions', () => {
  const valid = { studentId: input().studentId, courses: input().courses };
  assert.equal(createExtraHoursBody.safeParse(valid).success, true);
  for (const patch of [
    { isGraduatingWithinOneYear: 'true' },
    { isGraduatingWithinOneYear: true },
    { totalCost: 0 },
    { advisor: id(99) },
    { decision: 'APPROVED' },
    { eligibility: { isOnProbation: false } },
    { studentId: 'invalid' },
    { courses: [] },
    { courses: [input().courses[0], input().courses[0]] },
    { courses: [{ course: id(1), requestedHours: -1 }] },
    { courses: [{ course: id(1), requestedHours: 0 }] },
    { courses: [{ course: id(1), requestedHours: '3' }] },
    { courses: [{ course: id(1), requestedHours: 1, pricePerHour: 1 }] },
  ])
    assert.equal(
      createExtraHoursBody.safeParse({ ...valid, ...patch }).success,
      false,
      JSON.stringify(patch),
    );
});

test('REQ-84/85 query supports pagination and ID search, without REQ-86 filters', () => {
  assert.deepEqual(extraHoursListQuery.parse({ search: ' 64-12345 ', page: '2' }), {
    search: '64-12345',
    page: 2,
  });
  for (const query of [
    { page: '0' },
    { limit: '101' },
    { search: ['64', '65'] },
    { decision: 'PENDING' },
    { advisor: id(1) },
    { settlementStatus: 'PAID' },
  ])
    assert.equal(extraHoursListQuery.safeParse(query).success, false);
});

test('REQ-83/84 model preserves request, declaration and cost snapshots with pending defaults', async () => {
  const calculation = calculateExtraHours(context(), input());
  const request = new ExtraHoursRequest({
    student: id(10),
    advisor: id(11),
    term: id(12),
    schedule: id(13),
    scheduleVersion: 1,
    isGraduatingWithinOneYear: false,
    ...calculation,
  });
  await request.validate();
  assert.equal(request.decision, 'PENDING');
  assert.equal(request.settlementStatus, 'NOT_APPLICABLE');
  assert.equal(request.toJSON().totalCost, 2800);
  assert.equal(request.toJSON().isGraduatingWithinOneYear, false);
  request.isGraduatingWithinOneYear = undefined;
  await assert.rejects(request.validate(), /isGraduatingWithinOneYear/);
});
