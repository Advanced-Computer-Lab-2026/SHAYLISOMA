// Two permanent development test students (docs/testing/LENA-ADAM-TEST-STUDENTS.md).
//
//   Lena El Otefy  (99-8119) — Probation: REQ-59/118 and the negative eligibility checks, the full
//                              advising-schedule journey, graduation plan and exit exam (REQ-103–115).
//   Adam Elebiary  (55-2012) — Good standing: extra hours, payments, installments and reversals
//                              (REQ-83–102). His seeded transcript is reused exactly as it is.
//
// Everything here is SYNTHETIC test data, not a university record. It only ADDS records for these
// two students (fixed IDs, so a second run changes nothing) and never edits another student,
// a deadline, a seat count or an existing credential. All later states (drafts, reviews, slot
// changes, plans, payments) are created live through the real services and screens.
import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import {
  ACADEMIC_STANDING,
  ADVISING_REASONS,
  ADVISING_WORKFLOW_STATUSES,
  COURSE_TYPES,
  MAJORS,
  PREFERENCE_KINDS,
  RESULT_PERIODS,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
  WALLET_TX_TYPES,
} from '../../constants/enums.js';
import { PROBATION_GPA_THRESHOLD, STUDENT_EMAIL_DOMAIN } from '../../constants/rules.js';
import { AcademicTerm } from '../../models/AcademicTerm.js';
import { Course } from '../../models/Course.js';
import { CourseResult } from '../../models/CourseResult.js';
import { NotificationDelivery } from '../../models/NotificationDelivery.js';
import { SchedulingPreference } from '../../models/SchedulingPreference.js';
import { UniversityInstallment } from '../../models/UniversityInstallment.js';
import { User } from '../../models/User.js';
import { WalletTransaction } from '../../models/WalletTransaction.js';
import { curriculumCodes } from '../../services/graduationAcademic.service.js';
import { SEMESTER_OVERRIDES } from './courses.js';

const { PASSED, FAILED, UNATTENDED } = RESULT_STATUSES;

export const SYNTHETIC_NOTE = 'Synthetic development test data, not a real university record';
export const FIXTURE_ADVISOR_EMAIL = 'advisor1.demo@guc.edu.eg'; // Mona Hassan

export const LENA = Object.freeze({
  studentId: '99-8119',
  fullName: 'Lena El Otefy',
  // Teammates' databases get this synthetic address. The owner's own database keeps her real
  // address (the account already exists there and its email is never changed).
  syntheticEmail: 'lena.fixture.98119@student.guc.edu.eg',
  major: MAJORS.CS,
  currentSemester: 10,
  consecutiveProbationSemesters: 2,
  walletCredit: 500,
});

export const ADAM = Object.freeze({
  studentId: '55-2012',
  fullName: 'Adam Elebiary',
  walletCredit: 2000,
  installmentReference: 'FIX-ADAM-INSTALLMENT-01',
  installmentDueAt: new Date('2027-01-31T08:00:00.000Z'),
});

// Adam's wallet credit and installment are added only once Adam has authorized them. Flip this in
// a reviewed commit that records his consent; until then nothing is written to his account.
export const ADAM_FINANCIAL_FIXTURE_AUTHORIZED = false;

// A local copy made by an uncommitted Codex script, found only in the owner's database.
export const DUPLICATE_ADAM = Object.freeze({
  studentId: '99-8118',
  fullName: 'Adam Elebiary (Demo)',
  emailPattern: /@example\.invalid$/i,
});

/** Stable ObjectIds, so a second run finds the same records instead of adding new ones. */
export function fixtureId(key) {
  return new mongoose.Types.ObjectId(
    createHash('sha256').update(`student-fixtures-v1:${key}`).digest('hex').slice(0, 24),
  );
}

