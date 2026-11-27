import assert from 'node:assert/strict';
import test from 'node:test';
import { academicIssues, curriculumCodes } from './graduationAcademic.service.js';
import { assertAdvisor, assertDraft, assertExitEligibility } from './graduationPlan.service.js';
import {
  createPlanBody,
  savePlanBody,
  decisionBody,
  exitRequestBody,
} from '../validators/graduationPlan.validators.js';

const terms = ['WINTER', 'SPRING', 'SUMMER'].map((season, i) => ({
  _id: `t${i}`,
  season,
  academicYear: '2026/2027',
  startDate: `2027-0${i * 3 + 1}-01`,
  endDate: `2027-0${i * 3 + 2}-01`,
}));
function fixture() {
  const courses = curriculumCodes('CS').map((code, i) => ({
    _id: `c${i}`,
    code,
    type: 'CORE',
    creditHours: 4,
    majors: ['CS'],
    offeringSeasons: ['WINTER', 'SPRING', 'SUMMER'],
    prerequisites: [],
  }));
  for (let i = 0; i < 10; i++)
    courses.push({
      _id: `e${i}`,
      code: `CSEN ${905 + i}`,
      type: 'ELECTIVE',
      creditHours: 4,
      majors: ['CS'],
      offeringSeasons: ['WINTER'],
      prerequisites: [],
    });
  return {
    student: { studentProfile: { major: 'CS', currentSemester: 10, gpa: 2 } },
    courses,
    results: courses
      .filter((c) => c.type === 'CORE')
      .map((c) => ({ course: c._id, status: 'PASSED' })),
    terms,
    offerings: courses.map((c) => ({ course: c._id, term: 't0', isPublished: true })),
  };
}
const plan = () => ({
  terms: terms.map((t) => t._id),
  items: [0, 1, 2, 3].map((i) => ({ course: `e${i}`, term: 't0' })),
});

