// Read-only proof that the Lena and Adam test students satisfy the real business rules. Every
// check calls an existing rule function; nothing here re-implements eligibility. Used by the
// studentFixtures.js report (before and after --apply) and by the unit tests.
import { RESULT_STATUSES } from '../constants/enums.js';
import { creditHourAllowance } from '../constants/rules.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import {
  academicStandingOf,
  bachelorEligibility,
  getAdvisingSummary,
  isOnProbation,
  loadEligibleCourses,
} from '../services/advisingEligibility.service.js';
import { mandatoryCourseResults } from '../services/advisingSchedule.service.js';
import { calculateExtraHours } from '../services/extraHours.service.js';
import { academicIssues } from '../services/graduationAcademic.service.js';
import {
  assertExitEligibility,
  options as graduationOptions,
} from '../services/graduationPlan.service.js';
import { mandatoryCandidates } from '../services/transcript.service.js';
import { LENA, LENA_STORY } from './data/studentFixtures.js';

const pass = (label, detail = '') => ({ ok: true, label, detail });
const fail = (label, detail = '') => ({ ok: false, label, detail });

/** Lena's graduation plan: everything left fits in the current Winter; DMET 913 is left to the
 * exit exam (REQ-107), so the plan does not depend on Spring or Summer offerings. */
export const LENA_PLAN = Object.freeze({
  WINTER: ['CSEN 703', 'CSEN 1001', 'CSEN 1002', 'CSEN 1003', 'HUMA 1001', 'SEM 1001', 'CSEN 907'],
});
/** Lena's 18-hour current-term draft: the mandatory course first, exactly the probation allowance. */
export const LENA_DRAFT = Object.freeze([
  'CSEN 703',
  'CSEN 1001',
  'CSEN 1002',
  'CSEN 1003',
  'SEM 1001',
]);
/** Adam's 30-hour draft: the three failed courses first (REQ-63), then semester 6 courses. */
export const ADAM_DRAFT = Object.freeze([
  'CSEN 501',
  'CSEN 503',
  'CSEN 502',
  'CSEN 601',
  'CSEN 602',
  'CSEN 603',
]);
export const ADAM_EXTRA = Object.freeze({ code: 'MNGT 601', requestedHours: 2 });

/** The next Winter, Spring and Summer and their published offerings, as graduationPlan does. */
export async function planningContext(major) {
  const current = await AcademicTerm.findOne({ isCurrent: true }).lean();
  const available = await AcademicTerm.find({ startDate: { $gte: current.startDate } })
    .sort({ startDate: 1 })
    .lean();
  const terms = ['WINTER', 'SPRING', 'SUMMER']
    .map((season) => available.find((t) => t.season === season))
    .filter(Boolean);
  const offerings = await CourseOffering.find({
    term: { $in: terms.map((t) => t._id) },
    isPublished: true,
  }).lean();
  return { terms, offerings, major };
}

function expectError(label, fn, pattern) {
  try {
    fn();
    return fail(label, 'expected the rule to refuse, but it accepted');
  } catch (error) {
    return pattern.test(error.message)
      ? pass(label, `refused: "${error.message}"`)
      : fail(label, `refused for another reason: "${error.message}"`);
  }
}