// Same scale and rule as seed/data/courseResults.js: GUC scale (0.7 best, 5.0 fail),
// credit-weighted over each course's latest graded attempt; completed hours = passed courses.
export const GRADE_POINTS = Object.freeze({
  'A+': 0.7,
  A: 1.0,
  'A-': 1.3,
  'B+': 1.7,
  B: 2.0,
  'B-': 2.3,
  'C+': 2.7,
  C: 3.0,
  'C-': 3.3,
  'D+': 3.7,
  D: 4.0,
  F: 5.0,
});

export function summarize(results) {
  const latestGraded = new Map();
  for (const result of results)
    if (result.grade && GRADE_POINTS[result.grade] !== undefined)
      latestGraded.set(String(result.course), result);
  let points = 0;
  let hours = 0;
  for (const { grade, creditHours } of latestGraded.values()) {
    points += GRADE_POINTS[grade] * creditHours;
    hours += creditHours;
  }
  const passed = new Map(
    results.filter((r) => r.status === PASSED).map((r) => [String(r.course), r.creditHours]),
  );
  return {
    gpa: hours ? Math.round((points / hours) * 100) / 100 : null,
    exactGpa: hours ? points / hours : null,
    completedHours: [...passed.values()].reduce((sum, h) => sum + h, 0),
  };
}

const semesterOf = (course, major) =>
  SEMESTER_OVERRIDES[course.code]?.[major] ?? course.recommendedSemester;

/** Semester k of a student now in `currentSemester` of the Winter term starting `startYear`. */
export function termOfSemester(semester, currentSemester, startYear) {
  const stepsBack = currentSemester - semester;
  if (stepsBack <= 0) throw new Error('Only past semesters have results');
  return stepsBack % 2 === 1
    ? { academicYear: yearName(startYear - (stepsBack + 1) / 2), period: RESULT_PERIODS.SPRING }
    : { academicYear: yearName(startYear - stepsBack / 2), period: RESULT_PERIODS.WINTER };
}
const yearName = (start) => `${start}/${start + 1}`;

// Lena's story (CS, final semester 10 in Winter 2026/2027). Semesters 1–7 sit just below the
// probation line; the elective she failed alongside the bachelor project in semester 8 pushes her
// over it and a weak semester 9 keeps her there, so the stored "two consecutive probation
// semesters" (REQ-118) follows from the transcript. Everything left fits in the current Winter,
// so a graduation plan works even where Spring publishes no offerings (REQ-103).
export const LENA_STORY = Object.freeze({
  makeup: { code: 'CSEN 605', failedGrade: 'F', makeupGrade: 'D+' }, // REQ-55 first makeup (a Spring course)
  unattendedThenPassed: { code: 'CSEN 403', retakeSemester: 5 }, // resolved unattended course
  unresolvedUnattended: 'CSEN 703', // semester 7: mandatory and offered this Winter (REQ-61/63)
  unresolvedFailed: 'DMET 913', // semester 8 elective; never published, so exit-exam case (REQ-108)
  semesterNineElectives: ['CSEN 905', 'CSEN 909'],
  semesterNineGrade: 'D',
  targetBefore: 3.69, // cumulative GPA kept just under 3.70 through semester 7
});

/**
 * Builds Lena's synthetic results from the real catalogue: every CS curriculum course of
 * semesters 1–9 in its natural term, plus the story's makeup, retake and failures. Returns the
 * results (chronological), the profile values they imply and the GPA after each semester.
 */
