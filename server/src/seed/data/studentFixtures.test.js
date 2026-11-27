// Lena (99-8119) and Adam (55-2012) test students. No database: the committed catalogue and
// Winter offering plan stand in for it, and every eligibility check uses the real rule functions.
import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { PROBATION_GPA_THRESHOLD } from '../../constants/rules.js';
import { lenaRuleChecks, LENA_DRAFT, LENA_PLAN } from '../studentFixtureChecks.js';
import { COURSES, SEMESTER_OVERRIDES } from './courses.js';
import { planWinterOfferings } from './offerings.js';
import {
  ADAM,
  ADAM_FINANCIAL_FIXTURE_AUTHORIZED,
  buildLenaHistory,
  DUPLICATE_ADAM,
  emailSafety,
  fixtureId,
  LENA,
  planFixtures,
  storedResult,
} from './studentFixtures.js';

// Lena's major only, as the services load it
const courses = COURSES.filter((course) => course.majors.includes('CS')).map((course) => ({
  ...course,
  _id: course.code,
}));
const byCode = new Map(courses.map((course) => [course.code, course]));
const START_YEAR = 2026;
const history = () => buildLenaHistory('lena', courses, START_YEAR);

// Winter 2026/2027 and the following Spring and Summer, within one year as the rules require
const terms = [
  ['winter', 'WINTER', '2026-09-26', '2027-01-30'],
  ['spring', 'SPRING', '2027-02-13', '2027-06-26'],
  ['summer', 'SUMMER', '2027-07-17', '2027-08-28'],
].map(([_id, season, start, end]) => ({
  _id,
  season,
  academicYear: '2026/2027',
  startDate: new Date(start),
  endDate: new Date(end),
}));
// Only the Winter term publishes offerings, as in the owner's database; like the services, the
// context holds published offerings only (DMET 911 and DMET 913 stay unpublished)
const offerings = planWinterOfferings()
  .offerings.filter((offering) => offering.isPublished)
  .map((offering) => ({ course: offering.courseCode, term: 'winter', isPublished: true }));

const ORDER = { WINTER: 0, SPRING: 1, SUMMER: 2, FIRST_MAKEUP: 3, SECOND_MAKEUP: 4 };
const when = (r) => Number(r.academicYear.slice(0, 4)) * 10 + ORDER[r.period];

test('Lena: the transcript produces exactly two consecutive probation semesters (REQ-59/118)', () => {
  const { results, trajectory, profile } = history();
  assert.equal(profile.academicStanding, 'PROBATION');
  assert.equal(profile.consecutiveProbationSemesters, LENA.consecutiveProbationSemesters);
  assert.ok(profile.gpa >= PROBATION_GPA_THRESHOLD && profile.gpa < 3.8, `GPA ${profile.gpa}`);
  for (const t of trajectory.slice(0, 7))
    assert.equal(t.isProbation, false, `semester ${t.semester}`);
  assert.deepEqual(
    trajectory.slice(7).map((t) => [t.semester, t.isProbation]),
    [
      [8, true],
      [9, true],
    ],
  );
  assert.equal(results.length, 55);
  assert.equal(profile.completedHours, 225);
});