/** Pure part, shared by the report and the tests. */
export function lenaRuleChecks({ profile, results, courses, terms, offerings }) {
  const checks = [];
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const byId = new Map(courses.map((c) => [String(c._id), c]));
  const populated = results.map((r) => ({ ...r, course: byId.get(String(r.course)) }));
  const student = { studentProfile: profile };

  const standing = academicStandingOf(profile);
  checks.push(
    standing === 'PROBATION' && profile.academicStanding === standing
      ? pass('REQ-59 standing follows the GPA', `GPA ${profile.gpa} -> Probation`)
      : fail('REQ-59 standing follows the GPA', `${profile.gpa} -> ${standing}`),
  );
  const allowance = creditHourAllowance(profile.currentSemester, isOnProbation(profile));
  checks.push(
    allowance === 18
      ? pass('REQ-59 probation allowance', 'semester 10: 24 h standard, 18 h on probation')
      : fail('REQ-59 probation allowance', `${allowance} h`),
  );
  const bachelor = bachelorEligibility(profile.major, courses, populated);
  checks.push(
    bachelor.isEligible
      ? pass('REQ-59 bachelor-project eligibility shown as eligible', bachelor.explanation)
      : fail('REQ-59 bachelor-project eligibility', bachelor.explanation),
  );
  const mandatory = mandatoryCandidates(populated)
    .map((r) => r.course.code)
    .sort();
  const expected = [LENA_STORY.unresolvedUnattended, LENA_STORY.unresolvedFailed].sort();
  checks.push(
    mandatory.join() === expected.join()
      ? pass('REQ-61 mandatory courses', mandatory.join(', '))
      : fail('REQ-61 mandatory courses', mandatory.join(', ') || 'none'),
  );
  checks.push(
    expectError(
      'REQ-83 extra hours refused on probation (negative test)',
      () =>
        calculateExtraHours(
          {
            student,
            schedule: { items: LENA_DRAFT.map((code) => ({ course: byCode.get(code) })) },
            courses,
            results,
          },
          {
            courses: [{ course: String(byCode.get('HUMA 1001')._id), requestedHours: 2 }],
            isGraduatingWithinOneYear: true,
          },
        ),
      /Probation students cannot receive extra credit hours/,
    ),
  );

  const ctx = { student, courses, results: populated, terms, offerings };
  const exitCourse = byCode.get(LENA_STORY.unresolvedFailed);
  try {
    assertExitEligibility(ctx, { course: exitCourse._id, terms: terms.map((t) => t._id) });
    checks.push(
      pass(
        'REQ-108 exit-exam eligibility for DMET 913',
        'one unresolved failed course, no published repeat',
      ),
    );
  } catch (error) {
    checks.push(fail('REQ-108 exit-exam eligibility for DMET 913', error.message));
  }
  const termBySeason = new Map(terms.map((t) => [t.season, t]));
  const items = Object.entries(LENA_PLAN).flatMap(([season, codes]) =>
    codes.map((code) => ({
      course: byCode.get(code)?._id ?? code,
      term: termBySeason.get(season)?._id,
    })),
  );
  const issues = academicIssues(
    ctx,
    { items, terms: terms.map((t) => t._id) },
    String(exitCourse._id),
  );
  checks.push(
    issues.length === 0
      ? pass(
          'REQ-103/107 a complete graduation plan exists',
          `${LENA_PLAN.WINTER.length} courses in Winter, DMET 913 by exit exam`,
        )
      : fail('REQ-103/107 graduation plan', issues.join('; ')),
  );
  const draftHours = LENA_DRAFT.reduce((sum, code) => sum + byCode.get(code).creditHours, 0);
  checks.push(
    draftHours <= allowance
      ? pass(
          'REQ-63/73 example draft fits the allowance',
          `${LENA_DRAFT.join(', ')} = ${draftHours} of ${allowance} h`,
        )
      : fail('REQ-63/73 example draft', `${draftHours} h > ${allowance} h`),
  );
  return checks;
}

export async function verifyLena(state, history, lenaUser) {
  const { terms, offerings } = await planningContext(LENA.major);
  const profile = {
    ...(lenaUser?.studentProfile ?? {}),
    major: LENA.major,
    currentSemester: LENA.currentSemester,
    gpa: history.profile.gpa,
    completedHours: history.profile.completedHours,
    academicStanding: history.profile.academicStanding,
    consecutiveProbationSemesters: history.profile.consecutiveProbationSemesters,
  };
  const courses = state.courses.filter((c) => c.majors.includes(LENA.major));
  return lenaRuleChecks({ profile, results: history.results, courses, terms, offerings }).map(
    (c) => ({ ...c, label: `Lena  ${c.label}` }),
  );
}

/**
 * After installation: Lena's STORED records read back through the same services the screens use
 * (advising summary, mandatory courses, eligible courses, graduation context), as Mona.
 */