export function buildLenaHistory(studentId, courses, startYear) {
  const byCode = new Map(courses.map((course) => [course.code, course]));
  const required = new Set(curriculumCodes(LENA.major));
  const story = LENA_STORY;
  const needed = [
    ...story.semesterNineElectives,
    story.makeup.code,
    story.unattendedThenPassed.code,
    story.unresolvedUnattended,
    story.unresolvedFailed,
  ];
  const missing = needed.filter((code) => !byCode.has(code));
  if (missing.length) throw new Error(`Catalogue is missing ${missing.join(', ')}`);

  const bySemester = new Map();
  for (const course of courses) {
    if (!required.has(course.code) || course.type === COURSE_TYPES.ELECTIVE) continue;
    if (!course.majors.includes(LENA.major)) continue;
    const semester = semesterOf(course, LENA.major);
    if (semester >= LENA.currentSemester) continue;
    if (!bySemester.has(semester)) bySemester.set(semester, []);
    bySemester.get(semester).push(course);
  }
  for (const list of bySemester.values()) list.sort((a, b) => a.code.localeCompare(b.code));

  const results = [];
  const trajectory = [];
  const row = (course, semester, period, academicYear, grade, status) => ({
    _id: fixtureId(`lena:result:${course.code}:${academicYear}:${period}`),
    student: studentId,
    course: course._id,
    academicYear,
    period,
    grade,
    status,
    creditHours: course.creditHours,
    semester, // not stored: used for the trajectory and the report
    code: course.code, // not stored
  });

  // Keeps the running GPA as close to the target as possible without reaching 3.70
  const chooseGrade = (course) => {
    let best = null;
    for (const grade of ['C-', 'D+', 'D']) {
      // The makeup course's F is replaced by its makeup grade later, so it is left out here
      const settled = results.filter((r) => !(r.code === story.makeup.code && r.status === FAILED));
      const trial = summarize([
        ...settled,
        { course: course._id, creditHours: course.creditHours, grade },
      ]);
      if (trial.exactGpa >= PROBATION_GPA_THRESHOLD - 0.005) continue;
      const distance = Math.abs(trial.exactGpa - story.targetBefore);
      if (!best || distance < best.distance) best = { grade, distance };
    }
    return best?.grade ?? 'C-';
  };

  for (let semester = 1; semester < LENA.currentSemester; semester += 1) {
    const { academicYear, period } = termOfSemester(semester, LENA.currentSemester, startYear);
    for (const course of bySemester.get(semester) ?? []) {
      if (course.code === story.unattendedThenPassed.code) {
        results.push(row(course, semester, period, academicYear, null, UNATTENDED));
      } else if (course.code === story.unresolvedUnattended) {
        results.push(row(course, semester, period, academicYear, null, UNATTENDED));
      } else if (course.code === story.makeup.code) {
        results.push(row(course, semester, period, academicYear, story.makeup.failedGrade, FAILED));
      } else {
        const grade = semester === 9 ? story.semesterNineGrade : chooseGrade(course);
        results.push(row(course, semester, period, academicYear, grade, PASSED));
      }
    }
    if (semester === story.unattendedThenPassed.retakeSemester) {
      const course = byCode.get(story.unattendedThenPassed.code);
      results.push(row(course, semester, period, academicYear, chooseGrade(course), PASSED));
    }
    if (semester === semesterOf(byCode.get(story.makeup.code), LENA.major)) {
      const course = byCode.get(story.makeup.code);
      results.push(
        row(
          course,
          semester,
          RESULT_PERIODS.FIRST_MAKEUP,
          academicYear,
          story.makeup.makeupGrade,
          PASSED,
        ),
      );
    }
    if (semester === 8) {
      // Bachelor-project semester; the project itself is not a graded catalogue course
      const course = byCode.get(story.unresolvedFailed);
      results.push(row(course, semester, period, academicYear, 'F', FAILED));
    }
    if (semester === 9)
      for (const code of story.semesterNineElectives)
        results.push(
          row(byCode.get(code), semester, period, academicYear, story.semesterNineGrade, PASSED),
        );
    const { gpa, exactGpa } = summarize(results);
    trajectory.push({
      semester,
      academicYear,
      period,
      gpa,
      isProbation: exactGpa >= PROBATION_GPA_THRESHOLD,
    });
  }

  let consecutive = 0;
  for (let i = trajectory.length - 1; i >= 0 && trajectory[i].isProbation; i -= 1) consecutive += 1;
  const { gpa, completedHours } = summarize(results);
  return {
    results,
    trajectory,
    profile: {
      gpa,
      completedHours,
      academicStanding:
        gpa >= PROBATION_GPA_THRESHOLD
          ? ACADEMIC_STANDING.PROBATION
          : ACADEMIC_STANDING.GOOD_STANDING,
      consecutiveProbationSemesters: consecutive,
    },
  };
}