test('Lena: results are realistic (prerequisites first, offered seasons, makeup, no duplicates)', () => {
  const { results } = history();
  assert.equal(new Set(results.map((r) => String(r._id))).size, results.length);
  for (let i = 1; i < results.length; i += 1)
    assert.ok(when(results[i - 1]) <= when(results[i]), 'results are chronological');
  const passedAt = new Map();
  for (const r of results)
    if (r.status === 'PASSED' && !passedAt.has(r.code)) passedAt.set(r.code, when(r));
  for (const r of results) {
    const course = byCode.get(r.code);
    if (r.period !== 'FIRST_MAKEUP') assert.ok(course.offeringSeasons.includes(r.period), r.code);
    if (r.status !== 'PASSED') continue;
    for (const prerequisite of course.prerequisites ?? [])
      assert.ok(passedAt.get(prerequisite) < when(r), `${r.code} needs ${prerequisite} first`);
  }
  const story = results.filter((r) => r.status !== 'PASSED' || r.period === 'FIRST_MAKEUP');
  assert.deepEqual(
    story.map((r) => `${r.code} ${r.period} ${r.status}`),
    [
      'CSEN 403 WINTER UNATTENDED',
      'CSEN 605 SPRING FAILED',
      'CSEN 605 FIRST_MAKEUP PASSED',
      'CSEN 703 SPRING UNATTENDED',
      'DMET 913 WINTER FAILED',
    ],
  );
  // DMET 502 follows the CS curriculum override (semester 7)
  const dmet502 = results.find((r) => r.code === 'DMET 502');
  assert.equal(dmet502.semester, SEMESTER_OVERRIDES['DMET 502'].CS);
  // The report-only fields are not stored
  assert.deepEqual(Object.keys(storedResult(results[0])).sort(), [
    '_id',
    'academicYear',
    'course',
    'creditHours',
    'grade',
    'period',
    'status',
    'student',
  ]);
});

test('Lena: the real rules accept her for graduation and the exit exam, and refuse extra hours', () => {
  const { results, profile } = history();
  const checks = lenaRuleChecks({
    profile: { ...profile, major: LENA.major, currentSemester: LENA.currentSemester },
    results,
    courses,
    terms,
    offerings,
  });
  const failed = checks.filter((check) => !check.ok);
  assert.deepEqual(failed, [], failed.map((check) => `${check.label}: ${check.detail}`).join('\n'));
  assert.ok(checks.some((c) => /REQ-83/.test(c.label) && /Probation students/.test(c.detail)));
  assert.equal(
    LENA_DRAFT.reduce((sum, code) => sum + byCode.get(code).creditHours, 0),
    18,
  );
  assert.ok(!LENA_PLAN.WINTER.includes('DMET 913'), 'DMET 913 is covered by the exit exam');
});

test('The same IDs are produced on every run, so a second run adds nothing', () => {
  assert.equal(String(fixtureId('lena:wallet-credit')), String(fixtureId('lena:wallet-credit')));
  assert.notEqual(String(fixtureId('lena:wallet-credit')), String(fixtureId('adam:wallet-credit')));
  assert.deepEqual(
    history().results.map((r) => String(r._id)),
    history().results.map((r) => String(r._id)),
  );
});

test('REQ-118 inbox protection: real delivery needs a receipt, a redirect, no SMTP or consent', () => {
  const email = 'someone@student.guc.edu.eg';
  const smtp = { SMTP_HOST: 'smtp.example.com' };
  assert.equal(emailSafety({ email, env: {}, hasCurrentTermReceipt: false }).safe, true);
  assert.equal(emailSafety({ email, env: smtp, hasCurrentTermReceipt: true }).safe, true);
  assert.equal(emailSafety({ email, env: smtp, hasCurrentTermReceipt: false }).safe, false);
  assert.equal(
    emailSafety({
      email,
      env: { ...smtp, EMAIL_OVERRIDE_TO: 'me@x.com' },
      hasCurrentTermReceipt: false,
    }).safe,
    true,
  );
  assert.equal(
    emailSafety({
      email,
      env: {
        ...smtp,
        EMAIL_OVERRIDE_TO: 'me@x.com',
        EMAIL_REAL_RECIPIENTS: ` ${email.toUpperCase()} `,
      },
      hasCurrentTermReceipt: false,
    }).safe,
    false,
    'an address listed as a real recipient bypasses the override',
  );
  assert.equal(
    emailSafety({ email, env: smtp, hasCurrentTermReceipt: false, allowRealEmail: true }).safe,
    true,
  );
});

// ---------------------------------------------------------------------------------------------
// Planning against in-memory database states