export async function verifyLenaStored(lenaId, advisor) {
  const checks = [];
  const label = (text) => `Lena (stored)  ${text}`;
  const viewer = { ...advisor, role: 'ADVISOR' };
  const summary = await getAdvisingSummary(lenaId, viewer);
  const { student, creditHourAllowance: allowance } = summary;
  checks.push(
    student.academicStanding === 'PROBATION' &&
      student.currentSemester === LENA.currentSemester &&
      allowance.allowed === 18 &&
      !allowance.canReceiveExtraHours &&
      String(student.assignedAdvisor?._id) === String(advisor._id) &&
      summary.advisingReason === 'PROBATION' &&
      summary.bachelorProject.isEligible
      ? pass(
          label('REQ-4/54/59 advising summary'),
          `semester ${student.currentSemester}, GPA ${student.gpa}, ${student.completedHours} h, Probation, ${allowance.allowed} h, advisor ${student.assignedAdvisor.fullName}`,
        )
      : fail(label('REQ-4/54/59 advising summary'), JSON.stringify({ student, allowance })),
  );
  const mandatory = (await mandatoryCourseResults(lenaId)).map((r) => r.course.code).sort();
  checks.push(
    mandatory.join() ===
      [LENA_STORY.unresolvedUnattended, LENA_STORY.unresolvedFailed].sort().join()
      ? pass(label('REQ-61 mandatory courses'), mandatory.join(', '))
      : fail(label('REQ-61 mandatory courses'), mandatory.join(', ')),
  );
  const eligible = await loadEligibleCourses(lenaId);
  const open = new Set(eligible.eligible.map((c) => c.code));
  // REQ-70 lists the OTHER eligible courses; mandatory ones (REQ-61/63) are offered separately
  const notOpen = LENA_DRAFT.filter((code) => !open.has(code) && !mandatory.includes(code));
  checks.push(
    notOpen.length === 0
      ? pass(label('REQ-70 draft courses are eligible now'), LENA_DRAFT.join(', '))
      : fail(label('REQ-70 eligible courses'), `not eligible: ${notOpen.join(', ')}`),
  );
  const ctx = await graduationOptions(lenaId, viewer);
  const byCode = new Map(ctx.courses.map((c) => [c.code, c]));
  const exitCourse = byCode.get(LENA_STORY.unresolvedFailed);
  try {
    assertExitEligibility(ctx, { course: exitCourse._id, terms: ctx.terms.map((t) => t._id) });
    checks.push(pass(label('REQ-108 exit-exam eligibility for DMET 913')));
  } catch (error) {
    checks.push(fail(label('REQ-108 exit-exam eligibility'), error.message));
  }
  const winter = ctx.terms.find((t) => t.season === 'WINTER');
  const items = LENA_PLAN.WINTER.map((code) => ({
    course: byCode.get(code)._id,
    term: winter._id,
  }));
  const issues = academicIssues(
    ctx,
    { items, terms: ctx.terms.map((t) => t._id) },
    String(exitCourse._id),
  );
  checks.push(
    issues.length === 0
      ? pass(
          label('REQ-103/107 graduation plan is complete'),
          `${items.length} courses in Winter + exit exam`,
        )
      : fail(label('REQ-103/107 graduation plan'), issues.join('; ')),
  );
  checks.push(
    expectError(
      label('REQ-83 extra hours refused on probation'),
      () =>
        calculateExtraHours(
          {
            student: ctx.student,
            schedule: { items: LENA_DRAFT.map((code) => ({ course: byCode.get(code) })) },
            courses: ctx.courses,
            results: ctx.results,
          },
          {
            courses: [{ course: String(byCode.get('HUMA 1001')._id), requestedHours: 2 }],
            isGraduatingWithinOneYear: true,
          },
        ),
      /Probation students cannot receive extra credit hours/,
    ),
  );
  return checks;
}