/** Strips the report-only fields before a result is stored. */
export const storedResult = ({ semester: _semester, code: _code, ...result }) => result;

export function lenaPreferences(studentId, termId) {
  return {
    _id: fixtureId('lena:preferences'),
    student: studentId,
    term: termId,
    items: [
      { kind: PREFERENCE_KINDS.AVOIDED_DAY, value: 'THU', priority: 1 },
      { kind: PREFERENCE_KINDS.PREFERRED_TIME, value: '10:00-15:15', priority: 2 },
      { kind: PREFERENCE_KINDS.AVOIDED_TIME, value: '08:15-09:45', priority: 3 },
    ],
    note: 'I commute from far away, so early starts and Thursdays are hard.',
  };
}

const walletCredit = (key, studentId, amount, balanceBefore) => ({
  _id: fixtureId(`${key}:wallet-credit`),
  student: studentId,
  type: WALLET_TX_TYPES.CREDIT,
  amount,
  reason: `Synthetic test credit (${SYNTHETIC_NOTE})`,
  relatedModel: null,
  relatedId: null,
  balanceAfter: balanceBefore + amount,
});

/**
 * REQ-118 inbox protection. Leaving a student on Probation with two consecutive semesters makes
 * the alert worker email them once per term. That is only acceptable when the email cannot reach
 * a real inbox, when it was already delivered for this term, or when its owner explicitly agreed.
 */
export function emailSafety({ email, env, hasCurrentTermReceipt, allowRealEmail = false }) {
  const real = new Set(
    (env.EMAIL_REAL_RECIPIENTS ?? '')
      .split(',')
      .map((address) => address.trim().toLowerCase())
      .filter(Boolean),
  );
  if (hasCurrentTermReceipt)
    return { safe: true, reason: 'The REQ-118 email was already delivered for this term' };
  if (!env.SMTP_HOST)
    return { safe: true, reason: 'SMTP_HOST is empty: emails print in the terminal' };
  if (env.EMAIL_OVERRIDE_TO && !real.has(email.toLowerCase()))
    return { safe: true, reason: 'EMAIL_OVERRIDE_TO redirects this email to the override inbox' };
  if (allowRealEmail) return { safe: true, reason: 'The inbox owner allowed real delivery' };
  return {
    safe: false,
    reason:
      'SMTP is configured and this address would receive a real REQ-118 email. Set EMAIL_OVERRIDE_TO (and keep the address out of EMAIL_REAL_RECIPIENTS) or leave SMTP_HOST empty.',
  };
}

// ---------------------------------------------------------------------------------------------
// Reading the database (no writes)

const STUDENT_FIELDS =
  'fullName email role isActive studentProfile createdAt +passwordHash sessionVersion';

export async function loadFixtureState() {
  const [term, advisor, lena, adam, duplicate, courses] = await Promise.all([
    AcademicTerm.findOne({ isCurrent: true }).lean(),
    User.findOne({ email: FIXTURE_ADVISOR_EMAIL, role: ROLES.ADVISOR })
      .select('fullName email isActive advisorProfile')
      .lean(),
    User.findOne({ 'studentProfile.studentId': LENA.studentId }).select(STUDENT_FIELDS).lean(),
    User.findOne({ 'studentProfile.studentId': ADAM.studentId }).select(STUDENT_FIELDS).lean(),
    User.findOne({ 'studentProfile.studentId': DUPLICATE_ADAM.studentId })
      .select(STUDENT_FIELDS)
      .lean(),
    Course.find({}).lean(),
  ]);
  const studentState = async (user) => {
    if (!user) return null;
    const [results, preferences, walletTransactions, installments, receipts] = await Promise.all([
      CourseResult.find({ student: user._id }).select('_id').lean(),
      term ? SchedulingPreference.findOne({ student: user._id, term: term._id }).lean() : null,
      WalletTransaction.find({ student: user._id }).select('_id amount type').lean(),
      UniversityInstallment.find({ student: user._id }).select('_id reference').lean(),
      term
        ? NotificationDelivery.find({
            recipient: user._id,
            eventKey: `PROBATION_WARNING:${term._id}`,
          })
            .select('state eventKey deliveredAt')
            .lean()
        : [],
    ]);
    return { user, results, preferences, walletTransactions, installments, receipts };
  };
  return {
    term,
    advisor,
    courses,
    lena: await studentState(lena),
    adam: await studentState(adam),
    duplicate: await studentState(duplicate),
  };
}