test('REQ-103: four electives fulfil four slots; ten catalogue options are not compulsory', () => {
  assert.deepEqual(academicIssues(fixture(), plan()), []);
});
test('REQ-103: slot credit equivalence is not invented and named requirements cannot count twice', () => {
  const ctx = fixture();
  ctx.courses.find((c) => c._id === 'e0').creditHours = 8;
  ctx.courses[0].type = 'ELECTIVE';
  assert.ok(academicIssues(ctx, plan()).includes('Choose 1 more distinct elective(s)'));
});
test('REQ-103/107: unassigned core and missing catalogue data prevent completeness', () => {
  const ctx = fixture();
  ctx.results.shift();
  ctx.courses.splice(1, 1);
  const issues = academicIssues(ctx, plan());
  assert.ok(issues.some((i) => i.includes('Assign remaining course CSEN 102')));
  assert.ok(issues.some((i) => i.includes('missing from the catalogue')));
});
test('REQ-103: IN_PROGRESS does not satisfy a prerequisite', () => {
  const ctx = fixture();
  ctx.results[0].status = 'IN_PROGRESS';
  ctx.courses.find((c) => c._id === 'e0').prerequisites = ['CSEN 102'];
  assert.ok(academicIssues(ctx, plan()).some((i) => i.includes('must be passed')));
});
test('REQ-103: prerequisites must finish before the dependent term starts', () => {
  const ctx = fixture();
  ctx.results.shift();
  ctx.courses.find((c) => c._id === 'e0').prerequisites = ['CSEN 102'];
  ctx.offerings.push({ course: 'e0', term: 't1', isPublished: true });
  ctx.courses.find((c) => c._id === 'e0').offeringSeasons.push('SPRING');
  const p = plan();
  p.items.push({ course: 'c0', term: 't0' });
  p.items[0].term = 't1';
  assert.deepEqual(academicIssues(ctx, p), []);
  p.items[0].term = 't0';
  assert.ok(academicIssues(ctx, p).some((i) => i.includes('must be passed')));
});
test('REQ-103: published offerings, seasons, major, duplicates and credit limits are enforced', () => {
  const ctx = fixture();
  const p = plan();
  ctx.offerings = [];
  ctx.courses.find((c) => c._id === 'e0').offeringSeasons = [];
  ctx.courses.find((c) => c._id === 'e1').majors = ['DMET'];
  ctx.courses.find((c) => c._id === 'e2').creditHours = 30;
  p.items.push(p.items[0]);
  const issues = academicIssues(ctx, p).join(' ');
  for (const text of ['published', 'season', 'wrong major', 'only once', '34-hour limit'])
    assert.ok(issues.includes(text), text);
});
test('REQ-103 (PM): a semester takes any hours up to 34, not the standard allowance', () => {
  const ctx = fixture();
  ctx.student.studentProfile.gpa = 3.7; // probation: standard allowance 18, but plans allow 34
  const p = plan();
  p.items.push({ course: 'e4', term: 't0' }); // 20 hours in Winter
  assert.ok(!academicIssues(ctx, p).some((i) => i.includes('limit')), '20 hours is fine');
  ctx.courses.find((c) => c._id === 'e0').creditHours = 18; // 34 hours: exactly the limit
  assert.ok(!academicIssues(ctx, p).some((i) => i.includes('limit')), '34 hours is fine');
  ctx.courses.find((c) => c._id === 'e0').creditHours = 19; // 35 hours
  assert.ok(academicIssues(ctx, p).some((i) => i.includes('WINTER: 35 hours exceeds the 34-hour')));
});
test('REQ-103 (PM): the summer takes at most 12 hours', () => {
  const ctx = fixture();
  const p = plan();
  p.items = [0, 1, 2].map((i) => ({ course: `e${i}`, term: 't2' })); // 12 hours in Summer
  assert.ok(!academicIssues(ctx, p).some((i) => i.includes('limit')), '12 hours is fine');
  p.items.push({ course: 'e3', term: 't2' }); // 16 hours
  assert.ok(academicIssues(ctx, p).some((i) => i.includes('SUMMER: 16 hours exceeds the 12-hour')));
});
test('REQ-104/105: submitted, accepted and stale drafts are rejected', () => {
  assert.doesNotThrow(() => assertDraft({ status: 'DRAFT', version: 2 }, 2));
  for (const status of ['SUBMITTED', 'ACCEPTED'])
    assert.throws(() => assertDraft({ status, version: 2 }, 2), { status: 409 });
  assert.throws(() => assertDraft({ status: 'DRAFT', version: 2 }, 1), { status: 409 });
});
test('REQ-106: incomplete private drafts are structurally valid; injected identities are not', () => {
  const body = { student: 'a'.repeat(24), terms: [], items: [] };
  assert.ok(createPlanBody.safeParse(body).success);
  assert.ok(!createPlanBody.safeParse({ ...body, advisor: 'b'.repeat(24) }).success);
  assert.ok(!savePlanBody.safeParse({ terms: [], items: [], version: 0 }).success);
});
test('REQ-108: single unresolved failed course without a repeat offering is eligible', () => {
  const ctx = fixture();
  ctx.results.push({ course: 'e0', status: 'FAILED' });
  ctx.offerings = [];
  assert.doesNotThrow(() =>
    assertExitEligibility(ctx, { course: 'e0', terms: terms.map((t) => t._id) }),
  );
  ctx.results.push({ course: 'e0', status: 'PASSED' });
  assert.throws(
    () => assertExitEligibility(ctx, { course: 'e0', terms: terms.map((t) => t._id) }),
    { status: 409 },
  );
});
test('REQ-108: multiple failures, in-progress repeats, repeat offerings and incomplete horizons fail', () => {
  for (const variant of ['multiple', 'inProgress', 'offered', 'missing']) {
    const ctx = fixture();
    ctx.results.push({ course: 'e0', status: 'FAILED' });
    if (variant !== 'offered') ctx.offerings = [];
    if (variant === 'multiple') ctx.results.push({ course: 'e1', status: 'FAILED' });
    if (variant === 'inProgress') ctx.results.push({ course: 'e0', status: 'IN_PROGRESS' });
    if (variant === 'missing') ctx.terms.pop();
    assert.throws(
      () => assertExitEligibility(ctx, { course: 'e0', terms: terms.map((t) => t._id) }),
      variant,
    );
  }
});
test('REQ-107: approved exit exception covers only its course and cannot be used as a prerequisite', () => {
  const ctx = fixture();
  ctx.results.shift();
  ctx.results.push({ course: 'c0', status: 'FAILED' });
  assert.deepEqual(academicIssues(ctx, plan(), 'c0'), []);
  ctx.courses.find((c) => c._id === 'e0').prerequisites = ['CSEN 102'];
  assert.ok(academicIssues(ctx, plan(), 'c0').some((i) => i.includes('must be passed')));
});
test('REQ-109: decision note, version and allowed decisions are required', () => {
  assert.ok(
    decisionBody.safeParse({ version: 1, decision: 'APPROVED', responseNote: 'Verified' }).success,
  );
  assert.ok(
    !decisionBody.safeParse({ version: 1, decision: 'APPROVED', responseNote: ' ' }).success,
  );
  assert.ok(
    !exitRequestBody.safeParse({
      student: 'a'.repeat(24),
      course: 'b'.repeat(24),
      terms: [],
      reason: '',
    }).success,
  );
});
test('REQ-103/108: removed, inactive and non-Advisor actors are rejected', () => {
  for (const viewer of [
    { role: 'STUDENT' },
    { role: 'ADVISOR', isActive: false },
    { role: 'ADVISOR', isActive: true },
  ])
    assert.throws(() => assertAdvisor(viewer), { status: 403 });
});
