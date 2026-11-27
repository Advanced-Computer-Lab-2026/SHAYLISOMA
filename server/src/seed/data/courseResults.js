// Owner: Person 10 — Transcript / REQ-54–56, 61
// Every Advising Student gets a believable history built from the real curriculum: one GUC term
// per past semester, with the failed / unattended / makeup results their advising reason implies.
// GPA and completed hours on the profile are then calculated from these results (Evaluation DB:
// "advising students with GPA").
import { CourseResult } from '../../models/CourseResult.js';
import { Course } from '../../models/Course.js';
import { User } from '../../models/User.js';
import {
  ACADEMIC_STANDING,
  ADVISING_REASONS,
  ADVISING_WORKFLOW_STATUSES,
  COURSE_TYPES,
  RESULT_PERIODS,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../../constants/enums.js';
import { PROBATION_GPA_THRESHOLD } from '../../constants/rules.js';
import { curriculumCodes } from '../../services/graduationAcademic.service.js';
import { SEMESTER_OVERRIDES } from './courses.js';
import { demoTerm } from './calendar.js';
import {
  BACHELOR_HUMANITIES_STUDENT_ID,
  EXTRA_HOURS_GRADUATION_STUDENT_ID,
  FULL_MANDATORY_ALLOWANCE_STUDENT_ID,
  PROBATION_THRESHOLD_STUDENT_ID,
} from './users.js';

const { PASSED, FAILED, UNATTENDED, IN_PROGRESS } = RESULT_STATUSES;

// GUC grading: 0.7 is the best grade point, 5.0 is a fail
const GRADE_POINTS = {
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
};
const GOOD_GRADES = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'A+', 'B'];
// REQ-59: every graded attempt in a probation fixture must keep the weighted GPA at least 3.70.
const PROBATION_PASSING_GRADES = ['D+', 'D'];
const MAKEUP_GRADES = ['C', 'C+', 'B-'];
export const EXTRA_HOURS_GRADUATION_REMAINING_COURSE = 'CSEN 1002';

// The term a student took semester `k` in, counting back from the Spring before the current
// Winter term. Winter and Spring of one academic year share its name.
function termOf(stepsBack) {
  const startYear = demoTerm.startYear - 1 - Math.floor(stepsBack / 2);
  return {
    academicYear: `${startYear}/${startYear + 1}`,
    period: stepsBack % 2 === 0 ? RESULT_PERIODS.SPRING : RESULT_PERIODS.WINTER,
  };
}

// A stable "random" pick, so every seed run gives the same transcripts
function pick(list, ...keys) {
  let hash = 0;
  for (const char of keys.join('|')) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return list[hash % list.length];
}

function semesterOf(course, major) {
  return SEMESTER_OVERRIDES[course.code]?.[major] ?? course.recommendedSemester;
}

// What each advising reason looks like in the latest term: [failed, unattended] course counts,
// plus one earlier failure or absence that was cleared later (REQ-61: no longer mandatory).
const STORY = {
  [ADVISING_REASONS.MORE_THAN_TWO_FAILED]: { failed: 3, unattended: 0, cleared: FAILED },
  [ADVISING_REASONS.UNATTENDED_COURSES]: { failed: 0, unattended: 2, cleared: UNATTENDED },
  [ADVISING_REASONS.PROBATION]: { failed: 1, unattended: 0, cleared: FAILED },
  [ADVISING_REASONS.TRANSFER]: { failed: 1, unattended: 0, cleared: null },
  [ADVISING_REASONS.UNDECLARED_MAJOR]: { failed: 0, unattended: 1, cleared: null },
};

// REQ-63: these published courses total 30 hours and leave CSEN 602 eligible.
const FULL_ALLOWANCE_FAILED_COURSES = new Set([
  'CSEN 501',
  'CSEN 502',
  'CSEN 503',
  'CSEN 605',
  'DMET 501',
  'MATH 501',
  'PHYSP 301',
]);