/** Everything that references a user, by collection, so a deactivation report shows what stays. */
export async function countReferences(db, userId) {
  const counts = {};
  for (const { name } of await db.listCollections().toArray()) {
    if (name === 'users') continue;
    const n = await db.collection(name).countDocuments({
      $or: [{ student: userId }, { user: userId }, { recipient: userId }, { advisor: userId }],
    });
    if (n) counts[name] = n;
  }
  return counts;
}

// ---------------------------------------------------------------------------------------------
// Planning: what would change, why, or why not (pure given the loaded state)

const startYearOf = (term) => Number(term.academicYear.slice(0, 4));

export function planFixtures(state, options) {
  const {
    env,
    resetLenaPassword = false,
    passwordMatches = {},
    deactivateDuplicate = false,
    allowRealEmail = false,
    // The teammate install only creates a missing Lena; an existing Lena is never touched by it
    existingLena = true,
    // Owner only: LENA_LOGIN_EMAIL (her own uncommitted server/.env) keeps the real address when
    // Lena has to be recreated, e.g. after `npm run seed`. Everyone else gets the synthetic one.
    lenaEmail = null,
  } = options;
  const plan = { lena: [], adam: [], duplicate: [], blocked: [], notes: [] };
  const { term, advisor } = state;
  if (!term) plan.blocked.push('No current academic term');
  if (!advisor?.advisorProfile?.isInAdvisingSystem || advisor.isActive === false)
    plan.blocked.push(
      'Mona Hassan (advisor1.demo) must be an active Advisor in the advising system',
    );
  if (plan.blocked.length) return plan;

  // ----- Lena
  const lenaUser = state.lena?.user;
  if (lenaUser && !existingLena) {
    plan.notes.push('Lena already exists here: the install leaves her unchanged');
    return planAdamAndDuplicate(state, plan, { deactivateDuplicate });
  }
  if (lenaUser) {
    const profile = lenaUser.studentProfile ?? {};
    if (lenaUser.role !== ROLES.STUDENT || profile.studentType !== STUDENT_TYPES.ADVISING)
      plan.blocked.push('99-8119 exists but is not an Advising Student');
    if (lenaUser.fullName !== LENA.fullName) plan.blocked.push('99-8119 belongs to someone else');
  }
  const history = buildLenaHistory(
    lenaUser?._id ?? fixtureId('lena:user'),
    state.courses,
    startYearOf(term),
  );
  plan.lenaHistory = history;
  if (history.profile.consecutiveProbationSemesters !== LENA.consecutiveProbationSemesters)
    plan.blocked.push('The catalogue does not produce exactly two probation semesters for Lena');

  if (!lenaUser) {
    const ownEmail = lenaEmail?.trim().toLowerCase() || null;
    if (ownEmail && !ownEmail.endsWith(STUDENT_EMAIL_DOMAIN))
      plan.blocked.push(`LENA_LOGIN_EMAIL must end with ${STUDENT_EMAIL_DOMAIN}`);
    const email = ownEmail ?? LENA.syntheticEmail;
    // The inbox owner consents by naming her address in BOTH LENA_LOGIN_EMAIL and
    // EMAIL_REAL_RECIPIENTS in her own server/.env; teammates never have that combination
    const ownerConsent =
      Boolean(ownEmail) &&
      (env.EMAIL_REAL_RECIPIENTS ?? '')
        .split(',')
        .map((address) => address.trim().toLowerCase())
        .includes(ownEmail);
    const safety = emailSafety({
      email,
      env,
      hasCurrentTermReceipt: false,
      allowRealEmail: allowRealEmail || ownerConsent,
    });
    if (!safety.safe) plan.blocked.push(`Lena not created: ${safety.reason}`);
    else
      plan.lena.push({
        op: 'create-student',
        email,
        detail: `Create Lena with ${ownEmail ? 'the LENA_LOGIN_EMAIL' : 'the synthetic'} address and SEED_PASSWORD (${safety.reason})`,
      });
  } else {
    const profile = lenaUser.studentProfile;
    if (state.lena.results.length) {
      const own = new Set(history.results.map((r) => String(r._id)));
      const foreign = state.lena.results.filter((r) => !own.has(String(r._id)));
      if (foreign.length)
        plan.blocked.push(
          `Lena already has ${foreign.length} course results not made by this fixture`,
        );
    }
    const hasReceipt = state.lena.receipts.some((r) => r.state === 'DELIVERED');
    const safety = emailSafety({
      email: lenaUser.email,
      env,
      hasCurrentTermReceipt: hasReceipt,
      allowRealEmail,
    });
    if (!safety.safe) plan.blocked.push(`Lena kept unchanged: ${safety.reason}`);
    plan.notes.push(`REQ-118 receipt for this term: ${hasReceipt ? 'DELIVERED (kept)' : 'none'}`);
    if (profile.academicStanding !== history.profile.academicStanding)
      plan.blocked.push("Lena's stored standing differs from the transcript-derived standing");
    if (profile.consecutiveProbationSemesters !== LENA.consecutiveProbationSemesters)
      plan.blocked.push("Lena's probation count is not 2; it is left to the academic-data owner");
  }

  const lenaId = lenaUser?._id;
  const existingIds = new Set((state.lena?.results ?? []).map((r) => String(r._id)));
  const newResults = history.results.filter((r) => !existingIds.has(String(r._id)));
  if (newResults.length)
    plan.lena.push({
      op: 'insert-results',
      count: newResults.length,
      detail: `${newResults.length} synthetic course results`,
    });
  const profileSet = {
    'studentProfile.currentSemester': LENA.currentSemester,
    'studentProfile.gpa': history.profile.gpa,
    'studentProfile.completedHours': history.profile.completedHours,
    'studentProfile.academicStanding': history.profile.academicStanding,
    'studentProfile.advisingReason': ADVISING_REASONS.PROBATION,
  };
  const current = lenaUser?.studentProfile ?? {};
  const changes = Object.entries(profileSet).filter(
    ([path, value]) => current[path.slice('studentProfile.'.length)] !== value,
  );
  if (lenaUser && changes.length)
    plan.lena.push({
      op: 'update-profile',
      set: Object.fromEntries(changes),
      before: Object.fromEntries(
        changes.map(([path]) => [path, current[path.slice('studentProfile.'.length)] ?? null]),
      ),
      detail: 'Profile values derived from the transcript (status fields untouched)',
    });
  if (String(current.assignedAdvisor ?? '') !== String(advisor._id))
    plan.lena.push({
      op: 'assign-advisor',
      detail: 'Assign Mona Hassan through the REQ-14 service (REQ-119 in-app notification to Mona)',
    });
  if (!state.lena?.preferences)
    plan.lena.push({
      op: 'insert-preferences',
      detail: 'Scheduling preferences for the current term',
    });
  if (
    !(state.lena?.walletTransactions ?? []).some(
      (t) => String(t._id) === String(fixtureId('lena:wallet-credit')),
    )
  )
    plan.lena.push({
      op: 'wallet-credit',
      amount: LENA.walletCredit,
      detail: `Wallet credit EGP ${LENA.walletCredit} (synthetic)`,
    });
  if (lenaUser && resetLenaPassword) {
    if (passwordMatches.lena)
      plan.notes.push("Lena's password already matches SEED_PASSWORD: no reset");
    else
      plan.lena.push({
        op: 'reset-password',
        detail: "Set Lena's password to SEED_PASSWORD once and end older sessions",
      });
  }
  plan.lenaId = lenaId;
  return planAdamAndDuplicate(state, plan, { deactivateDuplicate });
}