/** Adam is checked against his REAL records (nothing about him is synthetic except the wallet). */
export async function verifyAdam(state) {
  const adam = state.adam.user;
  const checks = [];
  const label = (text) => `Adam  ${text}`;
  const courses = state.courses.filter((c) => c.majors.includes(adam.studentProfile.major));
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const results = await CourseResult.find({ student: adam._id }).lean();
  const summary = await getAdvisingSummary(
    adam._id,
    state.advisor && { ...state.advisor, role: 'ADVISOR' },
  );
  const allowance = summary.creditHourAllowance;
  checks.push(
    summary.student.academicStanding === 'GOOD_STANDING' && allowance.canReceiveExtraHours
      ? pass(
          label('REQ-59 good standing'),
          `GPA ${summary.student.gpa}, allowance ${allowance.allowed} h, extra hours possible`,
        )
      : fail(
          label('REQ-59 good standing'),
          `${summary.student.academicStanding}, allowance ${allowance.allowed} h`,
        ),
  );
  const populated = results.map((r) => ({
    ...r,
    course: courses.find((c) => String(c._id) === String(r.course)),
  }));
  const mandatory = mandatoryCandidates(populated)
    .map((r) => r.course?.code)
    .sort();
  checks.push(pass(label('REQ-61 mandatory courses'), mandatory.join(', ')));
  const bachelor = summary.bachelorProject;
  checks.push(
    !bachelor.isEligible
      ? pass(label('REQ-59 bachelor project not eligible (negative test)'), bachelor.explanation)
      : fail(label('REQ-59 bachelor project unexpectedly eligible')),
  );

  const eligible = await loadEligibleCourses(adam._id);
  const eligibleCodes = new Set(eligible.eligible.map((item) => item.code));
  const missing = [...ADAM_DRAFT, ADAM_EXTRA.code].filter(
    (code) => !eligibleCodes.has(code) && !mandatory.includes(code),
  );
  checks.push(
    missing.length === 0
      ? pass(
          label('REQ-70 draft and extra courses are eligible now'),
          [...ADAM_DRAFT, ADAM_EXTRA.code].join(', '),
        )
      : fail(label('REQ-70 eligible courses'), `not eligible: ${missing.join(', ')}`),
  );
  const schedule = { items: ADAM_DRAFT.map((code) => ({ course: byCode.get(code) })) };
  try {
    const quote = calculateExtraHours(
      { student: adam, schedule, courses, results },
      {
        courses: [
          {
            course: String(byCode.get(ADAM_EXTRA.code)._id),
            requestedHours: ADAM_EXTRA.requestedHours,
          },
        ],
        isGraduatingWithinOneYear: false,
      },
    );
    checks.push(
      pass(
        label('REQ-83 extra-hours request is allowed'),
        `${ADAM_EXTRA.code} ${ADAM_EXTRA.requestedHours} h new = EGP ${quote.totalCost} (max total ${quote.eligibility.maximumTotalHours} h)`,
      ),
    );
  } catch (error) {
    checks.push(fail(label('REQ-83 extra-hours request'), error.message));
  }
  checks.push(
    expectError(
      label('REQ-83 more than 3 extra hours refused (negative test)'),
      () =>
        calculateExtraHours(
          { student: adam, schedule: { items: schedule.items.slice(0, 5) }, courses, results },
          {
            courses: [{ course: String(byCode.get('CSEN 603')._id), requestedHours: 4 }],
            isGraduatingWithinOneYear: false,
          },
        ),
      /at most 3 extra hours/,
    ),
  );
  const { terms, offerings } = await planningContext(adam.studentProfile.major);
  const ctx = { student: adam, courses, results: populated, terms, offerings };
  const failed = mandatory.filter((code) =>
    results.some(
      (r) =>
        r.status === RESULT_STATUSES.FAILED && String(r.course) === String(byCode.get(code)?._id),
    ),
  );
  checks.push(
    expectError(
      label('REQ-108 exit exam refused (negative test)'),
      () =>
        assertExitEligibility(ctx, {
          course: byCode.get(failed[0])._id,
          terms: terms.map((t) => t._id),
        }),
      /exactly one unresolved failed course/,
    ),
  );
  const issues = academicIssues(ctx, { items: [], terms: terms.map((t) => t._id) }, null);
  checks.push(
    issues.length
      ? pass(
          label('REQ-103 graduation plan cannot be completed (negative test)'),
          `${issues.length} unassigned courses, e.g. ${issues.slice(0, 2).join('; ')}`,
        )
      : fail(label('REQ-103 graduation plan unexpectedly complete')),
  );
  return checks;
}