function historyFor(student, coursesBySemester) {
  const { _id, studentProfile: profile } = student;
  const isFullAllowanceFixture = profile.studentId === FULL_MANDATORY_ALLOWANCE_STUDENT_ID;
  const isThresholdFixture = profile.studentId === PROBATION_THRESHOLD_STUDENT_ID;
  const isHumanitiesFixture = profile.studentId === BACHELOR_HUMANITIES_STUDENT_ID;
  const story = (!isFullAllowanceFixture &&
    !isThresholdFixture &&
    !isHumanitiesFixture &&
    STORY[profile.advisingReason]) || {
    failed: 0,
    unattended: 0,
    cleared: null,
  };
  const isProbationFixture =
    profile.academicStanding === ACADEMIC_STANDING.PROBATION ||
    profile.advisingReason === ADVISING_REASONS.PROBATION;
  const grades = isProbationFixture ? PROBATION_PASSING_GRADES : GOOD_GRADES;
  const makeupGrades = isProbationFixture ? PROBATION_PASSING_GRADES : MAKEUP_GRADES;
  // A first-semester student is repeating semester 1, so their history is semester 1 itself
  let past = Array.from(
    { length: profile.currentSemester - 1 },
    (_, i) => profile.currentSemester - 1 - i,
  );
  if (!past.length) past = [1];
  past = past.filter((semester) => coursesBySemester[semester]?.length);
  // A transfer student studied only their last two semesters at GUC: earlier courses were
  // credited from the old university (grade "TR": completed, but not part of the GPA)
  const transferred = profile.advisingReason === ADVISING_REASONS.TRANSFER;

  const results = [];

  past.forEach((semester, stepsBack) => {
    const { academicYear, period } = termOf(stepsBack);
    const courses = coursesBySemester[semester];
    courses.forEach((course, index) => {
      const base = {
        student: _id,
        course: course._id,
        academicYear,
        creditHours: course.creditHours,
      };
      const latest = stepsBack === 0;
      const failedHere = isFullAllowanceFixture
        ? FULL_ALLOWANCE_FAILED_COURSES.has(course.code)
        : isHumanitiesFixture
          ? course.code === 'MNGT 601'
          : latest && index < story.failed;
      const unattendedHere = latest && !failedHere && index < story.failed + story.unattended;
      // The earliest term holds one failure/absence that a makeup or summer term cleared
      const clearedHere =
        story.cleared &&
        stepsBack === past.length - 1 &&
        index === courses.length - 1 &&
        past.length > 1;

      if (failedHere) results.push({ ...base, period, grade: 'F', status: FAILED });
      else if (transferred && stepsBack >= 2)
        results.push({ ...base, period, grade: 'TR', status: PASSED });
      else if (unattendedHere) results.push({ ...base, period, grade: null, status: UNATTENDED });
      else if (clearedHere) {
        results.push({
          ...base,
          period,
          grade: story.cleared === FAILED ? 'F' : null,
          status: story.cleared,
        });
        results.push({
          ...base,
          period: story.cleared === FAILED ? RESULT_PERIODS.FIRST_MAKEUP : RESULT_PERIODS.SUMMER,
          grade: pick(makeupGrades, profile.studentId, course.code, 'retake'),
          status: PASSED,
        });
      } else
        results.push({
          ...base,
          period,
          grade: isThresholdFixture ? 'D+' : pick(grades, profile.studentId, course.code),
          status: PASSED,
        });
    });
  });

  // A processed schedule means the student is taking this semester's courses right now
  if (profile.workflowStatus === ADVISING_WORKFLOW_STATUSES.PROCESSED) {
    for (const course of coursesBySemester[profile.currentSemester] ?? [])
      results.push({
        student: _id,
        course: course._id,
        academicYear: demoTerm.academicYear,
        period: RESULT_PERIODS.WINTER,
        grade: null,
        status: IN_PROGRESS,
        creditHours: course.creditHours,
      });
  }
  return results;
}

// Credit-weighted average of each course's latest graded attempt; completed = passed courses
function summarize(results) {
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
    results
      .filter(({ status }) => status === PASSED)
      .map((result) => [String(result.course), result.creditHours]),
  );
  return {
    gpa: hours ? Math.round((points / hours) * 100) / 100 : null,
    completedHours: [...passed.values()].reduce((sum, creditHours) => sum + creditHours, 0),
  };
}

// A near-graduation transfer fixture has completed the degree curriculum except one course.
function graduationFixtureHistory(student, courses) {
  const profile = student.studentProfile;
  const curriculum = new Set(curriculumCodes(profile.major));
  const electives = courses
    .filter(
      (course) =>
        course.majors.includes(profile.major) &&
        course.type === COURSE_TYPES.ELECTIVE &&
        course.creditHours === 4,
    )
    .sort((a, b) => a.code.localeCompare(b.code))
    .slice(0, 4);
  return [
    ...courses.filter(
      (course) =>
        curriculum.has(course.code) && course.code !== EXTRA_HOURS_GRADUATION_REMAINING_COURSE,
    ),
    ...electives,
  ].map((course) => ({
    student: student._id,
    course: course._id,
    ...termOf(0),
    status: PASSED,
    grade: pick(GOOD_GRADES, profile.studentId, course.code),
    creditHours: course.creditHours,
  }));
}

export function buildSeedCourseResults(student, courses) {
  const { major } = student.studentProfile;
  const coursesBySemester = {};
  for (const course of courses.filter(
    (c) => c.majors.includes(major) && c.type !== COURSE_TYPES.ELECTIVE,
  )) {
    const semester = semesterOf(course, major);
    (coursesBySemester[semester] ??= []).push(course);
  }
  for (const list of Object.values(coursesBySemester))
    list.sort((a, b) => a.code.localeCompare(b.code));

  const results =
    student.studentProfile.studentId === EXTRA_HOURS_GRADUATION_STUDENT_ID
      ? graduationFixtureHistory(student, courses)
      : historyFor(student, coursesBySemester);
  const { gpa, completedHours } = summarize(results);
  // REQ-59: the stored standing follows the calculated GPA, so the two never disagree
  const standing =
    gpa === null
      ? student.studentProfile.academicStanding
      : gpa >= PROBATION_GPA_THRESHOLD
        ? ACADEMIC_STANDING.PROBATION
        : ACADEMIC_STANDING.GOOD_STANDING;
  return { results, gpa, completedHours, standing };
}

export const courseResultsSeeder = {
  name: 'Course results',

  async run() {
    const [students, courses] = await Promise.all([
      User.find({ role: ROLES.STUDENT, 'studentProfile.studentType': STUDENT_TYPES.ADVISING }),
      Course.find({}).select('code creditHours majors recommendedSemester type'),
    ]);

    await CourseResult.deleteMany({});
    let total = 0;
    for (const student of students) {
      const { results, gpa, completedHours, standing } = buildSeedCourseResults(student, courses);
      await CourseResult.insertMany(results);
      await User.updateOne(
        { _id: student._id },
        {
          $set: {
            'studentProfile.gpa': gpa,
            'studentProfile.completedHours': completedHours,
            'studentProfile.academicStanding': standing,
          },
        },
      );
      total += results.length;
    }
    return `${total} course results for ${students.length} advising students`;
  },
};