function planAdamAndDuplicate(state, plan, { deactivateDuplicate }) {
  const { advisor } = state;
  // ----- Adam
  const adamUser = state.adam?.user;
  if (!adamUser) plan.notes.push('Adam (55-2012) is not in this database: nothing to add');
  else {
    const p = adamUser.studentProfile ?? {};
    const problems = [];
    if (adamUser.role !== ROLES.STUDENT || p.studentType !== STUDENT_TYPES.ADVISING)
      problems.push('not an Advising Student');
    if (!adamUser.isActive) problems.push('inactive');
    if (
      p.academicStanding !== ACADEMIC_STANDING.GOOD_STANDING ||
      !(p.gpa < PROBATION_GPA_THRESHOLD)
    )
      problems.push('not in good standing');
    if (!state.adam.results.length) problems.push('has no transcript');
    if (String(p.assignedAdvisor ?? '') !== String(advisor._id))
      problems.push('not assigned to Mona Hassan');
    if (problems.length) plan.blocked.push(`Adam unchanged: ${problems.join(', ')}`);
    else {
      const wanted = [];
      if (
        !state.adam.walletTransactions.some(
          (t) => String(t._id) === String(fixtureId('adam:wallet-credit')),
        )
      )
        wanted.push({
          op: 'wallet-credit',
          amount: ADAM.walletCredit,
          detail: `Wallet credit EGP ${ADAM.walletCredit} (synthetic)`,
        });
      if (!state.adam.installments.some((i) => i.reference === ADAM.installmentReference))
        wanted.push({
          op: 'insert-installment',
          detail: `Installment ${ADAM.installmentReference}, due ${ADAM.installmentDueAt.toISOString().slice(0, 10)}, deferral allowed`,
        });
      if (wanted.length && !ADAM_FINANCIAL_FIXTURE_AUTHORIZED)
        plan.notes.push(
          `Adam: ${wanted.map((w) => w.detail).join('; ')} — WAITING for Adam's authorization (ADAM_FINANCIAL_FIXTURE_AUTHORIZED is false)`,
        );
      else plan.adam.push(...wanted);
      plan.notes.push(
        `Adam's transcript (${state.adam.results.length} results), profile, email, password and preferences stay unchanged`,
      );
    }
  }

  // ----- Duplicate local Adam
  const dup = state.duplicate?.user;
  if (dup && deactivateDuplicate) {
    const matches =
      dup.fullName === DUPLICATE_ADAM.fullName &&
      DUPLICATE_ADAM.emailPattern.test(dup.email) &&
      dup.role === ROLES.STUDENT;
    if (!matches) plan.blocked.push('99-8118 is not the expected local Adam copy: left alone');
    else if (dup.isActive)
      plan.duplicate.push({
        op: 'deactivate',
        detail: 'Deactivate through the REQ-10 service; every record is kept',
      });
    else plan.notes.push('The local Adam copy is already inactive');
  }
  return plan;
}

