import { MAX_TOTAL_CREDIT_HOURS } from '../constants/rules.js';

// REQ-103 (Product Manager): a graduation plan proves the remaining courses fit in the next
// Winter, Spring and Summer, so a term may hold any hours needed: at most 34 in a semester
// (Winter or Spring) and 12 in the summer. Not the student's standard per-term allowance.
export const SUMMER_MAX_CREDIT_HOURS = 12;
export function graduationTermLimit(season) {
  return season === 'SUMMER' ? SUMMER_MAX_CREDIT_HOURS : MAX_TOTAL_CREDIT_HOURS;
}

// REQ-103: requirements workbook, MET and DMET Curriculum. Elective rows are slots,
// not a requirement to complete every elective in the catalogue.
const COMMON =
  `CSEN 102,MATH 103,CHEMP 102,CHEMT 102,PHYS 101,EDPT 201,MATH 203,PHYS 202,CSEN 202,ENGD 301,ELCT 201,MATH 301,PHYSP 301,PHYST 301,ELCT 301,CSEN 301,MATH 401,CSEN 403,CSIS 402,CSEN 401,ELCT 401,COMM 401,MATH 501,DMET 501,CSEN 501,CSEN 503,CSEN 605,DMET 502,CSEN 601,CSEN 602,MNGT 601,DMET 602,CSEN 701,DMET 901,HUMA 1001,SEM 1001`.split(
    ',',
  );
const SPECIAL = {
  CS: 'CSEN 502,CSEN 603,CSEN 604,CSEN 703,CSEN 702,CSEN 704,CSEN 901,CSEN 903,CSEN 1001,CSEN 1002,CSEN 1003',
  DMET: 'DMET 601,DMET 603,DMET 702,DMET 703,DMET 704,DMET 706,DMET 902,DMET 904,DMET 1001,DMET 1002,DMET 1003',
};
export function curriculumCodes(major) {
  return [
    ...COMMON,
    'AS 102',
    'SM 101',
    'CPS 402',
    'RPW 401',
    'DE 101',
    'DE 202',
    'DE 303',
    'DE 404',
    ...(SPECIAL[major] ?? '').split(',').filter(Boolean),
  ];
}

export const key = (value) => String(value?._id ?? value);

export function passedCourses(results) {
  return new Set(results.filter((r) => r.status === 'PASSED').map((r) => key(r.course)));
}

// REQ-103/107: projected earlier-term completion is allowed; IN_PROGRESS is never passed.
export function academicIssues({ student, courses, results, terms, offerings }, plan, exitCourse) {
  const issues = [];
  const passed = passedCourses(results);
  const byId = new Map(courses.map((c) => [key(c), c]));
  const termMap = new Map(terms.map((t) => [key(t), t]));
  const selected = new Map(plan.items.map((i) => [key(i.course), key(i.term)]));
  const codes = new Set(courses.filter((c) => passed.has(key(c))).map((c) => c.code));
  const required = curriculumCodes(student.studentProfile.major);
  for (const code of required) {
    const course = courses.find((c) => c.code === code);
    if (!course) issues.push(`Curriculum course ${code} is missing from the catalogue`);
    else if (!passed.has(key(course)) && !selected.has(key(course)) && key(course) !== exitCourse)
      issues.push(`Assign remaining course ${code}`);
  }
  const electiveIds = new Set(
    courses
      .filter(
        (c) =>
          c.type === 'ELECTIVE' &&
          !required.includes(c.code) &&
          c.creditHours === 4 &&
          (passed.has(key(c)) || selected.has(key(c)) || key(c) === exitCourse),
      )
      .map(key),
  );
  if (electiveIds.size < 4) issues.push(`Choose ${4 - electiveIds.size} more distinct elective(s)`);
  for (const r of results) {
    if (
      ['FAILED', 'UNATTENDED'].includes(r.status) &&
      !passed.has(key(r.course)) &&
      !selected.has(key(r.course)) &&
      key(r.course) !== exitCourse
    )
      issues.push(`Assign unresolved course ${byId.get(key(r.course))?.code ?? key(r.course)}`);
  }
  if (selected.size !== plan.items.length) issues.push('A course may appear only once');
  if (new Set(plan.terms.map(key)).size !== plan.terms.length) issues.push('Duplicate terms');
  const hours = new Map();
  for (const item of plan.items) {
    const course = byId.get(key(item.course));
    const term = termMap.get(key(item.term));
    if (!course || !term) {
      issues.push('Unknown course or term');
      continue;
    }
    if (!plan.terms.map(key).includes(key(term)))
      issues.push(`${course.code}: term is not selected`);
    if (passed.has(key(course))) issues.push(`${course.code} is already passed`);
    if (key(course) === exitCourse) issues.push(`${course.code} is also covered by the exit exam`);
    if (!course.majors.includes(student.studentProfile.major))
      issues.push(`${course.code}: wrong major`);
    if (!course.offeringSeasons.includes(term.season))
      issues.push(`${course.code}: invalid offering season`);
    if (
      !offerings.some(
        (o) => key(o.course) === key(course) && key(o.term) === key(term) && o.isPublished,
      )
    )
      issues.push(`${course.code}: no published offering in ${term.season} ${term.academicYear}`);
    for (const prerequisite of course.prerequisites ?? []) {
      if (codes.has(prerequisite)) continue;
      const prior = courses.find((c) => c.code === prerequisite);
      const priorTerm = termMap.get(selected.get(key(prior)));
      if (!priorTerm || new Date(priorTerm.endDate) >= new Date(term.startDate))
        issues.push(`${course.code}: ${prerequisite} must be passed or planned in an earlier term`);
    }
    hours.set(key(term), (hours.get(key(term)) ?? 0) + course.creditHours);
  }
  for (const [term, total] of hours) {
    const { season } = termMap.get(term);
    const limit = graduationTermLimit(season);
    if (total > limit)
      issues.push(
        `${season}: ${total} hours exceeds the ${limit}-hour limit for ${season === 'SUMMER' ? 'the summer' : 'a semester'}`,
      );
  }
  return [...new Set(issues)];
}