const id = () => new mongoose.Types.ObjectId();
const term = { _id: id(), season: 'WINTER', academicYear: '2026/2027' };
const advisor = {
  _id: id(),
  fullName: 'Mona Hassan',
  isActive: true,
  advisorProfile: { isInAdvisingSystem: true },
};
const student = (studentId, fullName, email, profile) => ({
  user: {
    _id: id(),
    fullName,
    email,
    role: 'STUDENT',
    isActive: true,
    passwordHash: 'hash',
    studentProfile: { studentId, studentType: 'ADVISING', major: 'CS', ...profile },
  },
  results: [],
  preferences: null,
  walletTransactions: [],
  installments: [],
  receipts: [],
});
const ownerLena = () => {
  const lena = student(LENA.studentId, LENA.fullName, 'owner@student.guc.edu.eg', {
    currentSemester: 5,
    completedHours: 0,
    academicStanding: 'PROBATION',
    consecutiveProbationSemesters: 2,
    advisingReason: null,
    assignedAdvisor: null,
    walletBalance: 0,
  });
  lena.receipts = [{ state: 'DELIVERED' }];
  return lena;
};
const adam = (profile = {}) => {
  const s = student(ADAM.studentId, ADAM.fullName, 'adam@student.guc.edu.eg', {
    currentSemester: 6,
    gpa: 2.2,
    academicStanding: 'GOOD_STANDING',
    assignedAdvisor: advisor._id,
    ...profile,
  });
  s.results = [{ _id: id() }];
  return s;
};
const copy = () =>
  student(DUPLICATE_ADAM.studentId, DUPLICATE_ADAM.fullName, 'adam.copy@example.invalid', {});
const state = (parts) => ({
  term,
  advisor,
  courses,
  lena: null,
  adam: null,
  duplicate: null,
  ...parts,
});
const ops = (steps) => steps.map((step) => step.op);

test("Owner's database: Lena is enriched in place; her email, receipt and status are kept", () => {
  const lena = ownerLena();
  const plan = planFixtures(state({ lena, adam: adam(), duplicate: copy() }), {
    env: { SMTP_HOST: 'smtp.example.com' },
    resetLenaPassword: true,
    passwordMatches: { lena: false },
    deactivateDuplicate: true,
  });
  assert.deepEqual(plan.blocked, []);
  assert.deepEqual(ops(plan.lena), [
    'insert-results',
    'update-profile',
    'assign-advisor',
    'insert-preferences',
    'wallet-credit',
    'reset-password',
  ]);
  const update = plan.lena.find((step) => step.op === 'update-profile');
  assert.deepEqual(Object.keys(update.set).sort(), [
    'studentProfile.advisingReason',
    'studentProfile.completedHours',
    'studentProfile.currentSemester',
    'studentProfile.gpa',
  ]);
  for (const path of Object.keys(update.set))
    assert.ok(!/email|workflow|blocking|consecutive|password/i.test(path), path);
  assert.ok(plan.notes.some((note) => /receipt.*DELIVERED \(kept\)/.test(note)));
  assert.deepEqual(ops(plan.duplicate), ['deactivate']);
});