// ---------------------------------------------------------------------------------------------
// Applying (only called with --apply or by the teammate install)

export async function applyFixtures(
  state,
  plan,
  { password, assignAdvisor, setAccountActive, bcrypt },
) {
  if (plan.blocked.length) throw new Error(plan.blocked.join('\n'));
  const { term, advisor } = state;
  let lenaId = plan.lenaId;

  await mongoose.connection.transaction(async (session) => {
    for (const step of plan.lena) {
      if (step.op === 'create-student') {
        const user = new User({
          fullName: LENA.fullName,
          email: step.email,
          role: ROLES.STUDENT,
          isActive: true,
          studentProfile: {
            studentId: LENA.studentId,
            studentType: STUDENT_TYPES.ADVISING,
            major: LENA.major,
            faculty: 'MET',
            currentSemester: LENA.currentSemester,
            gpa: plan.lenaHistory.profile.gpa,
            completedHours: plan.lenaHistory.profile.completedHours,
            academicStanding: plan.lenaHistory.profile.academicStanding,
            consecutiveProbationSemesters: LENA.consecutiveProbationSemesters,
            advisingReason: ADVISING_REASONS.PROBATION,
            assignedAdvisor: null,
            workflowStatus: ADVISING_WORKFLOW_STATUSES.NOT_STARTED,
          },
        });
        user.passwordHash = await bcrypt.hash(password, 10);
        await user.save({ session });
        lenaId = user._id;
      }
    }
    const lena = plan.lena;
    if (lena.some((s) => s.op === 'insert-results')) {
      const history = buildLenaHistory(lenaId, state.courses, startYearOf(term));
      const existing = new Set(
        (await CourseResult.find({ student: lenaId }).select('_id').session(session).lean()).map(
          (r) => String(r._id),
        ),
      );
      const rows = history.results.filter((r) => !existing.has(String(r._id))).map(storedResult);
      if (rows.length) await CourseResult.insertMany(rows, { session });
    }
    const update = lena.find((s) => s.op === 'update-profile');
    if (update) {
      const guard = { _id: lenaId };
      for (const [path, value] of Object.entries(update.before)) guard[path] = value ?? null;
      const result = await User.updateOne(
        guard,
        { $set: update.set },
        { session, runValidators: true },
      );
      if (result.matchedCount !== 1)
        throw new Error('Lena changed during the run. Nothing was saved.');
    }
    if (lena.some((s) => s.op === 'insert-preferences'))
      await SchedulingPreference.create([lenaPreferences(lenaId, term._id)], { session });
    for (const [key, id, steps] of [
      ['lena', lenaId, lena],
      ['adam', state.adam?.user?._id, plan.adam],
    ]) {
      const credit = steps.find((s) => s.op === 'wallet-credit');
      if (!credit) continue;
      const user = await User.findById(id)
        .select('studentProfile.walletBalance')
        .session(session)
        .lean();
      const before = user.studentProfile.walletBalance ?? 0;
      const moved = await User.updateOne(
        { _id: id, 'studentProfile.walletBalance': user.studentProfile.walletBalance ?? 0 },
        { $set: { 'studentProfile.walletBalance': before + credit.amount } },
        { session },
      );
      if (moved.matchedCount !== 1) throw new Error('A wallet balance changed during the run.');
      await WalletTransaction.create([walletCredit(key, id, credit.amount, before)], { session });
    }
    if (plan.adam.some((s) => s.op === 'insert-installment'))
      await UniversityInstallment.create(
        [
          {
            _id: fixtureId('adam:installment'),
            student: state.adam.user._id,
            reference: ADAM.installmentReference,
            dueAt: ADAM.installmentDueAt,
            isEligibleForDeferral: true,
          },
        ],
        { session },
      );
    if (lena.some((s) => s.op === 'reset-password')) {
      const current = state.lena.user.passwordHash;
      const result = await User.updateOne(
        { _id: lenaId, passwordHash: current },
        { $set: { passwordHash: await bcrypt.hash(password, 10) }, $inc: { sessionVersion: 1 } },
        { session },
      );
      if (result.matchedCount !== 1) throw new Error("Lena's password changed during the run.");
    }
  });

  // Real services, each with its own transaction (REQ-14 assignment, REQ-10 deactivation)
  if (plan.lena.some((s) => s.op === 'assign-advisor')) await assignAdvisor(lenaId, advisor._id);
  if (plan.duplicate.some((s) => s.op === 'deactivate'))
    await setAccountActive(state.duplicate.user._id, false, null);
  return { lenaId };
}