test('Adam: nothing is written until he authorizes it, and his records are never replaced', () => {
  const plan = planFixtures(state({ adam: adam() }), { env: {} });
  if (!ADAM_FINANCIAL_FIXTURE_AUTHORIZED) {
    assert.deepEqual(plan.adam, []);
    assert.ok(plan.notes.some((note) => /WAITING for Adam's authorization/.test(note)));
  } else assert.deepEqual(ops(plan.adam), ['wallet-credit', 'insert-installment']);
  const blocked = planFixtures(state({ adam: adam({ gpa: 3.9, academicStanding: 'PROBATION' }) }), {
    env: {},
  });
  assert.ok(blocked.blocked.some((reason) => /Adam unchanged: not in good standing/.test(reason)));
});

test('Teammate install: Lena is created only when no real inbox can be emailed', () => {
  const smtpOnly = planFixtures(state({}), {
    env: { SMTP_HOST: 'smtp.example.com' },
    existingLena: false,
  });
  assert.ok(smtpOnly.blocked.some((reason) => /Lena not created/.test(reason)));
  const redirected = planFixtures(state({}), {
    env: { SMTP_HOST: 'smtp.example.com', EMAIL_OVERRIDE_TO: 'team@example.com' },
    existingLena: false,
  });
  assert.deepEqual(redirected.blocked, []);
  assert.equal(redirected.lena[0].op, 'create-student');
  assert.equal(redirected.lena[0].email, LENA.syntheticEmail);
  assert.ok(!ops(redirected.lena).includes('reset-password'));
});

test('Teammate install never touches an existing Lena, and unexpected records block a run', () => {
  const skipped = planFixtures(state({ lena: ownerLena() }), { env: {}, existingLena: false });
  assert.deepEqual(skipped.lena, []);
  assert.ok(skipped.notes.some((note) => /leaves her unchanged/.test(note)));

  const lena = ownerLena();
  lena.results = [{ _id: id() }];
  const foreign = planFixtures(state({ lena }), { env: {} });
  assert.ok(foreign.blocked.some((reason) => /not made by this fixture/.test(reason)));

  const someoneElse = ownerLena();
  someoneElse.user.fullName = 'Somebody Else';
  assert.ok(
    planFixtures(state({ lena: someoneElse }), { env: {} }).blocked.some((r) =>
      /someone else/.test(r),
    ),
  );
});

test('The duplicate Adam is only deactivated when asked and only if it is the expected copy', () => {
  assert.deepEqual(planFixtures(state({ duplicate: copy() }), { env: {} }).duplicate, []);
  const other = copy();
  other.user.email = 'real.person@student.guc.edu.eg';
  const plan = planFixtures(state({ duplicate: other }), { env: {}, deactivateDuplicate: true });
  assert.deepEqual(plan.duplicate, []);
  assert.ok(plan.blocked.some((reason) => /not the expected local Adam copy/.test(reason)));
});

test("After a reseed the owner's LENA_LOGIN_EMAIL is reused, still behind the email gate", () => {
  const own = 'owner@student.guc.edu.eg';
  const redirected = { SMTP_HOST: 'smtp.example.com', EMAIL_OVERRIDE_TO: 'team@example.com' };
  const plan = planFixtures(state({}), { env: redirected, existingLena: false, lenaEmail: own });
  assert.deepEqual(plan.blocked, []);
  assert.equal(plan.lena[0].email, own);
  // SMTP on, no redirect and no consent in EMAIL_REAL_RECIPIENTS: still refused
  const unsafe = planFixtures(state({}), {
    env: { SMTP_HOST: 'smtp.example.com' },
    existingLena: false,
    lenaEmail: own,
  });
  assert.ok(unsafe.blocked.some((reason) => /Lena not created/.test(reason)));
  const wrong = planFixtures(state({}), { env: {}, existingLena: false, lenaEmail: 'x@gmail.com' });
  assert.ok(wrong.blocked.some((reason) => /must end with @student\.guc\.edu\.eg/.test(reason)));
});

test("The owner's own .env (LENA_LOGIN_EMAIL listed in EMAIL_REAL_RECIPIENTS) counts as consent", () => {
  const own = 'owner@student.guc.edu.eg';
  const ownerEnv = {
    SMTP_HOST: 'smtp.example.com',
    EMAIL_OVERRIDE_TO: 'team@example.com',
    EMAIL_REAL_RECIPIENTS: `someone@else.com, ${own.toUpperCase()}`,
  };
  const plan = planFixtures(state({}), { env: ownerEnv, existingLena: false, lenaEmail: own });
  assert.deepEqual(plan.blocked, []);
  assert.equal(plan.lena[0].email, own);
  assert.match(plan.lena[0].detail, /inbox owner allowed real delivery/);
  // A teammate without LENA_LOGIN_EMAIL still gets the synthetic address
  const teammate = planFixtures(state({}), { env: ownerEnv, existingLena: false });
  assert.equal(teammate.lena[0].email, LENA.syntheticEmail);
});
